// Tes notifikasi HP (web push PWA, 26 Des 2026). Tanpa jaringan & tanpa database asli.
//  1) Enkripsi isi pesan = contoh resmi RFC 8291 bab 5 (byte per byte).
//  2) JWT VAPID sah (tanda tangan diverifikasi kunci publik) + header kirim benar,
//     isi pesan bisa dibuka lagi oleh "HP" uji.
//  3) Edge Function kirim-push: kunci cron, antrean, status, langganan mati dibuang, uji dari aplikasi.
//  4) Service worker: notifikasi tampil + ditekan membuka layar yang benar.
//  5) Banner izin notifikasi (Android/iPhone) dan migrasi 081.
// Jalankan: node tests/web-push.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { enkripsiAes128gcm, buatJwtVapid, kirimPush, b64urlKe, b64urlDari, buatKunciVapidBaru } from '../supabase/functions/kirim-push/webpush.ts';
import { createKirimPushHandler, statusSetelahKirim, isiNotifikasi } from '../supabase/functions/kirim-push/push.ts';

const enc = new TextEncoder();
const dec = new TextDecoder();

// ---------------------------------------------------------------- 1) RFC 8291
{
  const out = await enkripsiAes128gcm(enc.encode('When I grow up, I want to be a watermelon'),
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    'BTBZMqHH6r4Tts7J_aSIgg',
    {
      salt: b64urlDari('DGv6ra1nlYgDCS1FRnbzlw'),
      kunciServer: {
        publik: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
        privat: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
      },
    });
  assert.equal(b64urlKe(out),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    'hasil enkripsi harus sama persis dengan contoh RFC 8291');
  await assert.rejects(() => enkripsiAes128gcm(enc.encode('x'), 'BAD', 'BTBZMqHH6r4Tts7J_aSIgg'), /65 byte/);
  await assert.rejects(() => enkripsiAes128gcm(enc.encode('x'),
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', 'AAAA'), /16 byte/);
}

// Pembuka pesan (peran HP) untuk memastikan isi yang dikirim benar-benar terbaca.
async function hmac(k, d) {
  const key = await crypto.subtle.importKey('raw', k, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, d));
}
const gab = (...b) => { const o = new Uint8Array(b.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of b) { o.set(x, i); i += x.length; } return o; };
async function bukaPesan(body, uaPrivatKey, uaPublikRaw, authBytes) {
  const salt = body.slice(0, 16);
  const idlen = body[20];
  const asPub = body.slice(21, 21 + idlen);
  const sandi = body.slice(21 + idlen);
  const asKey = await crypto.subtle.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, uaPrivatKey, 256));
  const prkKey = await hmac(authBytes, ecdh);
  const ikm = await hmac(prkKey, gab(enc.encode('WebPush: info'), new Uint8Array([0]), uaPublikRaw, asPub, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, gab(enc.encode('Content-Encoding: aes128gcm'), new Uint8Array([0, 1])))).slice(0, 16);
  const nonce = (await hmac(prk, gab(enc.encode('Content-Encoding: nonce'), new Uint8Array([0, 1])))).slice(0, 12);
  const k = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['decrypt']);
  const polos = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, k, sandi));
  assert.equal(polos[polos.length - 1], 2, 'penanda record terakhir 0x02');
  return JSON.parse(dec.decode(polos.slice(0, -1)));
}

// ---------------------------------------------------------------- 2) VAPID + kirim
const vapid = { ...(await buatKunciVapidBaru()), subject: 'https://hosela-hub.vercel.app' };
assert.equal(b64urlDari(vapid.publik).length, 65);
assert.equal(b64urlDari(vapid.privat).length, 32);

const ua = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const uaPub = new Uint8Array(await crypto.subtle.exportKey('raw', ua.publicKey));
const uaAuth = crypto.getRandomValues(new Uint8Array(16));
const LANGGANAN = { endpoint: 'https://fcm.googleapis.com/fcm/send/uji-123', p256dh: b64urlKe(uaPub), auth: b64urlKe(uaAuth) };

{
  const now = 1_798_000_000;
  const jwt = await buatJwtVapid('https://fcm.googleapis.com', vapid.subject, vapid, now);
  const [h, c, t] = jwt.split('.');
  assert.deepEqual(JSON.parse(dec.decode(b64urlDari(h))), { typ: 'JWT', alg: 'ES256' });
  const klaim = JSON.parse(dec.decode(b64urlDari(c)));
  assert.deepEqual(klaim, { aud: 'https://fcm.googleapis.com', exp: now + 1800, sub: 'https://hosela-hub.vercel.app' });
  assert.ok(!/@/.test(klaim.sub), 'subject VAPID tidak memuat email pribadi');
  const pub = await crypto.subtle.importKey('raw', b64urlDari(vapid.publik), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, b64urlDari(t), enc.encode(h + '.' + c)), 'tanda tangan JWT sah');
}

{
  let dikirim = null;
  const fetchPalsu = async (url, init) => { dikirim = { url, init }; return new Response('', { status: 201 }); };
  const isi = { judul: 'Jangan lupa tap pulang', isi: 'Jam pulang 17:00', url: '/?goto=camera' };
  const h = await kirimPush(LANGGANAN, isi, vapid, { ttl: 3600, topic: 'pulang-20261226', fetchFn: fetchPalsu });
  assert.deepEqual(h, { status: 201, ok: true, hapus: false, pesan: 'Terkirim' });
  assert.equal(dikirim.url, LANGGANAN.endpoint);
  assert.equal(dikirim.init.method, 'POST');
  assert.match(dikirim.init.headers.Authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]{87}$/);
  assert.equal(dikirim.init.headers['Content-Encoding'], 'aes128gcm');
  assert.equal(dikirim.init.headers.TTL, '3600');
  assert.equal(dikirim.init.headers.Urgency, 'high');
  assert.equal(dikirim.init.headers.Topic, 'pulang-20261226');
  assert.deepEqual(await bukaPesan(dikirim.init.body, ua.privateKey, uaPub, uaAuth), isi, 'HP penerima bisa membuka isi pesan');

  const mati = await kirimPush(LANGGANAN, isi, vapid, { fetchFn: async () => new Response('gone', { status: 410 }) });
  assert.equal(mati.hapus, true);
  assert.match(mati.pesan, /HTTP 410/);
  const sibuk = await kirimPush(LANGGANAN, isi, vapid, { fetchFn: async () => new Response('busy', { status: 503 }) });
  assert.equal(sibuk.hapus, false);
  const putus = await kirimPush(LANGGANAN, isi, vapid, { fetchFn: async () => { throw new Error('ECONNRESET'); } });
  assert.equal(putus.status, 0);
  assert.match(putus.pesan, /ECONNRESET/);
  assert.equal((await kirimPush({ ...LANGGANAN, endpoint: 'http://tidak-aman' }, isi, vapid, { fetchFn: fetchPalsu })).hapus, true);
}

assert.equal(statusSetelahKirim([], 1), 'TANPA_PERANGKAT');
assert.equal(statusSetelahKirim([{ ok: true, status: 201, hapus: false }, { ok: false, status: 410, hapus: true }], 1), 'TERKIRIM');
assert.equal(statusSetelahKirim([{ ok: false, status: 503, hapus: false }], 1), 'MENUNGGU', 'gangguan sesaat dicoba lagi');
assert.equal(statusSetelahKirim([{ ok: false, status: 503, hapus: false }], 3), 'GAGAL', 'maksimal 3 percobaan');
assert.equal(statusSetelahKirim([{ ok: false, status: 403, hapus: false }], 1), 'GAGAL', 'ditolak permanen tidak diulang');
{
  const i = isiNotifikasi({ id: 'x', jenis: 'PENGINGAT_PULANG_15', judul: 'J', isi: 'I', url: '/?goto=pengingat-pulang', tag: 't', aksi: [{ id: 'pulang', judul: 'Saya sudah pulang', url: '/?goto=konfirmasi-pulang' }, { id: 'lembur', judul: 'Masih kerja / lembur', url: '/?goto=ajukan-lembur' }, { id: 'lain', judul: 'x' }] });
  assert.equal(i.tahan, true, 'pengingat kedua tetap tampil sampai ditekan');
  assert.equal(i.aksi.length, 2, 'maksimal 2 tombol');
  assert.equal(isiNotifikasi({ jenis: 'PENGINGAT_PULANG', judul: 'J', isi: 'I' }).tahan, false);
}

// ---------------------------------------------------------------- 3) Edge Function kirim-push
const SUPA = 'https://uji.supabase.co';
const SERVICE = 'kunci-service-palsu';
const CRON = 'rahasia-cron-uji-1234567890';
const NOW = Date.parse('2026-12-26T10:05:00Z'); // 17.05 WIB
const U1 = '00000000-0000-4000-8000-000000000001';
const U2 = '00000000-0000-4000-8000-000000000002';
const U3 = '00000000-0000-4000-8000-000000000003';

function dbPalsu() {
  const db = {
    push_outbox: [
      { id: 'm1', user_id: U1, jenis: 'PENGINGAT_PULANG', judul: 'Jangan lupa tap pulang', isi: 'Jam pulang 17:00', url: '/?goto=camera', tag: 'pulang-20261226', aksi: [], ttl_detik: 3600, percobaan: 0, status: 'MENUNGGU', kedaluwarsa_at: '2026-12-26T11:00:00Z', created_at: '2026-12-26T10:00:00Z' },
      { id: 'm2', user_id: U2, jenis: 'PENGINGAT_PULANG', judul: 'Jangan lupa tap pulang', isi: 'x', url: '/', tag: null, aksi: [], ttl_detik: 3600, percobaan: 0, status: 'MENUNGGU', kedaluwarsa_at: '2026-12-26T11:00:00Z', created_at: '2026-12-26T10:00:01Z' },
      { id: 'm3', user_id: U1, jenis: 'KEPUTUSAN', judul: 'Basi', isi: 'x', url: '/', tag: null, aksi: [], ttl_detik: 60, percobaan: 0, status: 'MENUNGGU', kedaluwarsa_at: '2026-12-26T09:00:00Z', created_at: '2026-12-26T08:00:00Z' },
      { id: 'm4', user_id: U3, jenis: 'PERSETUJUAN', judul: 'Lembur', isi: 'x', url: '/', tag: null, aksi: [], ttl_detik: 3600, percobaan: 0, status: 'TERKIRIM', kedaluwarsa_at: '2026-12-27T00:00:00Z', created_at: '2026-12-26T07:00:00Z' },
    ],
    push_subscriptions: [
      { id: 's1', user_id: U1, endpoint: LANGGANAN.endpoint, p256dh: LANGGANAN.p256dh, auth: LANGGANAN.auth, perangkat: 'android', gagal_beruntun: 0 },
      { id: 's2', user_id: U1, endpoint: 'https://web.push.apple.com/mati', p256dh: LANGGANAN.p256dh, auth: LANGGANAN.auth, perangkat: 'iphone', gagal_beruntun: 2 },
      { id: 's3', user_id: U3, endpoint: 'https://fcm.googleapis.com/fcm/send/u3', p256dh: LANGGANAN.p256dh, auth: LANGGANAN.auth, perangkat: 'android', gagal_beruntun: 0 },
    ],
    profiles: [{ id: U1, nama: 'Uji Satu', status: 'AKTIF' }, { id: U3, nama: 'Uji Tiga', status: 'AKTIF' }],
  };
  const log = [];
  const pushKirim = [];
  function cocok(row, params) {
    for (const [k, v] of params) {
      if (['select', 'order', 'limit'].includes(k)) continue;
      const nilai = String(row[k] ?? '');
      if (v.startsWith('eq.')) { if (nilai !== v.slice(3)) return false; }
      else if (v.startsWith('in.(')) { if (!v.slice(4, -1).split(',').includes(nilai)) return false; }
      else if (v.startsWith('gte.')) { if (!(Date.parse(row[k]) >= Date.parse(v.slice(4)))) return false; }
      else throw new Error('filter tidak dikenal di tes: ' + k + '=' + v);
    }
    return true;
  }
  async function fetchImpl(url, init = {}) {
    const u = new URL(url);
    if (u.origin !== SUPA) {
      pushKirim.push(u.href);
      if (u.href.includes('/mati')) return new Response('expired', { status: 410 });
      return new Response('', { status: 201 });
    }
    if (u.pathname === '/auth/v1/user') {
      const tok = (init.headers.Authorization || '').replace('Bearer ', '');
      if (tok === 'jwt-u1') return Response.json({ id: U1 });
      if (tok === 'jwt-u2') return Response.json({ id: U2 });
      return new Response('{}', { status: 401 });
    }
    assert.equal(init.headers.apikey, SERVICE, 'memakai kunci service di server');
    const tabel = u.pathname.replace('/rest/v1/', '');
    const method = init.method || 'GET';
    log.push(method + ' ' + tabel + decodeURIComponent(u.search));
    const rows = db[tabel];
    if (method === 'GET') {
      const kolom = u.searchParams.get('select').split(',');
      return Response.json(rows.filter((r) => cocok(r, u.searchParams)).map((r) => Object.fromEntries(kolom.map((c) => [c, r[c] ?? null]))));
    }
    if (method === 'PATCH') {
      const body = JSON.parse(init.body);
      const kena = rows.filter((r) => cocok(r, u.searchParams));
      kena.forEach((r) => Object.assign(r, body));
      return init.headers.Prefer === 'return=representation' ? Response.json(kena) : new Response(null, { status: 204 });
    }
    if (method === 'DELETE') {
      db[tabel] = rows.filter((r) => !cocok(r, u.searchParams));
      return new Response(null, { status: 204 });
    }
    if (method === 'POST') {
      const body = JSON.parse(init.body);
      rows.push({ id: 'baru' + rows.length, status: 'MENUNGGU', percobaan: 0, aksi: [], created_at: new Date(NOW).toISOString(), ...body });
      return new Response('', { status: 201 });
    }
    throw new Error('method ' + method);
  }
  return { db, log, pushKirim, fetchImpl };
}

const cfgDasar = { supabaseUrl: SUPA, serviceKey: SERVICE, cronSecret: CRON, vapidPublik: vapid.publik, vapidPrivat: vapid.privat, vapidSubject: vapid.subject, now: () => NOW };
const post = (headers = {}, body = {}) => new Request('https://x/functions/v1/kirim-push', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

{
  const kosong = createKirimPushHandler({ ...cfgDasar, vapidPrivat: '' });
  const r = await kosong(post({ 'x-push-secret': CRON }));
  assert.equal(r.status, 503);
  assert.match((await r.json()).msg, /WEB_PUSH_VAPID_PRIVATE/);

  const f = dbPalsu();
  const h = createKirimPushHandler({ ...cfgDasar, fetchImpl: f.fetchImpl });
  assert.equal((await h(post({ 'x-push-secret': 'salah' }))).status, 401);
  assert.equal(f.log.length, 0, 'kunci cron salah tidak menyentuh database');
  assert.equal((await h(new Request('https://x', { method: 'GET' }))).status, 405);

  const jawab = await (await h(post({ 'x-push-secret': CRON }))).json();
  assert.equal(jawab.success, true);
  assert.equal(jawab.mode, 'cron');
  assert.equal(jawab.kedaluwarsa, 1);
  assert.equal(jawab.terkirim, 1);
  assert.equal(jawab.tanpaPerangkat, 1);
  assert.equal(jawab.langgananDihapus, 1);
  const st = Object.fromEntries(f.db.push_outbox.map((m) => [m.id, m.status]));
  assert.deepEqual(st, { m1: 'TERKIRIM', m2: 'TANPA_PERANGKAT', m3: 'KEDALUWARSA', m4: 'TERKIRIM' });
  assert.equal(f.db.push_outbox.find((m) => m.id === 'm1').percobaan, 1);
  assert.deepEqual(f.db.push_outbox.find((m) => m.id === 'm1').hasil.map((x) => [x.perangkat, x.ok]), [['android', true], ['iphone', false]]);
  assert.deepEqual(f.db.push_subscriptions.map((s) => s.id), ['s1', 's3'], 'langganan HP yang sudah mati (410) dibuang');
  assert.equal(f.db.push_subscriptions[0].gagal_beruntun, 0);
  assert.ok(f.db.push_subscriptions[0].terakhir_berhasil);
  assert.ok(f.log.some((l) => l.startsWith('PATCH push_outbox') && l.includes('status=eq.MENUNGGU')), 'antrean diklaim dulu (anti kirim dobel)');
  assert.equal(f.pushKirim.length, 2, 'm1 ke 2 HP, m2 tanpa HP, m3 basi, m4 sudah terkirim');

  // Proses kedua: tidak ada yang dikirim ulang.
  const lagi = await (await h(post({ 'x-push-secret': CRON }))).json();
  assert.equal(lagi.diproses, 0);
  assert.equal(f.pushKirim.length, 2);
}

{
  const f = dbPalsu();
  const h = createKirimPushHandler({ ...cfgDasar, fetchImpl: f.fetchImpl });
  assert.equal((await h(post({}, { uji: true }))).status, 401, 'uji tanpa login ditolak');
  assert.equal((await h(post({ Authorization: 'Bearer jwt-palsu' }, { uji: true }))).status, 401);
  assert.equal((await h(post({ Authorization: 'Bearer jwt-u1' }, { hapus: true }))).status, 400);
  // Antrean lama akun ini sudah terkirim: yang diproses hanya pesan uji.
  f.db.push_outbox.forEach((m) => { if (m.user_id === U1) m.status = 'TERKIRIM'; });
  const r = await (await h(post({ Authorization: 'Bearer jwt-u1' }, { uji: true }))).json();
  assert.equal(r.success, true);
  assert.equal(r.perangkat, 2);
  assert.equal(r.terkirim, 1);
  assert.match(r.msg, /terkirim ke 1 dari 2 perangkat/);
  assert.match(f.db.push_outbox.find((m) => m.jenis === 'UJI').isi, /17:05 WIB/);
  assert.equal(f.db.push_outbox.find((m) => m.id === 'm2').status, 'MENUNGGU', 'uji hanya memproses antrean akun itu');
  assert.deepEqual(r.hasil.map((x) => [x.perangkat, x.ok]), [['android', true], ['iphone', false]], 'hasil per perangkat terlihat');
  assert.match(r.hasil[1].pesan, /HTTP 410/, 'sebab gagal ditampilkan apa adanya');
  const kedua = await h(post({ Authorization: 'Bearer jwt-u1' }, { uji: true }));
  assert.equal(kedua.status, 429, 'uji dibatasi 1x per menit');
  const tanpaHp = await (await h(post({ Authorization: 'Bearer jwt-u2' }, { uji: true }))).json();
  assert.equal(tanpaHp.success, false, 'akun tanpa profil aktif / tanpa HP');
}

// ---------------------------------------------------------------- 4) service worker
{
  const src = fs.readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');
  const listeners = {};
  const tampil = [];
  const pesanKlien = [];
  const dibuka = [];
  let klien = [];
  const self = {
    location: { origin: 'https://hosela-hub.vercel.app' },
    addEventListener: (t, fn) => { listeners[t] = fn; },
    skipWaiting: () => Promise.resolve(),
    registration: { showNotification: (judul, opsi) => { tampil.push({ judul, opsi }); return Promise.resolve(); } },
    clients: {
      claim: () => Promise.resolve(),
      matchAll: async () => klien,
      openWindow: async (url) => { dibuka.push(url); },
    },
  };
  const ctx = { self, caches: {}, fetch: () => Promise.reject(new Error('x')), URL, console, Date, Promise };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  for (const t of ['install', 'activate', 'fetch', 'push', 'notificationclick']) assert.equal(typeof listeners[t], 'function', 'listener ' + t);

  let tunggu = null;
  const eventPush = (data) => ({ data: { json: () => data, text: () => JSON.stringify(data) }, waitUntil: (p) => { tunggu = p; } });
  listeners.push(eventPush({ id: 'm9', judul: 'Belum ada tap pulang', isi: 'Sudah 15 menit', url: '/?goto=pengingat-pulang&tgl=2026-12-26', tag: 'pulang-20261226', tahan: true,
    aksi: [{ id: 'pulang', judul: 'Saya sudah pulang', url: '/?goto=konfirmasi-pulang&tgl=2026-12-26' }, { id: 'lembur', judul: 'Masih kerja / lembur', url: '/?goto=ajukan-lembur&tgl=2026-12-26' }] }));
  await tunggu;
  assert.equal(tampil[0].judul, 'Belum ada tap pulang');
  assert.equal(tampil[0].opsi.body, 'Sudah 15 menit');
  assert.deepEqual(tampil[0].opsi.actions.map((a) => [a.action, a.title]), [['pulang', 'Saya sudah pulang'], ['lembur', 'Masih kerja / lembur']]);
  assert.equal(tampil[0].opsi.requireInteraction, true);
  assert.equal(tampil[0].opsi.tag, 'pulang-20261226');
  assert.equal(tampil[0].opsi.renotify, true);

  const klik = (action, data) => {
    let p = null;
    listeners.notificationclick({ action, notification: { data, close() {} }, waitUntil: (x) => { p = x; } });
    return p;
  };
  // Aplikasi belum terbuka -> buka jendela baru di tautan tombol.
  await klik('pulang', tampil[0].opsi.data);
  assert.equal(dibuka[0], 'https://hosela-hub.vercel.app/?goto=konfirmasi-pulang&tgl=2026-12-26');
  // Ketuk badan notifikasi (iPhone tidak punya tombol) -> url utama.
  await klik('', tampil[0].opsi.data);
  assert.equal(dibuka[1], 'https://hosela-hub.vercel.app/?goto=pengingat-pulang&tgl=2026-12-26');
  // Aplikasi sudah terbuka -> kirim pesan ke halaman lalu fokus, tidak membuka tab baru.
  let fokus = 0;
  klien = [{ url: 'https://hosela-hub.vercel.app/#home', postMessage: (m) => pesanKlien.push(m), focus: () => { fokus++; } }];
  await klik('lembur', tampil[0].opsi.data);
  assert.deepEqual(JSON.parse(JSON.stringify(pesanKlien[0])), { type: 'hh-buka', url: 'https://hosela-hub.vercel.app/?goto=ajukan-lembur&tgl=2026-12-26' });
  assert.equal(fokus, 1);
  assert.equal(dibuka.length, 2);
  // Tautan ke situs lain tidak diikuti.
  klien = [];
  await klik('', { url: 'https://situs-lain.example/phish' });
  assert.equal(dibuka[2], 'https://hosela-hub.vercel.app/');
  // Pesan tanpa data tetap tampil (tidak error).
  listeners.push({ data: null, waitUntil: (p) => { tunggu = p; } });
  await tunggu;
  assert.equal(tampil[1].judul, 'Hosela Hub');

  // Semua aset yang di-cache benar-benar ada (aset hilang = service worker gagal terpasang).
  const aset = [...src.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]).filter((a) => a);
  for (const a of aset) assert.ok(fs.existsSync(new URL('../app/' + a, import.meta.url)), 'aset sw.js tidak ada: ' + a);
  for (const a of ['js/push.js', 'js/absensi-saya.js', 'js/persetujuan-absensi.js']) assert.ok(aset.includes(a), 'sw.js belum memuat ' + a);
}

// ---------------------------------------------------------------- 5) banner izin + migrasi
{
  const src = fs.readFileSync(new URL('../app/js/push.js', import.meta.url), 'utf8');
  const el = {};
  const elemen = (id) => el[id] || (el[id] = { id, innerHTML: '', hidden: true, disabled: false, textContent: '' });
  const ctx = {
    console, String, Number, Promise, Uint8Array, atob, Date, JSON, Math,
    document: { getElementById: elemen },
    navigator: { userAgent: '', maxTouchPoints: 0 },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    currentUser: { id: U1, nama: 'Uji' },
    showToast: () => {},
    gasCall: () => {},
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
  const IPHONE17 = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
  const IPHONE163 = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.3 Mobile/15E148 Safari/604.1';
  const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
  const lengkap = { adaSW: true, adaPush: true, adaNotif: true };
  const info = (o) => ctx.pushInfoPerangkat(o);
  assert.equal(info({ ua: ANDROID, ...lengkap, izin: 'default' }).keadaan, 'MINTA_IZIN');
  assert.equal(info({ ua: ANDROID, ...lengkap, izin: 'default' }).perangkat, 'android');
  assert.equal(info({ ua: ANDROID, ...lengkap, izin: 'granted' }).keadaan, 'AKTIF');
  assert.equal(info({ ua: ANDROID, ...lengkap, izin: 'denied' }).keadaan, 'DIBLOKIR');
  assert.equal(info({ ua: ANDROID, adaSW: true, adaPush: false, adaNotif: false }).keadaan, 'TIDAK_DIDUKUNG');
  assert.equal(info({ ua: IPHONE17, adaSW: true, adaPush: false, adaNotif: false, standalone: false }).keadaan, 'PASANG_DULU', 'iPhone dari Safari: pasang dulu');
  assert.equal(info({ ua: IPHONE17, ...lengkap, standalone: true, izin: 'default' }).keadaan, 'MINTA_IZIN');
  assert.equal(info({ ua: IPHONE17, ...lengkap, standalone: true, izin: 'default' }).perangkat, 'iphone');
  assert.equal(info({ ua: IPHONE163, adaSW: true, adaPush: false, adaNotif: false, standalone: true }).keadaan, 'UPDATE_IOS');
  assert.equal(info({ ua: IPAD, maxTouchPoints: 5, adaSW: true, adaPush: false, adaNotif: false, standalone: false }).keadaan, 'PASANG_DULU', 'iPad versi baru menyamar Mac');
  assert.equal(info({ ua: IPAD, maxTouchPoints: 0, ...lengkap, izin: 'default' }).perangkat, 'pc', 'Mac sungguhan = PC');

  assert.equal(ctx.pushIsiBanner(info({ ua: ANDROID, ...lengkap, izin: 'granted' })), null, 'sudah aktif: banner tidak tampil');
  const a = ctx.pushIsiBanner(info({ ua: ANDROID, ...lengkap, izin: 'default' }));
  assert.equal(a.tombol, 'Nyalakan');
  assert.match(a.langkah.join(' '), /Chrome/);
  const blokirAndroid = ctx.pushIsiBanner(info({ ua: ANDROID, ...lengkap, izin: 'denied' }));
  assert.match(blokirAndroid.langkah.join(' '), /Izin → Notifikasi/);
  const blokirIphone = ctx.pushIsiBanner(info({ ua: IPHONE17, ...lengkap, standalone: true, izin: 'denied' }));
  assert.match(blokirIphone.langkah.join(' '), /Pengaturan iPhone → Notifikasi → Hosela Hub/);
  const pasang = ctx.pushIsiBanner(info({ ua: IPHONE17, adaSW: true, standalone: false }));
  assert.match(pasang.langkah.join(' '), /Tambahkan ke Layar Utama/);
  assert.equal(pasang.tombol, null);
  assert.match(ctx.pushIsiBanner(info({ ua: IPHONE163, adaSW: true, standalone: true })).teks, /iOS 16\.4.*iOS 16\.3/);

  // Banner Beranda: tampil sampai diizinkan, "Nanti" hanya untuk sesi ini.
  ctx.navigator.userAgent = ANDROID;
  ctx.PushManager = function () {};
  ctx.Notification = { permission: 'default' };
  ctx.navigator.serviceWorker = {};
  ctx.renderBannerNotifikasi();
  assert.equal(elemen('push-banner').hidden, false);
  assert.match(elemen('push-banner').innerHTML, /Nyalakan notifikasi HP/);
  assert.match(elemen('push-banner').innerHTML, /onclick="aktifkanNotifikasi\(\)"/);
  ctx.sembunyikanBannerNotifikasi();
  assert.equal(elemen('push-banner').hidden, true);
  ctx.renderBannerNotifikasi('Gagal menyalakan notifikasi: AbortError');
  assert.equal(elemen('push-banner').hidden, false, 'error tetap ditampilkan walau banner sempat disembunyikan');
  assert.match(elemen('push-banner').innerHTML, /AbortError/);
  ctx.Notification.permission = 'granted';
  ctx._pushBannerDisembunyikan = false;
  ctx.renderBannerNotifikasi();
  assert.equal(elemen('push-banner').hidden, true, 'izin sudah ada: banner hilang');

  // Kunci publik di aplikasi = kunci publik yang disimpan untuk server (file lokal, bila ada).
  const kunciApp = (src.match(/PUSH_VAPID_PUBLIC = '([\w-]+)'/) || [])[1];
  assert.equal(b64urlDari(kunciApp).length, 65, 'kunci publik VAPID di push.js 65 byte');
  const envPush = new URL('../.env.push', import.meta.url);
  if (fs.existsSync(envPush)) {
    const pub = (fs.readFileSync(envPush, 'utf8').match(/^WEB_PUSH_VAPID_PUBLIC=(.+)$/m) || [])[1];
    assert.equal(kunciApp, pub && pub.trim(), 'kunci publik push.js harus sama dengan .env.push');
  }
}

{
  const sql = fs.readFileSync(new URL('../supabase/migrations/20261226000081_web_push.sql', import.meta.url), 'utf8');
  for (const t of ['push_subscriptions', 'push_outbox']) {
    assert.match(sql, new RegExp(`alter table public\\.${t} enable row level security`), 'RLS ' + t);
    assert.match(sql, new RegExp(`revoke all on public\\.${t} from public, anon, authenticated`), 'browser tidak boleh akses langsung ' + t);
    assert.match(sql, new RegExp(`grant select, insert, update, delete on public\\.${t} to service_role`));
  }
  assert.match(sql, /grant execute on function public\._antre_push\(uuid,text,text,text,text,text,jsonb,integer\) to service_role;/);
  assert.doesNotMatch(sql, /grant execute on function public\._antre_push[^;]*authenticated/, 'karyawan tidak boleh mengantre push sembarangan');
  assert.match(sql, /bagian in \('Owner','Finance'\)/, 'penyetuju = Owner + Finance');
  const cron = fs.readFileSync(new URL('../supabase/migrations/20261226000083_pengingat_pulang.sql', import.meta.url), 'utf8');
  assert.match(cron, /cron\.schedule\('push-pengingat-pulang', '\* \* \* \* \*', 'select public\._cron_pengingat_pulang\(\);'\)/);
  assert.match(cron, /vault\.decrypted_secrets where name = 'push_cron_secret'/);
  assert.doesNotMatch(cron, /PUSH_CRON_SECRET=|x-push-secret', '[A-Za-z0-9_-]{20,}'/, 'rahasia cron tidak ditulis di migrasi');
  const cfg = fs.readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8');
  assert.match(cfg, /\[functions\.kirim-push\]\s*\n(#.*\n)*verify_jwt = false/);
}

console.log('Web push (RFC 8291, VAPID, kirim-push, service worker, banner Android/iPhone, migrasi 081/083): ok');
