// Edge Function: relay notifikasi agen -> Telegram Ko. Logika ada di relay.ts.
//
// Secret yang dibutuhkan (Supabase -> Edge Functions -> Secrets):
//   NOTIF_AGEN_KEY_PROFIT   kunci acak >= 32 karakter untuk MCP Profit Dashboard
//   NOTIF_AGEN_KEY_FINANCE  (nanti) MCP Hosela Finance
//   NOTIF_AGEN_KEY_GUDANG   (nanti) MCP Hosela Warehouse
// Sudah tersedia / dipakai fungsi lain: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID.
import { createRelayHandler } from './relay.ts'

const handler = createRelayHandler({
  keys: {
    profit: Deno.env.get('NOTIF_AGEN_KEY_PROFIT') || '',
    finance: Deno.env.get('NOTIF_AGEN_KEY_FINANCE') || '',
    gudang: Deno.env.get('NOTIF_AGEN_KEY_GUDANG') || '',
  },
  telegramToken: Deno.env.get('TELEGRAM_BOT_TOKEN') || '',
  telegramChatId: Deno.env.get('TELEGRAM_CHAT_ID') || '',
})

Deno.serve(handler)
