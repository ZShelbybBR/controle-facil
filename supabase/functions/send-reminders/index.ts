// deno-lint-ignore-file no-explicit-any
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY')!;
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY')!;
const VAPID_SUBJECT = 'mailto:contato@conrolefacil.sbs';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

async function sendPush(subscription: any, title: string, body: string, url: string) {
  try {
    await webpush.sendNotification(
      subscription,
      JSON.stringify({ title, body, url, icon: '/icon-192.png', badge: '/icon-192.png' }),
    );
    return true;
  } catch (err: any) {
    if (err.statusCode === 410 || err.statusCode === 404) {
      return false; // Subscription expired
    }
    console.error('Push error:', err.message);
    return true;
  }
}

Deno.serve(async (req) => {
  // Auth check: aceita service_role_key OU cron_secret
  const authHeader = req.headers.get('authorization') || '';
  const expected = SUPABASE_SERVICE_KEY;
  // CRON_SECRET: defina com `supabase secrets set CRON_SECRET=...` (o mesmo valor usado no cron)
  const cronSecret = Deno.env.get('CRON_SECRET');
  const isCron = !!cronSecret && authHeader === `Bearer ${cronSecret}`;
  if (authHeader !== `Bearer ${expected}` && !isCron) {
    return new Response('Unauthorized', { status: 401 });
  }

  const now = new Date();
  const today = now.toISOString().split('T')[0];
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const { data: dueSchedules, error } = await supabase
    .from('scheduled_transactions')
    .select('*, category:categories(name)')
    .eq('status', 'pending')
    .lte('due_date', today);

  if (error) {
    return new Response(JSON.stringify({ error }), { status: 500 });
  }

  const userNotifs = new Map<string, { title: string; body: string; url: string }[]>();

  for (const s of dueSchedules ?? []) {
    const isOverdue = s.due_date < today;
    const isToday = s.due_date === today;
    const amountStr = `R$ ${Number(s.amount).toFixed(2).replace('.', ',')}`;
    const desc = s.description || 'Sem descrição';

    if (isOverdue) {
      const key = s.user_id;
      if (!userNotifs.has(key)) userNotifs.set(key, []);
      userNotifs.get(key)!.push({
        title: '🔴 ' + (s.type === 'expense' ? 'Pagamento Vencido!' : 'Recebimento Vencido!'),
        body: `${desc} - ${amountStr}`,
        url: 'https://conrolefacil.sbs/scheduled',
      });
      continue;
    }

    if (isToday) {
      let shouldNotify = true;
      if (s.reminder_type === 'specific_time' && s.reminder_time) {
        shouldNotify = s.reminder_time.slice(0, 5) === currentTime;
      }
      if (shouldNotify) {
        const key = s.user_id;
        if (!userNotifs.has(key)) userNotifs.set(key, []);
        userNotifs.get(key)!.push({
          title: s.type === 'expense' ? '💸 Pagamento Hoje!' : '💰 Recebimento Hoje!',
          body: `${desc} - ${amountStr}`,
          url: 'https://conrolefacil.sbs/scheduled',
        });
      }
    }
  }

  let sent = 0;
  let deleted = 0;

  for (const [userId, notifs] of userNotifs) {
    const { data: sub } = await supabase
      .from('push_subscriptions')
      .select('subscription')
      .eq('user_id', userId)
      .maybeSingle();

    if (!sub) continue;

    const totalAmount = dueSchedules
      ?.filter((s: any) => s.user_id === userId)
      .reduce((sum: number, s: any) => sum + Number(s.amount), 0) ?? 0;

    // Send summary + individual
    for await (const n of [{ title: `📅 ${notifs.length} pendente(s)`, body: `Total: R$ ${totalAmount.toFixed(2).replace('.', ',')}`, url: 'https://conrolefacil.sbs/scheduled' }, ...notifs.slice(0, 3)]) {
      const ok = await sendPush(sub.subscription, n.title, n.body, n.url);
      if (ok === false) {
        await supabase.from('push_subscriptions').delete().eq('user_id', userId);
        deleted++;
        break;
      }
      sent++;
    }
  }

  return new Response(JSON.stringify({
    schedules_checked: dueSchedules?.length ?? 0,
    notifications_sent: sent,
    subscriptions_deleted: deleted,
  }), { headers: { 'Content-Type': 'application/json' } });
});
