#!/usr/bin/env python3
"""ControleFácil - Smoke Test Script (com teste de transação real via SQL)"""

import os
import urllib.request
import urllib.error
import sys
import json
import re

BASE_URL = "https://conrolefacil.sbs"
SUPABASE_QUERY = "https://api.supabase.com/v1/projects/uynjujockabzfohlwigv/database/query"
PAT = os.environ["SUPABASE_PAT"]  # nunca coloque a chave no código
HEADERS = {
    "Authorization": f"Bearer {PAT}",
    "Content-Type": "application/json",
    "User-Agent": "SmokeTest/1.0",
}
USER_ID = os.environ["SMOKE_TEST_USER_ID"]
errors = []

def check(label, ok, detail=""):
    mark = "✅" if ok else "❌"
    msg = f"  {mark} {label}" + (f" — {detail}" if detail else "")
    print(msg)
    if not ok:
        errors.append(msg)

def sql(query):
    req = urllib.request.Request(SUPABASE_QUERY, data=json.dumps({"query": query}).encode(), headers=HEADERS, method="POST")
    resp = urllib.request.urlopen(req, timeout=15)
    return json.loads(resp.read())

# ─── 1. App Shell ───
print("📡 1. App Shell")
try:
    resp = urllib.request.urlopen(BASE_URL, timeout=15)
    check(f"App HTTP 200", resp.status == 200, f"Status: {resp.status}")
    body = resp.read().decode()
    check("HTML contém 'ControleFácil'", "ControleFácil" in body)
    check("HTML contém root div", 'id="root"' in body or 'id="app"' in body)
    js_h = re.findall(r'assets/index-([^.]+)\.js', body)
    css_h = re.findall(r'assets/index-([^.]+)\.css', body)
    if js_h: print(f"     📦 JS: index-{js_h[0]}.js")
    if css_h: print(f"     🎨 CSS: index-{css_h[0]}.css")
except Exception as e:
    check("App acessível", False, str(e))

# ─── 2. SW ───
print("\n🔔 2. Service Worker")
try:
    resp = urllib.request.urlopen(f"{BASE_URL}/sw.js", timeout=10)
    sw = resp.read().decode()
    check("sw.js HTTP 200", resp.status == 200)
    check("sw.js push_injected", "push_injected" in sw)
    check("sw.js notificationclick", "notificationclick" in sw)
except Exception as e:
    check("sw.js", False, str(e))

# ─── 3. Assets ───
print("\n📦 3. Assets")
for asset in ["/icon-192.png", "/icon-512.png", "/favicon.svg"]:
    try:
        resp = urllib.request.urlopen(f"{BASE_URL}{asset}", timeout=10)
        check(f"{asset} (HTTP {resp.status})", resp.status == 200)
    except Exception as e:
        check(f"{asset}", False, str(e))

# ─── 4. Edge Function ───
print("\n⚡ 4. Edge Function")
try:
    req = urllib.request.Request(
        f"https://uynjujockabzfohlwigv.supabase.co/functions/v1/send-reminders",
        method="POST", headers={"Content-Type": "application/json", "Authorization": f"Bearer {os.environ['CRON_SECRET']}"},
    )
    resp = urllib.request.urlopen(req, timeout=10)
    data = json.loads(resp.read())
    check("send-reminders HTTP 200", resp.status == 200)
    print(f"     ℹ️ schedules_checked={data.get('schedules_checked', '?')}")
except Exception as e:
    check("Edge Function", False, str(e))

# ─── 5. CRITICAL: Transação real via SQL ───
print("\n💸 5. Transação Real (via SQL)")
try:
    result = sql(f"INSERT INTO transactions (user_id, type, amount, description, date) VALUES ('{USER_ID}', 'expense', 10.00, 'Smoke Test Agent', '2026-07-29') RETURNING id;")
    tx_id = result[0]["id"] if result else "?"
    check("Transação criada com sucesso", len(result) > 0, f"ID: {tx_id}")
    # Cleanup
    sql(f"DELETE FROM transactions WHERE id = '{tx_id}';")
except Exception as e:
    check("Transação criação", False, str(e))

# ─── 6. Wallet balance check ───
print("\n💰 6. Carteiras")
try:
    result = sql(f"SELECT id, name, balance FROM wallets WHERE user_id = '{USER_ID}' AND is_active = true LIMIT 5;")
    if result:
        check(f"{len(result)} carteira(s) encontrada(s)", True)
        for w in result:
            print(f"     💰 {w.get('name','?')}: R$ {float(w.get('balance',0)):.2f}")
    else:
        print("     ℹ️ Nenhuma carteira ativa")
except Exception as e:
    check("Carteiras", False, str(e))

# ─── 7. fixed_expense_payments table ───
print("\n📋 7. Pagamentos Fixos")
try:
    result = sql(f"SELECT COUNT(*) as cnt FROM fixed_expense_payments WHERE user_id = '{USER_ID}';")
    check("Tabela acessível", True)
    print(f"     ℹ️ {result[0]['cnt'] if result else 0} pagamento(s) registrado(s)")
except Exception as e:
    check("fixed_expense_payments", False, str(e))

# ─── 8. Categories fixas ───
print("\n🏷️ 8. Categorias Fixas")
try:
    result = sql(f"SELECT id, name FROM categories WHERE user_id = '{USER_ID}' AND is_fixed_expense = true LIMIT 10;")
    check(f"{len(result)} categoria(s) fixa(s)", True)
    for c in result:
        print(f"     📂 {c['name']}")
except Exception as e:
    check("Categorias fixas", False, str(e))

# ─── Summary ───
print("\n" + "=" * 40)
if errors:
    print(f"\n❌ {len(errors)} falha(s)!")
    for e in errors:
        print(f"  {e}")
    sys.exit(1)
else:
    print(f"\n✅ App saudável, todos os testes passaram!")
    sys.exit(0)
