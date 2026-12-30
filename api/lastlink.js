// Vercel serverless function: receives Lastlink webhooks and updates the
// buyer's plan. Configure in Lastlink: https://conrolefacil.sbs/api/lastlink?key=<secret>
// The secret is checked by the database function lastlink_apply_plan
// (migration 013), which stores only its sha256 hash.

/** Lastlink product codes (from the checkout links on the pricing page) */
const PRODUCT_PLANS = {
  CA89C4B11: 'pro',
  C9676CB2E: 'premium',
};

/** Days of access granted per confirmed payment (monthly plan + grace) */
const ACCESS_DAYS = 35;

/** Lastlink event codes seen in real webhooks (lowercased) */
const KNOWN_EVENTS = {
  purchase_order_confirmed: 'activate',
  recurrent_payment: 'activate',
  product_access_started: 'activate',
  subscription_renewed: 'activate',
  payment_refund: 'cancel',
  payment_chargeback: 'cancel',
  subscription_canceled: 'cancel',
  product_access_ended: 'cancel',
  refund_requested: 'ignore',
  purchase_request_confirmed: 'ignore',
  purchase_request_canceled: 'ignore',
  purchase_request_expired: 'ignore',
  abandoned_cart: 'ignore',
  subscription_renewal_pending: 'ignore',
};

const IGNORE_RE = /fail|refused|denied|declined|recusad|request|created|abandon|pending|waiting|generated|expiring|aguardando|gerad|criad|pendente/i;
const CANCEL_RE = /access_ended|encerrad|refund|chargeback|cancel|expired|overdue|revoked|reembols|estorn|cancelad|expirad|atrasad/i;
const ACTIVATE_RE = /access_started|liberad|recurr|confirmed|approved|paid|complet|renew|active|aprovad|pago|confirmad|renovad|ativ/i;

/** Finds the first value whose key matches (case-insensitive), depth-first */
function findKey(obj, test, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 6) return undefined;
  for (const [k, v] of Object.entries(obj)) {
    if (test(k) && (typeof v === 'string' || typeof v === 'number')) return String(v);
  }
  for (const v of Object.values(obj)) {
    const found = findKey(v, test, depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
}

function findBuyerEmail(body) {
  const data = body?.Data ?? body?.data ?? body;
  const buyer = data?.Buyer ?? data?.buyer ?? data?.Customer ?? data?.customer;
  const email =
    (buyer && findKey(buyer, (k) => /e-?mail/i.test(k))) ?? findKey(data, (k) => /e-?mail/i.test(k));
  return email && /.+@.+\..+/.test(email) ? email.trim().toLowerCase() : null;
}

function detectPlan(body) {
  const text = JSON.stringify(body);
  for (const [code, plan] of Object.entries(PRODUCT_PLANS)) {
    if (text.includes(code)) return plan;
  }
  const data = body?.Data ?? body?.data ?? body;
  const product = data?.Products ?? data?.Product ?? data?.products ?? data?.product ?? data?.Offer ?? data?.offer;
  const name = JSON.stringify(product ?? '').toLowerCase();
  if (name.includes('premium')) return 'premium';
  if (/\bpro\b/.test(name)) return 'pro';
  return null;
}

export function decide(body) {
  const event = String(body?.Event ?? body?.event ?? body?.type ?? body?.status ?? '').trim();
  const isTest = body?.IsTest === true || body?.isTest === true;
  const email = findBuyerEmail(body);
  const plan = detectPlan(body);

  let action = 'ignore';
  if (!isTest && event) {
    const known = KNOWN_EVENTS[event.toLowerCase()];
    // ignore words win: "Refund_Requested" / "Purchase_Request_Canceled" are not final
    const kind = known ?? (IGNORE_RE.test(event) ? 'ignore' : CANCEL_RE.test(event) ? 'cancel' : ACTIVATE_RE.test(event) ? 'activate' : 'ignore');
    if (kind === 'cancel') action = 'cancel';
    else if (kind === 'activate') action = plan ? 'activate' : 'ignore';
  }
  const expiresAt = action === 'activate' ? new Date(Date.now() + ACCESS_DAYS * 864e5).toISOString() : null;
  return { event, isTest, email, plan, action, expiresAt };
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json({ ok: true, service: 'lastlink-webhook' });
  }
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const key = req.query?.key ?? req.headers['x-webhook-key'];
  if (!key || typeof key !== 'string') {
    return res.status(401).json({ ok: false, error: 'Missing key' });
  }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    console.error('[lastlink] missing Supabase env vars');
    return res.status(500).json({ ok: false, error: 'Server not configured' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, error: 'Invalid JSON' });
    }
  }
  body = body ?? {};

  const d = decide(body);
  // without an email there is nothing to apply, but still log it
  const action = d.email ? d.action : 'ignore';

  const resp = await fetch(`${url}/rest/v1/rpc/lastlink_apply_plan`, {
    method: 'POST',
    headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_secret: key,
      p_event: d.event || null,
      p_email: d.email ?? '',
      p_action: action,
      p_plan_type: d.plan,
      p_expires_at: d.expiresAt,
      p_payload: body,
    }),
  });

  const text = await resp.text();
  if (!resp.ok) {
    const denied = /Acesso negado/.test(text);
    console.error('[lastlink] rpc error', resp.status, denied ? 'access denied' : text);
    return res.status(denied ? 401 : 500).json({ ok: false, error: denied ? 'Invalid key' : 'Database error' });
  }

  let result = null;
  try {
    result = JSON.parse(text);
  } catch {
    result = text;
  }
  console.log('[lastlink]', d.event, action, d.plan, result?.success);
  return res.status(200).json({ ok: true, event: d.event, action, plan: d.plan, result });
}
