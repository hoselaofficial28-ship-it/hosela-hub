// Buat kunci notifikasi HP (VAPID) + kunci cron untuk Edge Function kirim-push.
// Hasil disimpan di supabase-clone/.env.push (diabaikan Git & Vercel). Jalankan SEKALI:
//   node supabase-clone/tools/buat-kunci-push.mjs
// File lama tidak ditimpa (kunci baru = semua HP harus menyalakan notifikasi ulang).
// Yang dicetak ke layar hanya kunci PUBLIK (aman, dipakai di app/js/push.js).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buatKunciVapidBaru, b64urlKe } from '../supabase/functions/kirim-push/webpush.ts';

const tujuan = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.env.push');
if (fs.existsSync(tujuan)) {
  console.error('BERHENTI: ' + tujuan + ' sudah ada. Kunci lama tidak ditimpa.');
  process.exit(1);
}
const vapid = await buatKunciVapidBaru();
const cron = b64urlKe(crypto.getRandomValues(new Uint8Array(32)));
fs.writeFileSync(tujuan, [
  '# Kunci notifikasi HP Hosela Hub (dibuat ' + new Date().toISOString() + '). RAHASIA: jangan di-commit.',
  'WEB_PUSH_VAPID_PUBLIC=' + vapid.publik,
  'WEB_PUSH_VAPID_PRIVATE=' + vapid.privat,
  'PUSH_CRON_SECRET=' + cron,
  '',
].join('\n'), { encoding: 'utf8', flag: 'wx' });
console.log('Tersimpan: ' + tujuan);
console.log('Kunci publik (isi ke PUSH_VAPID_PUBLIC di app/js/push.js): ' + vapid.publik);
