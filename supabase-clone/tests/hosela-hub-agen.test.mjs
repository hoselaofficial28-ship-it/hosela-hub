// Test connector MCP "Agen HRD (Claude)" (supabase/functions/hosela-hub-agen).
// Database PALSU + Telegram PALSU: tidak menyentuh Supabase/Telegram produksi.
// Jalankan: node tests/hosela-hub-agen.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { createAgenHandler } from '../supabase/functions/hosela-hub-agen/agen.ts';

const KUNCI = crypto.randomBytes(32).toString('base64url');
const SERVICE_KEY = 'kunci-server-palsu';
const SUPABASE_URL = 'https://contoh-uji.supabase.co';
const U = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const Q = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// ---------------------------------------------------------------- data uji (anonim)
const profiles = [
  { id: U(1), nama: 'Uji Dimas', bagian: 'Packing', jabatan: 'Staff' },
  { id: U(2), nama: 'Uji <Rina>', bagian: 'Live', jabatan: 'Host' },
];
let overtime = [];
function resetData() {
  overtime = [
    { id: Q(1), user_id: U(1), tanggal: '2026-12-23', menit_lembur: 60, reward: 20000, keterangan: 'Pulang 23:26, lembur 1 jam', status: 'MENUNGGU', created_at: '2026-12-24T01:00:00Z' },
    { id: Q(2), user_id: U(2), tanggal: '2026-11-28', menit_lembur: 30, reward: 10000, keterangan: null, status: 'MENUNGGU', created_at: '2026-11-29T01:00:00Z' },
    { id: Q(3), user_id: U(1), tanggal: '2026-12-20', menit_lembur: 90, reward: 30000, keterangan: null, status: 'DISETUJUI', created_at: '2026-12-21T01:00:00Z' },
  ];
}
resetData();
const events = [
  { user_id: U(1), tanggal: '2026-12-23', jam: '23:26:10', tipe: 'PULANG', status: 'DITERIMA' },
  { user_id: U(1), tanggal: '2026-12-23', jam: '22:05:00', tipe: 'PULANG', status: 'DITERIMA' },
];
const payrollRuns = [{ bulan: '2026-11', status: 'PUBLISHED' }];
const rules = [
  { id: U(91), no_urut: 3, kategori: 'Sikap & Perilaku', isi: 'Dilarang <berkata kasar>.', updated_at: '2026-11-17T07:25:06Z' },
  { id: U(92), no_urut: 1, kategori: 'Waktu Kerja & Kehadiran', isi: 'Datang paling lambat 08.00.', updated_at: '2026-11-10T01:00:00Z' },
  { id: U(93), no_urut: 2, kategori: 'Waktu Kerja & Kehadiran', isi: 'Izin sakit wajib foto surat dokter.', updated_at: '2026-11-11T01:00:00Z' },
  { id: U(94), no_urut: 0, kategori: 'DOKUMEN PERATURAN', isi: ' https://drive.google.com/file/d/contoh ', updated_at: '2026-11-01T01:00:00Z' },
];
let agenAktif = true;

// ---------------------------------------------------------------- PostgREST palsu
const panggilan = [];
function filterRows(rows, params) {
  for (const [k, v] of params) {
    if (['select', 'order'].includes(k)) continue;
    if (k === 'and') {
      const [, a, b] = v.match(/^\(tanggal\.gte\.([\d-]+),tanggal\.lte\.([\d-]+)\)$/) || [];
      assert.ok(a && b, `filter and tidak dikenal: ${v}`);
      rows = rows.filter((r) => r.tanggal >= a && r.tanggal <= b);
    } else if (v.startsWith('eq.')) rows = rows.filter((r) => String(r[k]) === v.slice(3));
    else if (v.startsWith('in.(')) { const d = v.slice(4, -1).split(','); rows = rows.filter((r) => d.includes(String(r[k]))); }
    else throw new Error(`filter tidak dikenal di test: ${k}=${v}`);
  }
  return rows;
}
let telegram = [];
let telegramGagal = false;
async function fetchPalsu(url, init = {}) {
  const u = new URL(url);
  if (u.hostname === 'api.telegram.org') {
    assert.equal(init.method, 'POST');
    assert.match(u.pathname, /^\/bot.+\/sendMessage$/);
    const body = JSON.parse(init.body);
    telegram.push(body);
    if (telegramGagal) return Response.json({ ok: false, description: 'Bad Request: chat not found' }, { status: 400 });
    return Response.json({ ok: true });
  }
  assert.ok(u.href.startsWith(`${SUPABASE_URL}/rest/v1/`), `alamat tak dikenal: ${u.href}`);
  assert.equal(init.headers.apikey, SERVICE_KEY);
  const sumber = u.pathname.replace('/rest/v1/', '');
  panggilan.push({ method: init.method, sumber, body: init.body });
  if (init.method === 'POST') {
    assert.equal(sumber, 'rpc/agen_putuskan_lembur', 'satu-satunya tulis yang boleh');
    const b = JSON.parse(init.body);
    const gagal = (code, message) => Response.json({ code, message, details: null, hint: null }, { status: 400 });
    if (b.p_agent_kode !== 'AGEN_HRD') return gagal('42501', `Agen "${b.p_agent_kode}" tidak terdaftar`);
    if (!agenAktif) return gagal('42501', 'Akses Agen HRD (Claude) sudah dicabut Owner');
    if (String(b.p_alasan || '').trim().length < 5) return gagal('22023', 'Alasan wajib diisi (minimal 5 huruf).');
    const q = overtime.find((r) => r.id === b.p_id);
    if (!q) return gagal('P0002', `Pengajuan lembur ${b.p_id} tidak ditemukan`);
    if (q.status !== 'MENUNGGU') return Response.json({ success: false, status: q.status, msg: `Pengajuan sudah diputuskan sebelumnya: ${q.status}.` });
    if (payrollRuns.some((r) => r.bulan === q.tanggal.slice(0, 7) && r.status === 'PUBLISHED')) {
      return gagal('42501', `Slip gaji bulan ${q.tanggal.slice(0, 7)} sudah terbit. Keputusan lembur ini harus lewat Owner.`);
    }
    q.status = b.p_approve ? 'DISETUJUI' : 'DITOLAK';
    const nama = profiles.find((p) => p.id === q.user_id).nama;
    return Response.json({ success: true, status: q.status, reward: b.p_approve ? q.reward : 0, menit: q.menit_lembur, nama, tanggal: q.tanggal, agen: 'Agen HRD (Claude)' });
  }
  assert.equal(init.method, 'GET');
  assert.equal(init.body, undefined);
  if (sumber === 'rpc/get_jadwal_karyawan') {
    return Response.json(u.searchParams.get('p_user_id') === U(1)
      ? [{ shift_name: 'Shift Siang', jam_masuk: '14:00:00', jam_pulang: '22:00:00' }]
      : [{ shift_name: 'Shift Pagi', jam_masuk: '08:00:00', jam_pulang: '18:00:00' }]);
  }
  const tabel = { overtime_requests: overtime, profiles, attendance_events: events, payroll_runs: payrollRuns, rules }[sumber];
  assert.ok(tabel, `sumber tak dikenal di test: ${sumber}`);
  let rows = filterRows(tabel.slice(), u.searchParams);
  const order = u.searchParams.get('order');
  if (order) { const [f] = order.split('.'); rows.sort((a, b) => String(a[f]).localeCompare(String(b[f]))); }
  const kolom = (u.searchParams.get('select') || '').split(',');
  return Response.json(rows.map((r) => Object.fromEntries(kolom.map((c) => [c, r[c] ?? null]))));
}

function buatHandler(extra = {}) {
  return createAgenHandler({ accessKey: KUNCI, supabaseUrl: SUPABASE_URL, serviceKey: SERVICE_KEY, telegramToken: 'bot-palsu', telegramChatId: '12345', fetchImpl: fetchPalsu, ...extra });
}
let handler = buatHandler();
async function kirim(body, { kunci = KUNCI, method = 'POST', h = handler } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (kunci) headers.Authorization = `Bearer ${kunci}`;
  const res = await h(new Request('http://x/functions/v1/hosela-hub-agen', { method, headers, body: method === 'POST' ? JSON.stringify(body) : undefined }));
  const teks = await res.text();
  return { status: res.status, json: teks ? JSON.parse(teks) : null };
}
async function tool(name, args, opsi) {
  const r = await kirim({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, opsi);
  assert.equal(r.status, 200);
  return r.json.result;
}
const isi = (result) => JSON.parse(result.content[0].text);

// ---------------------------------------------------------------- autentikasi
assert.equal((await kirim({ jsonrpc: '2.0', id: 1, method: 'ping' }, { kunci: '' })).status, 401);
assert.equal((await kirim({ jsonrpc: '2.0', id: 1, method: 'ping' }, { kunci: KUNCI.slice(0, -2) + 'xx' })).status, 401);
assert.equal(panggilan.length, 0, 'tanpa kunci benar tidak menyentuh database');
for (const accessKey of ['', 'pendek']) {
  const r = await kirim({ jsonrpc: '2.0', id: 1, method: 'ping' }, { h: buatHandler({ accessKey }) });
  assert.equal(r.status, 503);
  assert.match(r.json.error.message, /HOSELA_HUB_AGEN_KEY/);
}
assert.equal((await kirim(null, { method: 'GET' })).status, 405);

// ---------------------------------------------------------------- protokol + daftar tool
const ini = await kirim({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'uji', version: '1' } } });
assert.equal(ini.json.result.serverInfo.name, 'hosela-hub-agen');
assert.match(ini.json.result.instructions, /Tidak bisa mengubah nominal gaji, menerbitkan slip, atau menghapus data/);
const tools = (await kirim({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).json.result.tools;
assert.deepEqual(tools.map((t) => t.name), ['lembur_menunggu', 'putuskan_lembur', 'peraturan_kantor']);
assert.equal(tools[2].annotations.readOnlyHint, true);
assert.equal(ini.json.result.serverInfo.version, '0.2.0');

// ---------------------------------------------------------------- peraturan_kantor (baca saja)
{
  const sebelum = panggilan.length;
  const pk = isi(await tool('peraturan_kantor', {}));
  assert.deepEqual(panggilan.slice(sebelum).map((p) => [p.method, p.sumber]), [['GET', 'rules']], 'hanya membaca tabel rules');
  assert.equal(pk.jumlah_pasal, 3, 'baris DOKUMEN PERATURAN bukan pasal');
  assert.equal(pk.jumlah_kategori, 2);
  assert.equal(pk.dokumen_resmi, 'https://drive.google.com/file/d/contoh');
  assert.equal(pk.terakhir_diubah, '2026-11-17 14:25 WIB');
  assert.deepEqual(pk.kategori, [
    { nama: 'Waktu Kerja & Kehadiran', pasal: [{ no: 1, isi: 'Datang paling lambat 08.00.' }, { no: 2, isi: 'Izin sakit wajib foto surat dokter.' }] },
    { nama: 'Sikap & Perilaku', pasal: [{ no: 3, isi: 'Dilarang <berkata kasar>.' }] },
  ], 'urut no_urut, kategori menurut urutan muncul, teks apa adanya');
  const asing = await tool('peraturan_kantor', { ubah: true });
  assert.equal(asing.isError, true);
  assert.match(asing.content[0].text, /Parameter tidak dikenal: ubah/);
}
assert.equal(tools[0].annotations.readOnlyHint, true);
assert.equal(tools[1].annotations.readOnlyHint, false);
assert.equal(tools[1].annotations.destructiveHint, false);
assert.deepEqual(tools[1].inputSchema.required, ['id', 'keputusan', 'alasan']);

// ---------------------------------------------------------------- lembur_menunggu
const daftar = isi(await tool('lembur_menunggu', {}));
assert.equal(daftar.jumlah, 2, 'hanya yang MENUNGGU');
const dimas = daftar.pengajuan.find((p) => p.nama === 'Uji Dimas');
assert.deepEqual(
  { tanggal: dimas.tanggal, menit: dimas.menit_lembur, reward: dimas.reward, tap: dimas.jam_tap_pulang, shift: dimas.shift, pulang: dimas.jadwal_pulang, kunci: dimas.terkunci_slip_terbit },
  { tanggal: '2026-12-23', menit: 60, reward: 20000, tap: '23:26', shift: 'Shift Siang', pulang: '22:00', kunci: false },
);
assert.equal(daftar.pengajuan.find((p) => p.tanggal === '2026-11-28').terkunci_slip_terbit, true, 'slip November sudah terbit');
assert.equal(isi(await tool('lembur_menunggu', { bulan: '2026-12' })).jumlah, 1);
assert.equal((await tool('lembur_menunggu', { bulan: 'Desember' })).isError, true);

// ---------------------------------------------------------------- putuskan_lembur: validasi sebelum menyentuh database
const sebelum = panggilan.filter((p) => p.method === 'POST').length;
for (const [args, pola] of [
  [{ id: 'bukan-id', keputusan: 'SETUJUI', alasan: 'Lembur packing pesanan' }, /id harus/],
  [{ id: Q(1), keputusan: 'MUNGKIN', alasan: 'Lembur packing pesanan' }, /SETUJUI atau TOLAK/],
  [{ id: Q(1), keputusan: 'SETUJUI', alasan: 'ok' }, /alasan wajib 5–500 huruf/],
  [{ id: Q(1), keputusan: 'SETUJUI', alasan: 'Lembur packing', nominal: 99999 }, /Parameter tidak dikenal: nominal/],
]) {
  const r = await tool('putuskan_lembur', args);
  assert.equal(r.isError, true);
  assert.match(r.content[0].text, pola);
}
assert.equal(panggilan.filter((p) => p.method === 'POST').length, sebelum, 'input salah tidak pernah sampai ke database');

// Setujui: tercatat atas nama Agen HRD + Telegram ke Owner.
telegram = [];
const ok = isi(await tool('putuskan_lembur', { id: Q(1), keputusan: 'setujui', alasan: 'Tap pulang 23:26, ada pesanan <banyak> 12.12' }));
assert.equal(ok.keputusan_tercatat, true);
assert.equal(ok.status, 'DISETUJUI');
assert.equal(ok.reward_masuk_gaji, 20000);
assert.equal(ok.atas_nama, 'Agen HRD (Claude)');
assert.equal(ok.notifikasi_owner, 'TERKIRIM');
const post = panggilan.filter((p) => p.method === 'POST').at(-1);
assert.deepEqual(JSON.parse(post.body), { p_agent_kode: 'AGEN_HRD', p_id: Q(1), p_approve: true, p_alasan: 'Tap pulang 23:26, ada pesanan <banyak> 12.12' });
assert.equal(telegram.length, 1);
assert.equal(telegram[0].chat_id, '12345');
assert.equal(telegram[0].parse_mode, 'HTML');
assert.match(telegram[0].text, /<b>Agen HRD \(Claude\)<\/b> MENYETUJUI lembur/);
assert.match(telegram[0].text, /Uji Dimas · 2026-12-23 · 60 menit · Rp 20\.000/);
assert.match(telegram[0].text, /Alasan: Tap pulang 23:26, ada pesanan &lt;banyak&gt; 12\.12/, 'alasan di-escape untuk HTML Telegram');

// Diputuskan dua kali: tidak tercatat ulang, tidak kirim Telegram lagi.
telegram = [];
const ulang = isi(await tool('putuskan_lembur', { id: Q(1), keputusan: 'TOLAK', alasan: 'Coba tolak lagi' }));
assert.equal(ulang.keputusan_tercatat, false);
assert.match(ulang.pesan, /sudah diputuskan sebelumnya: DISETUJUI/);
assert.equal(telegram.length, 0);

// Slip bulan itu sudah terbit: ditolak database, pesan asli ditampilkan.
const kunciSlip = await tool('putuskan_lembur', { id: Q(2), keputusan: 'SETUJUI', alasan: 'Lembur live akhir bulan' });
assert.equal(kunciSlip.isError, true);
assert.match(kunciSlip.content[0].text, /HTTP 400.*Slip gaji bulan 2026-11 sudah terbit/);

// Agen dicabut Owner: semua keputusan ditolak.
resetData();
agenAktif = false;
const dicabut = await tool('putuskan_lembur', { id: Q(1), keputusan: 'SETUJUI', alasan: 'Lembur packing pesanan' });
assert.equal(dicabut.isError, true);
assert.match(dicabut.content[0].text, /sudah dicabut Owner/);
agenAktif = true;

// Telegram gagal: keputusan tetap tercatat, kegagalan ditampilkan apa adanya.
telegramGagal = true;
const tolak = isi(await tool('putuskan_lembur', { id: Q(1), keputusan: 'TOLAK', alasan: 'Bukan lembur, lupa tap pulang' }));
telegramGagal = false;
assert.equal(tolak.status, 'DITOLAK');
assert.equal(tolak.reward_masuk_gaji, 0);
assert.equal(tolak.notifikasi_owner, 'GAGAL: Bad Request: chat not found');
assert.doesNotMatch(telegram.at(-1).text, /Rp/, 'penolakan tidak menyebut reward');

// Telegram belum diatur.
resetData();
const tanpaTelegram = isi(await tool('putuskan_lembur', { id: Q(1), keputusan: 'TOLAK', alasan: 'Bukan lembur, lupa tap pulang' }, { h: buatHandler({ telegramToken: '', telegramChatId: '' }) }));
assert.match(tanpaTelegram.notifikasi_owner, /^TIDAK TERKIRIM: TELEGRAM_BOT_TOKEN\/TELEGRAM_CHAT_ID/);

// ---------------------------------------------------------------- jaminan akses
const tulis = panggilan.filter((p) => p.method !== 'GET');
assert.ok(tulis.every((p) => p.method === 'POST' && p.sumber === 'rpc/agen_putuskan_lembur'), 'tulis hanya lewat rpc/agen_putuskan_lembur');
assert.ok(panggilan.every((p) => p.method === 'GET' || p.method === 'POST'));

// ---------------------------------------------------------------- pemeriksaan statis
const src = fs.readFileSync(new URL('../supabase/functions/hosela-hub-agen/agen.ts', import.meta.url), 'utf8');
const indexSrc = fs.readFileSync(new URL('../supabase/functions/hosela-hub-agen/index.ts', import.meta.url), 'utf8');
const config = fs.readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8');
const sql = fs.readFileSync(new URL('../supabase/migrations/20261225000078_agen_hrd.sql', import.meta.url), 'utf8');
const mcpBacaSaja = fs.readFileSync(new URL('../supabase/functions/hosela-hub-mcp/mcp.ts', import.meta.url), 'utf8');
assert.match(src, /const SUMBER_TULIS = new Set\(\['rpc\/agen_putuskan_lembur'\]\)/, 'tepat satu jalur tulis');
assert.doesNotMatch(src, /'(PATCH|PUT|DELETE)'/);
assert.doesNotMatch(src, /^\s*import /m, 'agen.ts tanpa dependency');
assert.doesNotMatch(src + indexSrc, /eyJ[A-Za-z0-9_-]{20,}|sb_secret_|sbp_[A-Za-z0-9]{10,}/, 'tidak ada kunci asli di kode');
assert.match(indexSrc, /Deno\.env\.get\('HOSELA_HUB_AGEN_KEY'\)/);
assert.doesNotMatch(indexSrc, /HOSELA_HUB_MCP_KEY'\)/, 'kunci agen terpisah dari kunci baca-saja');
assert.match(config, /\[functions\.hosela-hub-agen\][^[]*verify_jwt = false/);
assert.doesNotMatch(mcpBacaSaja, /method: 'POST'/, 'connector hosela-hub-mcp tetap baca saja');
// Migrasi: hanya service_role, agen bisa dicabut, alasan wajib, slip terbit dikunci, jejak lengkap.
assert.match(sql, /revoke all on function public\.agen_putuskan_lembur\(text, uuid, boolean, text\) from public, anon, authenticated;/);
assert.match(sql, /grant execute on function public\.agen_putuskan_lembur\(text, uuid, boolean, text\) to service_role;/);
assert.doesNotMatch(sql, /agen_putuskan_lembur\([^)]*\) to [^;]*authenticated/);
assert.match(sql, /if not a\.aktif then/);
assert.match(sql, /char_length\(v_alasan\) < 5/);
assert.match(sql, /r\.status = 'PUBLISHED'/);
assert.match(sql, /reviewed_by_agent = a\.id, review_note = v_alasan/);
assert.match(sql, /'AGEN_PUTUSKAN_LEMBUR'/);
assert.match(sql, /revoke all on public\.agent_accounts from public, anon, authenticated;/);
assert.doesNotMatch(sql, /gaji_bulanan|payroll_details|publish_payroll|update public\.payroll/i, 'agen tidak menyentuh gaji/slip');
// Efek persetujuan sama dengan decide_overtime_request milik Owner (migrasi 069).
const owner = fs.readFileSync(new URL('../supabase/migrations/20261124000069_persetujuan_lembur.sql', import.meta.url), 'utf8');
for (const baris of [
  "perform set_config('app.lembur_disetujui', '1', true);",
  "insert into public.attendance_details(user_id, minggu, tanggal, waktu, tipe, keterangan, nilai, is_generated)",
  "v_minggu := to_char(q.tanggal, 'IYYY-\"W\"IW');",
  "perform set_config('app.lembur_disetujui', '0', true);",
]) {
  assert.ok(owner.includes(baris) && sql.includes(baris), `efek berbeda dengan keputusan Owner: ${baris}`);
}

console.log('MCP Agen HRD (tindakan terbatas): autentikasi, 3 tool (termasuk peraturan_kantor), validasi, Telegram, jaminan satu jalur tulis, migrasi: ok');
