// Edge Function: relay notifikasi agen -> Telegram Ko. Logika ada di relay.ts.
//
// Secret yang dibutuhkan (Supabase -> Edge Functions -> Secrets):
//   NOTIF_AGEN_KEY_PROFIT   kunci acak >= 32 karakter untuk MCP Profit Dashboard
//   NOTIF_AGEN_KEY_FINANCE  (nanti) MCP Hosela Finance
//   NOTIF_AGEN_KEY_GUDANG   (nanti) MCP Hosela Warehouse
//   TELEGRAM_BOT_TOKEN_KEUANGAN  token bot Telegram KHUSUS keuangan (bukan bot absensi)
//   TELEGRAM_CHAT_ID_KEUANGAN    (opsional) chat tujuan; kosong = TELEGRAM_CHAT_ID (chat Ko)
// TELEGRAM_BOT_TOKEN (bot absensi) sengaja TIDAK dipakai: notifikasi tidak dicampur.
import { createRelayHandler } from './relay.ts'

const handler = createRelayHandler({
  keys: {
    profit: Deno.env.get('NOTIF_AGEN_KEY_PROFIT') || '',
    finance: Deno.env.get('NOTIF_AGEN_KEY_FINANCE') || '',
    gudang: Deno.env.get('NOTIF_AGEN_KEY_GUDANG') || '',
  },
  telegramToken: Deno.env.get('TELEGRAM_BOT_TOKEN_KEUANGAN') || '',
  telegramChatId: Deno.env.get('TELEGRAM_CHAT_ID_KEUANGAN') || Deno.env.get('TELEGRAM_CHAT_ID') || '',
})

Deno.serve(handler)
