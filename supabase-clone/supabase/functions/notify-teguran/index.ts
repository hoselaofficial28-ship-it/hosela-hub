// Hosela Hub — notifikasi Telegram untuk teguran/SP baru (26 Des 2026).
// Secrets yang dipakai (sudah ada untuk notifikasi absensi):
//   TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID
// Logika ada di ./teguran.ts (bisa dites di Node tanpa jaringan).
import { createNotifyTeguranHandler } from './teguran.ts'

const handle = createNotifyTeguranHandler({
  supabaseUrl: Deno.env.get('SUPABASE_URL') || '',
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
  telegramToken: Deno.env.get('TELEGRAM_BOT_TOKEN') || '',
  telegramChatId: Deno.env.get('TELEGRAM_CHAT_ID') || '',
})

Deno.serve(handle)
