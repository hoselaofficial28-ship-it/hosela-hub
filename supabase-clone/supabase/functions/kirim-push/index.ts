// Hosela Hub — kirim notifikasi HP (web push PWA). 26 Des 2026.
// Logika ada di push.ts + webpush.ts (tanpa dependency, diuji di tests/web-push.test.mjs).
//
// Secret yang wajib dipasang (Supabase → Edge Functions → Secrets):
// - WEB_PUSH_VAPID_PUBLIC  : kunci publik VAPID (base64url, 65 byte). Sama dengan
//                            PUSH_VAPID_PUBLIC di app/js/push.js (boleh terlihat publik).
// - WEB_PUSH_VAPID_PRIVATE : kunci privat VAPID (base64url, 32 byte). RAHASIA.
// - PUSH_CRON_SECRET       : kunci acak; cron mengirimnya di header x-push-secret.
//                            Nilai yang sama disimpan di Vault (push_cron_secret).
// - WEB_PUSH_SUBJECT (opsional): default https://hosela-hub.vercel.app
// Kunci dibuat dengan: node tools/buat-kunci-push.mjs (hasil di supabase-clone/.env.push, tidak masuk Git).
import { createKirimPushHandler } from './push.ts'

const handle = createKirimPushHandler({
  supabaseUrl: Deno.env.get('SUPABASE_URL') || '',
  serviceKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
  cronSecret: Deno.env.get('PUSH_CRON_SECRET') || '',
  vapidPublik: Deno.env.get('WEB_PUSH_VAPID_PUBLIC') || '',
  vapidPrivat: Deno.env.get('WEB_PUSH_VAPID_PRIVATE') || '',
  vapidSubject: Deno.env.get('WEB_PUSH_SUBJECT') || 'https://hosela-hub.vercel.app',
})

Deno.serve(handle)
