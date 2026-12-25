// Edge Function: connector MCP "Agen HRD (Claude)" — tindakan terbatas.
// Logika ada di agen.ts (tanpa dependency, dites di Node).
//
// Secret yang dibutuhkan (Supabase → Edge Functions → Secrets):
//   HOSELA_HUB_AGEN_KEY  kunci acak >= 32 karakter, KHUSUS connector ini
//                        (bukan HOSELA_HUB_MCP_KEY milik connector baca-saja).
// Sudah tersedia otomatis / dipakai fungsi lain: SUPABASE_URL,
// SUPABASE_SERVICE_ROLE_KEY, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID.
import { createAgenHandler } from './agen.ts'

const handler = createAgenHandler({
  accessKey: Deno.env.get('HOSELA_HUB_AGEN_KEY') || '',
  supabaseUrl: Deno.env.get('SUPABASE_URL') || '',
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
  telegramToken: Deno.env.get('TELEGRAM_BOT_TOKEN') || '',
  telegramChatId: Deno.env.get('TELEGRAM_CHAT_ID') || '',
})

Deno.serve(handler)
