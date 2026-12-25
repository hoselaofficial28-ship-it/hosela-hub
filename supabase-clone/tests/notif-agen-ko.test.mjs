// Test relay notifikasi agen -> Telegram Ko (supabase/functions/notif-agen-ko).
// Telegram PALSU: tidak mengirim pesan sungguhan. Jalankan: node tests/notif-agen-ko.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createRelayHandler, SUMBER } from '../supabase/functions/notif-agen-ko/relay.ts';

const KUNCI_PROFIT = crypto.randomBytes(32).toString('base64url');
const KUNCI_FINANCE = crypto.randomBytes(32).toString('base64url');
const terkirim = [];
let jawabTelegram = () => Response.json({ ok: true, result: { message_id: 1 } });
const dicek = [];
let jawabGetChat = () => Response.json({ ok: true, result: { id: 777, type: 'private' } });
async function telegramPalsu(url, init) {
  if (/\/getChat$/.test(url)) {
    assert.match(url, /^https:\/\/api\.telegram\.org\/bot123:TOKENPALSU\/getChat$/);
    dicek.push(JSON.parse(init.body));
    return jawabGetChat();
  }
  assert.match(url, /^https:\/\/api\.telegram\.org\/bot123:TOKENPALSU\/sendMessage$/);
  terkirim.push(JSON.parse(init.body));
  return jawabTelegram();
}
const buat = (extra = {}) => createRelayHandler({
  keys: { profit: KUNCI_PROFIT, finance: KUNCI_FINANCE, gudang: 'pendek' },
  telegramToken: '123:TOKENPALSU', telegramChatId: '777', fetchImpl: telegramPalsu, ...extra,
});
const h = buat();
async function kirim(body, { kunci = KUNCI_PROFIT, method = 'POST', handler = h, mentah } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (kunci) headers.Authorization = `Bearer ${kunci}`;
  const res = await handler(new Request('http://x/notif-agen-ko', { method, headers, body: method === 'POST' ? (mentah ?? JSON.stringify(body)) : undefined }));
  return { status: res.status, json: await res.json() };
}

// Kunci & kesiapan
assert.equal((await kirim({ pesan: 'x' }, { kunci: '' })).status, 401);
assert.equal((await kirim({ pesan: 'x' }, { kunci: KUNCI_PROFIT + 'x' })).status, 401);
assert.equal((await kirim({ pesan: 'x' }, { kunci: 'pendek' })).status, 401, 'kunci sumber yang terlalu pendek tidak pernah aktif');
assert.equal((await kirim({ pesan: 'x' }, { handler: buat({ keys: {} }) })).status, 503);
assert.match((await kirim({ pesan: 'x' }, { handler: buat({ telegramChatId: '' }) })).json.error, /TELEGRAM_CHAT_ID/);
assert.match((await kirim({ pesan: 'x' }, { handler: buat({ telegramToken: '' }) })).json.error, /TELEGRAM_BOT_TOKEN_KEUANGAN/);
assert.equal((await kirim(null, { method: 'GET' })).status, 405);
assert.equal(terkirim.length, 0);

// Validasi isi
for (const [body, pola, mentah] of [
  [null, /bukan JSON/, '{rusak'],
  [[], /objek JSON/],
  [{}, /pesan wajib/],
  [{ pesan: 'ok', chat_id: '999' }, /Kolom tidak dikenal: chat_id/],
  [{ pesan: 'a'.repeat(3501) }, /maksimal 3500/],
]) {
  const r = await kirim(body, { mentah });
  assert.equal(r.status, 400, JSON.stringify(r.json));
  assert.match(r.json.error, pola);
}
assert.equal((await kirim(null, { mentah: JSON.stringify({ pesan: 'a'.repeat(9000) }) })).status, 413);
assert.equal(terkirim.length, 0, 'input salah tidak pernah mengirim');

// Uji kesiapan {"cek": true}: memanggil getChat, TIDAK mengirim pesan
let c = await kirim({ cek: true });
assert.deepEqual(c, { status: 200, json: { ok: true, sumber: 'profit', siap: true } });
assert.deepEqual(dicek, [{ chat_id: '777' }]);
assert.equal(terkirim.length, 0, 'cek tidak mengirim pesan');
for (const body of [{ cek: false }, { cek: true, pesan: 'x' }, { cek: 'ya' }]) {
  const r0 = await kirim(body);
  assert.equal(r0.status, 400, JSON.stringify(body));
  assert.match(r0.json.error, /\{"cek": true\} saja/);
}
jawabGetChat = () => Response.json({ ok: false, description: 'Bad Request: chat not found' }, { status: 400 });
c = await kirim({ cek: true });
assert.equal(c.status, 502);
assert.equal(c.json.error, 'Telegram: Bad Request: chat not found (buka bot keuangan di Telegram lalu tekan Start, atau TELEGRAM_CHAT_ID salah)');
jawabGetChat = () => Response.json({ ok: false, description: 'Unauthorized' }, { status: 401 });
assert.match((await kirim({ cek: true })).json.error, /^Telegram: Unauthorized \(token bot keuangan salah/);
jawabGetChat = () => Response.json({ ok: true, result: { id: 777 } });
assert.equal(terkirim.length, 0);

// Kirim: label dari KUNCI, isi di-escape, chat tetap milik Ko, pratinjau link mati
let r = await kirim({ pesan: 'mengubah HPP TikTok\nMTR MN PTH: Rp 14.000 → Rp 16.000\nAlasan: <b>palsu</b> & "uji"' });
assert.deepEqual(r, { status: 200, json: { ok: true, sumber: 'profit' } });
assert.equal(terkirim[0].chat_id, '777');
assert.equal(terkirim[0].parse_mode, 'HTML');
assert.deepEqual(terkirim[0].link_preview_options, { is_disabled: true });
assert.equal(terkirim[0].text, `<b>${SUMBER.profit}</b>\nmengubah HPP TikTok\nMTR MN PTH: Rp 14.000 → Rp 16.000\nAlasan: &lt;b&gt;palsu&lt;/b&gt; &amp; &quot;uji&quot;`);
r = await kirim({ pesan: 'mengaku dari Profit' }, { kunci: KUNCI_FINANCE });
assert.equal(r.json.sumber, 'finance');
assert.match(terkirim[1].text, /^<b>Agen Keuangan \(Claude\) · Hosela Finance<\/b>\n/, 'label tidak bisa dipalsukan lewat isi pesan');

// Telegram menolak / putus: sebab asli ditampilkan, token disamarkan
jawabTelegram = () => Response.json({ ok: false, description: 'Bad Request: chat not found' }, { status: 400 });
r = await kirim({ pesan: 'uji' });
assert.deepEqual(r, { status: 502, json: { ok: false, error: 'Telegram: Bad Request: chat not found (buka bot keuangan di Telegram lalu tekan Start, atau TELEGRAM_CHAT_ID salah)' } });
jawabTelegram = () => { throw new Error('request to https://api.telegram.org/bot123:TOKENPALSU/sendMessage failed'); };
r = await kirim({ pesan: 'uji' });
assert.equal(r.status, 502);
assert.ok(!r.json.error.includes('TOKENPALSU'), r.json.error);
assert.match(r.json.error, /bot\[DISAMARKAN\]/);

// Statis: tanpa database, tanpa kunci asli, terdaftar di config
const src = fs.readFileSync(new URL('../supabase/functions/notif-agen-ko/relay.ts', import.meta.url), 'utf8');
const idx = fs.readFileSync(new URL('../supabase/functions/notif-agen-ko/index.ts', import.meta.url), 'utf8');
assert.doesNotMatch(src + idx, /rest\/v1|SERVICE_ROLE|createClient/, 'relay tidak menyentuh database');
assert.doesNotMatch(src + idx, /eyJ[A-Za-z0-9_-]{20,}|sb_secret_[A-Za-z0-9]|\d{8,}:[A-Za-z0-9_-]{30,}/);
for (const n of ['NOTIF_AGEN_KEY_PROFIT', 'NOTIF_AGEN_KEY_FINANCE', 'NOTIF_AGEN_KEY_GUDANG', 'TELEGRAM_BOT_TOKEN_KEUANGAN', 'TELEGRAM_CHAT_ID']) assert.match(idx, new RegExp(n));
assert.doesNotMatch(idx, /Deno\.env\.get\('TELEGRAM_BOT_TOKEN'\)/, 'bot absensi tidak dipakai relay keuangan');
assert.match(fs.readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8'), /\[functions\.notif-agen-ko\]\s*\n(#.*\n)*verify_jwt = false/);

console.log('Relay notif-agen-ko: kunci per sumber, validasi, escape, Telegram gagal, tanpa database: ok');
