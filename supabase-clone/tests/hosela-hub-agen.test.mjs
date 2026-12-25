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
const JAYA = '7d1e3f88-1b10-4486-9361-e38211376330';
const profiles = [
  { id: U(1), nama: 'Uji Dimas', bagian: 'Packing', jabatan: 'Staff', status: 'AKTIF', gaji_bulanan: 2500000, created_at: '2026-06-01T01:00:00Z' },
  { id: U(2), nama: 'Uji <Rina>', bagian: 'Live', jabatan: 'Host', status: 'AKTIF', gaji_bulanan: 2600000, created_at: '2026-06-02T01:00:00Z' },
  { id: U(3), nama: 'Uji Owner', bagian: 'Owner', jabatan: 'Owner', status: 'AKTIF', gaji_bulanan: 0, created_at: '2026-12-20T01:00:00Z' },
  { id: U(4), nama: 'Uji Desi', bagian: 'Finance', jabatan: 'Finance', status: 'AKTIF', gaji_bulanan: 0, created_at: '2026-12-20T01:00:00Z' },
  { id: JAYA, nama: 'Jaya', bagian: 'Digital Marketing', jabatan: 'Social Media Specialist', status: 'AKTIF', gaji_bulanan: 0, created_at: '2026-12-21T01:00:00Z' },
  { id: U(6), nama: 'Uji Baru', bagian: 'Gudang', jabatan: 'Admin Packing 2', status: 'AKTIF', gaji_bulanan: 0, created_at: '2026-12-20T03:00:00Z' },
  { id: U(7), nama: 'Uji Keluar', bagian: 'Packing', jabatan: 'Staff', status: 'NONAKTIF', gaji_bulanan: 2000000, created_at: '2026-12-22T01:00:00Z' },
];
let kontrak = [];
function resetKontrak() {
  kontrak = [
    { id: Q(51), user_id: U(1), status: 'TRAINING', tanggal_mulai: '2026-09-01', tanggal_selesai: '2026-12-01', link_dokumen: null, catatan: null, sumber: 'MANUAL', created_at: '2026-09-01T01:00:00Z', updated_at: '2026-09-01T01:00:00Z' },
    { id: Q(52), user_id: U(1), status: 'KONTRAK', tanggal_mulai: '2026-12-02', tanggal_selesai: '2027-01-05', link_dokumen: 'https://drive.google.com/file/d/kontrak-dimas', catatan: 'Kontrak 1', sumber: 'MANUAL', created_at: '2026-12-02T01:00:00Z', updated_at: '2026-12-02T01:00:00Z' },
    { id: Q(53), user_id: U(2), status: 'KONTRAK', tanggal_mulai: '2026-01-01', tanggal_selesai: '2026-12-20', link_dokumen: null, catatan: null, sumber: 'MANUAL', created_at: '2026-01-01T01:00:00Z', updated_at: '2026-01-01T01:00:00Z' },
    { id: Q(54), user_id: JAYA, status: 'TRAINING', tanggal_mulai: '2026-12-21', tanggal_selesai: '2027-03-21', link_dokumen: null, catatan: null, sumber: 'OTOMATIS', created_at: '2026-12-21T01:00:00Z', updated_at: '2026-12-21T01:00:00Z' },
  ];
}
resetKontrak();
const shiftAssign = [
  { user_id: U(1), shift_name: 'Shift Siang', berlaku_mulai: '2026-11-01', berlaku_sampai: null },
  { user_id: U(6), shift_name: 'Shift Pagi', berlaku_mulai: '2026-11-01', berlaku_sampai: '2026-12-01' },
];
const jobdeskRows = [
  { bagian: 'Packing', jabatan: 'Admin Packing 2', link: 'https://drive.google.com/file/d/jd-admin-2/view' },
  { bagian: 'Live', jabatan: 'Host', link: '' },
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
// Teguran manual (migrasi 080) dan SP otomatis (warning_history). "Hari ini" uji teguran = 2026-12-25 WIB.
let teguranRows = [];
function resetTeguran() {
  teguranRows = [
    { id: Q(71), user_id: U(1), tingkat: 'LISAN', tanggal: '2026-09-01', berlaku_sampai: '2027-02-28', alasan: 'Checklist kosong', pasal_teks: null, link_dokumen: null, sumber: 'MANUAL', dibatalkan_at: null, alasan_batal: null, created_at: '2026-09-01T01:00:00Z' },
    { id: Q(72), user_id: U(1), tingkat: 'SP2', tanggal: '2026-12-20', berlaku_sampai: '2027-06-19', alasan: 'Salah input', pasal_teks: null, link_dokumen: null, sumber: 'MANUAL', dibatalkan_at: '2026-12-21T01:00:00Z', alasan_batal: 'Salah pilih orang', created_at: '2026-12-20T01:00:00Z' },
    { id: Q(73), user_id: U(2), tingkat: 'SP1', tanggal: '2026-05-01', berlaku_sampai: '2026-10-31', alasan: 'Sudah lewat', pasal_teks: null, link_dokumen: null, sumber: 'MANUAL', dibatalkan_at: null, alasan_batal: null, created_at: '2026-05-01T01:00:00Z' },
    { id: Q(74), user_id: JAYA, tingkat: 'SP3', tanggal: '2026-12-01', berlaku_sampai: '2027-05-31', alasan: 'Akun tes', pasal_teks: null, link_dokumen: null, sumber: 'MANUAL', dibatalkan_at: null, alasan_batal: null, created_at: '2026-12-01T01:00:00Z' },
  ];
}
resetTeguran();
const warningHistory = [
  { user_id: U(1), bulan: '2026-11', tipe_sp: 'SP1', alasan: 'Telat 4x' },
  { user_id: U(1), bulan: '2026-03', tipe_sp: 'SP2', alasan: 'Lama, di luar 6 bulan' },
];
const URUT_T = { LISAN: 0, SP1: 1, SP2: 2, SP3: 3 };
function saranPalsu(userId) {
  const aktif = teguranRows.filter((w) => w.user_id === userId && !w.dibatalkan_at && w.berlaku_sampai >= '2026-12-25');
  const max = aktif.reduce((m, w) => Math.max(m, URUT_T[w.tingkat]), -1);
  return ['LISAN', 'SP1', 'SP2', 'SP3'][Math.min(max + 1, 3)];
}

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
    else if (v.startsWith('gte.')) rows = rows.filter((r) => String(r[k]) >= v.slice(4));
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
  if (init.method === 'POST' && sumber === 'rpc/agen_beri_teguran') {
    const b = JSON.parse(init.body);
    const gagal = (code, message) => Response.json({ code, message, details: null, hint: null }, { status: 400 });
    if (b.p_agent_kode !== 'AGEN_HRD') return gagal('42501', `Agen "${b.p_agent_kode}" tidak terdaftar`);
    if (!agenAktif) return gagal('42501', 'Akses Agen HRD (Claude) sudah dicabut Owner');
    const orang = profiles.find((x) => x.id === b.p_user_id && x.status === 'AKTIF' && !['Owner', 'Finance'].includes(x.bagian));
    if (!orang) return Response.json({ success: false, msg: 'Karyawan tidak ditemukan atau tidak aktif' });
    const saran = saranPalsu(b.p_user_id);
    if (URUT_T[b.p_tingkat] > URUT_T[saran]) {
      return Response.json({ success: false, msg: `Agen hanya boleh memberi sampai tingkat yang disarankan sistem (${saran}). Tingkat lebih tinggi diputuskan Owner/Finance di aplikasi.` });
    }
    const r = rules.find((x) => x.id === b.p_rule_id);
    const pasal = r ? `Pasal ${r.no_urut} (${r.kategori}): ${r.isi}` : null;
    const id = Q(80 + teguranRows.length);
    teguranRows.push({ id, user_id: b.p_user_id, tingkat: b.p_tingkat, tanggal: b.p_tanggal, berlaku_sampai: '2027-06-24', alasan: b.p_alasan, pasal_teks: pasal, link_dokumen: b.p_link, sumber: 'AGEN', dibatalkan_at: null, alasan_batal: null, created_at: '2026-12-25T05:00:00Z' });
    return Response.json({ success: true, id, nama: orang.nama, agen: 'Agen HRD (Claude)', tingkat: b.p_tingkat, tanggal: b.p_tanggal, berlakuSampai: '2027-06-24', pasal });
  }
  if (init.method === 'POST' && sumber === 'rpc/agen_simpan_kontrak') {
    const b = JSON.parse(init.body);
    const gagal = (code, message) => Response.json({ code, message, details: null, hint: null }, { status: 400 });
    if (b.p_agent_kode !== 'AGEN_HRD') return gagal('42501', `Agen "${b.p_agent_kode}" tidak terdaftar`);
    if (!agenAktif) return gagal('42501', 'Akses Agen HRD (Claude) sudah dicabut Owner');
    if (String(b.p_alasan || '').trim().length < 5) return gagal('22023', 'Alasan wajib diisi (minimal 5 huruf).');
    const orang = profiles.find((x) => x.id === b.p_user_id);
    if (!orang) return Response.json({ success: false, msg: 'Karyawan tidak ditemukan' });
    if (b.p_id) {
      const row = kontrak.find((k) => k.id === b.p_id && k.user_id === b.p_user_id);
      if (!row) return Response.json({ success: false, msg: 'Periode kontrak tidak ditemukan' });
      Object.assign(row, { status: b.p_status, tanggal_mulai: b.p_mulai, tanggal_selesai: b.p_selesai, link_dokumen: b.p_link, catatan: b.p_catatan });
      return Response.json({ success: true, id: row.id, nama: orang.nama, agen: 'Agen HRD (Claude)', baru: false });
    }
    const id = Q(60 + kontrak.length);
    kontrak.push({ id, user_id: b.p_user_id, status: b.p_status, tanggal_mulai: b.p_mulai, tanggal_selesai: b.p_selesai, link_dokumen: b.p_link, catatan: b.p_catatan, sumber: 'AGEN', created_at: '2026-12-25T05:00:00Z', updated_at: '2026-12-25T05:00:00Z' });
    return Response.json({ success: true, id, nama: orang.nama, agen: 'Agen HRD (Claude)', baru: true });
  }
  if (init.method === 'POST') {
    assert.equal(sumber, 'rpc/agen_putuskan_lembur', 'jalur tulis yang boleh');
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
  const tabel = { overtime_requests: overtime, profiles, attendance_events: events, payroll_runs: payrollRuns, rules, employee_contracts: kontrak, employee_shift_assignments: shiftAssign, jobdesks: jobdeskRows, employee_warnings: teguranRows, warning_history: warningHistory }[sumber];
  assert.ok(tabel, `sumber tak dikenal di test: ${sumber}`);
  if (sumber === 'profiles' && (u.searchParams.get('select') || '').includes('gaji_bulanan')) {
    assert.ok(u.searchParams.get('created_at'), 'gaji_bulanan hanya dibaca untuk cek akun baru');
  }
  let rows = filterRows(tabel.slice(), u.searchParams);
  const order = u.searchParams.get('order');
  if (order) {
    const urutan = order.split(',').map((o) => o.split('.'));
    rows.sort((a, b) => { for (const [f, arah] of urutan) { const c = String(a[f]).localeCompare(String(b[f])); if (c) return arah === 'desc' ? -c : c; } return 0; });
  }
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
assert.deepEqual(tools.map((t) => t.name), ['lembur_menunggu', 'putuskan_lembur', 'peraturan_kantor', 'daftar_kontrak', 'kelengkapan_akun_baru', 'simpan_kontrak', 'daftar_teguran', 'beri_teguran']);
assert.deepEqual(tools.map((t) => t.annotations.readOnlyHint), [true, false, true, true, true, false, true, false]);
assert.ok(tools.every((t) => t.annotations.destructiveHint === false));
assert.equal(ini.json.result.serverInfo.version, '0.4.0');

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

// ---------------------------------------------------------------- kontrak & akun baru
{
  const hk = buatHandler({ now: () => new Date('2026-12-25T05:00:00Z') }); // 25 Des 12.00 WIB
  const dk = isi(await tool('daftar_kontrak', {}, { h: hk }));
  assert.equal(dk.hari_ini, '2026-12-25');
  assert.deepEqual(dk.karyawan.map((k) => [k.nama, k.keadaan, k.sisa_hari]), [
    ['Uji <Rina>', 'SUDAH HABIS', -5],
    ['Uji Dimas', 'AKAN HABIS', 11],
    ['Uji Baru', 'BELUM ADA DATA', null],
  ], 'urut paling dekat habis; Owner, Finance, Jaya, dan akun nonaktif tidak ikut');
  const kd = dk.karyawan.find((k) => k.nama === 'Uji Dimas');
  assert.deepEqual({ id: kd.kontrak_id, status: kd.status, link: kd.link, periode: kd.jumlah_periode }, { id: Q(52), status: 'KONTRAK', link: 'https://drive.google.com/file/d/kontrak-dimas', periode: 2 }, 'periode terbaru = kontrak berjalan');
  assert.deepEqual([dk.sudah_habis, dk.akan_habis, dk.belum_ada_data], [['Uji <Rina>'], ['Uji Dimas'], ['Uji Baru']]);
  assert.deepEqual(isi(await tool('daftar_kontrak', { habis_dalam_hari: 7 }, { h: hk })).akan_habis, [], 'batas 7 hari: 11 hari lagi belum termasuk');
  assert.equal((await tool('daftar_kontrak', { habis_dalam_hari: 0 }, { h: hk })).isError, true);

  const ab = isi(await tool('kelengkapan_akun_baru', {}, { h: hk }));
  assert.equal(ab.jumlah, 1, 'hanya akun aktif 30 hari terakhir; Owner/Finance/Jaya/nonaktif tidak ikut');
  const a0 = ab.akun[0];
  assert.deepEqual({ bagian: a0.bagian, jabatan: a0.jabatan, bd: a0.bagian_diisi, jd: a0.jabatan_diisi }, { bagian: 'Gudang', jabatan: 'Admin Packing 2', bd: true, jd: true },
    'teks bagian/jabatan tidak tertimpa tanda sudah-diisi');
  assert.deepEqual({ jadwal: a0.jadwal_shift, jd: a0.job_desk, gaji: a0.gaji_diisi, k: a0.kontrak_training, kurang: a0.kurang, dibuat: a0.akun_dibuat },
    { jadwal: false, jd: true, gaji: false, k: false, kurang: ['jadwal shift', 'gaji (diisi Owner)', 'data kontrak/training'], dibuat: '2026-12-20' },
    'shift yang sudah berakhir tidak dihitung; job desk Packing berlaku untuk bagian Gudang');
  assert.doesNotMatch(JSON.stringify(ab), /gaji_bulanan|2500000|2600000|2000000/, 'nominal gaji tidak pernah dikirim ke agen');

  // simpan_kontrak: validasi sebelum menyentuh database
  const nPost = panggilan.filter((p) => p.method === 'POST').length;
  for (const [args, pola] of [
    [{ user_id: 'x', status: 'KONTRAK', tanggal_mulai: '2027-01-06', tanggal_selesai: '2027-07-05', alasan: 'Perpanjang kontrak Dimas' }, /user_id harus/],
    [{ user_id: U(1), status: 'TETAP', tanggal_mulai: '2027-01-06', tanggal_selesai: '2027-07-05', alasan: 'Perpanjang kontrak Dimas' }, /TRAINING atau KONTRAK/],
    [{ user_id: U(1), status: 'KONTRAK', tanggal_mulai: '2027-02-30', tanggal_selesai: '2027-07-05', alasan: 'Perpanjang kontrak Dimas' }, /YYYY-MM-DD yang valid/],
    [{ user_id: U(1), status: 'KONTRAK', tanggal_mulai: '2027-07-06', tanggal_selesai: '2027-01-05', alasan: 'Perpanjang kontrak Dimas' }, /tidak boleh sebelum/],
    [{ user_id: U(1), status: 'KONTRAK', tanggal_mulai: '2027-01-06', tanggal_selesai: '2027-07-05', link: 'drive.google.com/x', alasan: 'Perpanjang kontrak Dimas' }, /https:\/\//],
    [{ user_id: U(1), status: 'KONTRAK', tanggal_mulai: '2027-01-06', tanggal_selesai: '2027-07-05', alasan: 'ok' }, /alasan wajib/],
    [{ user_id: U(1), status: 'KONTRAK', tanggal_mulai: '2027-01-06', tanggal_selesai: '2027-07-05', alasan: 'Perpanjang', gaji: 5000000 }, /Parameter tidak dikenal: gaji/],
  ]) {
    const r = await tool('simpan_kontrak', args, { h: hk });
    assert.equal(r.isError, true, JSON.stringify(args));
    assert.match(r.content[0].text, pola);
  }
  assert.equal(panggilan.filter((p) => p.method === 'POST').length, nPost, 'input salah tidak pernah sampai ke database');

  telegram = [];
  const baru = isi(await tool('simpan_kontrak', { user_id: U(1), status: 'kontrak', tanggal_mulai: '2027-01-06', tanggal_selesai: '2027-07-05', link: 'https://drive.google.com/file/d/kontrak-dimas-2', alasan: 'Perpanjang kontrak <6 bulan>' }, { h: hk }));
  assert.deepEqual({ t: baru.tersimpan, baru: baru.baru, nama: baru.nama, status: baru.status, tautan: baru.ada_tautan, oleh: baru.atas_nama, notif: baru.notifikasi_owner },
    { t: true, baru: true, nama: 'Uji Dimas', status: 'KONTRAK', tautan: true, oleh: 'Agen HRD (Claude)', notif: 'TERKIRIM' });
  const kirimKontrak = panggilan.filter((p) => p.method === 'POST').at(-1);
  assert.equal(kirimKontrak.sumber, 'rpc/agen_simpan_kontrak');
  assert.deepEqual(JSON.parse(kirimKontrak.body), { p_agent_kode: 'AGEN_HRD', p_id: null, p_user_id: U(1), p_status: 'KONTRAK', p_mulai: '2027-01-06', p_selesai: '2027-07-05', p_link: 'https://drive.google.com/file/d/kontrak-dimas-2', p_catatan: null, p_alasan: 'Perpanjang kontrak <6 bulan>' });
  assert.equal(kontrak.filter((k) => k.user_id === U(1)).length, 3, 'periode baru ditambah, periode lama tetap');
  assert.equal(telegram.length, 1);
  assert.equal(telegram[0].text, '<b>Agen HRD (Claude)</b> MENAMBAH periode kontrak\nUji Dimas · KONTRAK 2027-01-06 s/d 2027-07-05 · ada tautan dokumen\nAlasan: Perpanjang kontrak &lt;6 bulan&gt;');
  assert.doesNotMatch(telegram[0].text, /drive\.google\.com/, 'tautan dokumen tidak dikirim ke Telegram');

  const ubah = isi(await tool('simpan_kontrak', { id: Q(53), user_id: U(2), status: 'KONTRAK', tanggal_mulai: '2026-01-01', tanggal_selesai: '2026-12-31', alasan: 'Koreksi tanggal selesai sesuai dokumen' }, { h: hk }));
  assert.equal(ubah.baru, false);
  assert.equal(kontrak.find((k) => k.id === Q(53)).tanggal_selesai, '2026-12-31');
  assert.ok(telegram.at(-1).text.includes('MENGUBAH kontrak\nUji &lt;Rina&gt; · KONTRAK 2026-01-01 s/d 2026-12-31\n'), telegram.at(-1).text);

  const salahId = isi(await tool('simpan_kontrak', { id: Q(52), user_id: U(2), status: 'KONTRAK', tanggal_mulai: '2026-01-01', tanggal_selesai: '2026-12-31', alasan: 'Periode milik orang lain' }, { h: hk }));
  assert.deepEqual(salahId, { tersimpan: false, pesan: 'Periode kontrak tidak ditemukan' });
  agenAktif = false;
  const dicabutK = await tool('simpan_kontrak', { user_id: U(1), status: 'KONTRAK', tanggal_mulai: '2027-01-06', tanggal_selesai: '2027-07-05', alasan: 'Perpanjang kontrak Dimas' }, { h: hk });
  agenAktif = true;
  assert.equal(dicabutK.isError, true);
  assert.match(dicabutK.content[0].text, /sudah dicabut Owner/);
  resetKontrak();
}

// ---------------------------------------------------------------- teguran & SP
{
  const ht = buatHandler({ now: () => new Date('2026-12-25T05:00:00Z') }); // 25 Des 12.00 WIB
  const dt = isi(await tool('daftar_teguran', {}, { h: ht }));
  assert.equal(dt.hari_ini, '2026-12-25');
  assert.deepEqual(dt.karyawan.map((k) => [k.nama, k.teguran_aktif_tertinggi, k.saran_berikutnya, k.jumlah_aktif]), [['Uji Dimas', 'LISAN', 'SP1', 1]],
    'hanya yang punya teguran aktif; SP2 dibatalkan & SP1 kedaluwarsa tidak dihitung; Jaya (akun tes) tidak ikut');
  const dimas = dt.karyawan[0];
  assert.deepEqual(dimas.riwayat.map((w) => [w.tingkat, w.status]), [['SP2', 'DIBATALKAN'], ['LISAN', 'AKTIF']]);
  assert.deepEqual(dimas.sp_otomatis_6_bulan, [{ bulan: '2026-11', tingkat: 'SP1', alasan: 'Telat 4x' }], 'SP otomatis hanya 6 bulan terakhir, sebagai keterangan');
  const semuaT = isi(await tool('daftar_teguran', { hanya_aktif: false }, { h: ht }));
  assert.deepEqual(semuaT.karyawan.map((k) => [k.nama, k.saran_berikutnya]), [['Uji Dimas', 'SP1'], ['Uji <Rina>', 'LISAN'], ['Uji Baru', 'LISAN']]);
  const satu = isi(await tool('daftar_teguran', { user_id: U(2) }, { h: ht }));
  assert.deepEqual([satu.jumlah, satu.karyawan[0].riwayat[0].status], [1, 'SELESAI']);
  assert.equal(isi(await tool('daftar_teguran', { user_id: U(3) }, { h: ht })).ditemukan, false, 'Owner tidak bisa ditegur lewat agen');

  // beri_teguran: validasi sebelum menyentuh database
  const nPostT = panggilan.filter((p) => p.method === 'POST').length;
  for (const [args, pola] of [
    [{ user_id: 'x', tingkat: 'SP1', alasan: 'Tidak cek ulang resi' }, /user_id harus/],
    [{ user_id: U(1), tingkat: 'SP4', alasan: 'Tidak cek ulang resi' }, /LISAN, SP1, SP2, atau SP3/],
    [{ user_id: U(1), tingkat: 'SP1', tanggal: '2026-12-26', alasan: 'Tidak cek ulang resi' }, /masa depan/],
    [{ user_id: U(1), tingkat: 'SP1', alasan: 'ok' }, /alasan wajib/],
    [{ user_id: U(1), tingkat: 'SP1', alasan: 'Tidak cek ulang resi', link: 'drive.google.com/x' }, /https:\/\//],
    [{ user_id: U(1), tingkat: 'SP1', alasan: 'Tidak cek ulang resi', pasal_no: 99 }, /Pasal 99 tidak ada/],
    [{ user_id: U(1), tingkat: 'SP1', alasan: 'Tidak cek ulang resi', gaji: 0 }, /Parameter tidak dikenal: gaji/],
  ]) {
    const r = await tool('beri_teguran', args, { h: ht });
    assert.equal(r.isError, true, JSON.stringify(args));
    assert.match(r.content[0].text, pola);
  }
  assert.equal(panggilan.filter((p) => p.method === 'POST').length, nPostT, 'input salah tidak pernah sampai ke database');

  // Melompati jenjang ditolak database (saran Dimas = SP1)
  const lompat = isi(await tool('beri_teguran', { user_id: U(1), tingkat: 'SP3', alasan: 'Langsung SP3 saja' }, { h: ht }));
  assert.equal(lompat.tersimpan, false);
  assert.match(lompat.pesan, /sampai tingkat yang disarankan sistem \(SP1\)/);

  telegram = [];
  const beri = isi(await tool('beri_teguran', { user_id: U(1), tingkat: 'sp1', alasan: 'Tidak cek ulang <resi>', pasal_no: 3, link: 'https://drive.google.com/file/d/sp1-dimas' }, { h: ht }));
  assert.deepEqual({ t: beri.tersimpan, nama: beri.nama, tingkat: beri.tingkat, tanggal: beri.tanggal, s: beri.berlaku_sampai, oleh: beri.atas_nama, notif: beri.notifikasi_owner },
    { t: true, nama: 'Uji Dimas', tingkat: 'SP1', tanggal: '2026-12-25', s: '2027-06-24', oleh: 'Agen HRD (Claude)', notif: 'TERKIRIM' });
  const kirimT = panggilan.filter((p) => p.method === 'POST').at(-1);
  assert.deepEqual(JSON.parse(kirimT.body), { p_agent_kode: 'AGEN_HRD', p_user_id: U(1), p_tingkat: 'SP1', p_tanggal: '2026-12-25', p_alasan: 'Tidak cek ulang <resi>', p_rule_id: U(91), p_link: 'https://drive.google.com/file/d/sp1-dimas' });
  assert.equal(telegram.length, 1);
  assert.equal(telegram[0].text, '<b>Agen HRD (Claude)</b> MEMBERI SP1\nUji Dimas · 2026-12-25 · berlaku s/d 2027-06-24 · ada tautan surat\nAlasan: Tidak cek ulang &lt;resi&gt;\nPasal: Pasal 3 (Sikap &amp; Perilaku): Dilarang &lt;berkata kasar&gt;.');
  assert.doesNotMatch(telegram[0].text, /drive\.google\.com/, 'tautan surat tidak dikirim ke Telegram');
  assert.equal(isi(await tool('daftar_teguran', { user_id: U(1) }, { h: ht })).karyawan[0].saran_berikutnya, 'SP2', 'saran naik setelah SP1');

  agenAktif = false;
  const dicabutT = await tool('beri_teguran', { user_id: U(2), tingkat: 'LISAN', alasan: 'Terlambat mulai live' }, { h: ht });
  agenAktif = true;
  assert.equal(dicabutT.isError, true);
  assert.match(dicabutT.content[0].text, /sudah dicabut Owner/);
  resetTeguran();
}

// ---------------------------------------------------------------- jaminan akses
const tulis = panggilan.filter((p) => p.method !== 'GET');
assert.ok(tulis.every((p) => p.method === 'POST' && ['rpc/agen_putuskan_lembur', 'rpc/agen_simpan_kontrak', 'rpc/agen_beri_teguran'].includes(p.sumber)), 'tulis hanya lewat fungsi khusus agen');
assert.ok(panggilan.every((p) => p.method === 'GET' || p.method === 'POST'));

// ---------------------------------------------------------------- pemeriksaan statis
const src = fs.readFileSync(new URL('../supabase/functions/hosela-hub-agen/agen.ts', import.meta.url), 'utf8');
const indexSrc = fs.readFileSync(new URL('../supabase/functions/hosela-hub-agen/index.ts', import.meta.url), 'utf8');
const config = fs.readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8');
const sql = fs.readFileSync(new URL('../supabase/migrations/20261225000078_agen_hrd.sql', import.meta.url), 'utf8');
const mcpBacaSaja = fs.readFileSync(new URL('../supabase/functions/hosela-hub-mcp/mcp.ts', import.meta.url), 'utf8');
assert.match(src, /const SUMBER_TULIS = new Set\(\['rpc\/agen_putuskan_lembur', 'rpc\/agen_simpan_kontrak', 'rpc\/agen_beri_teguran'\]\)/, 'tulis hanya lewat fungsi khusus agen');
// Migrasi 080: agen tidak boleh melompati jenjang (dijaga di database, bukan hanya di connector).
const sqlT = fs.readFileSync(new URL('../supabase/migrations/20261226000080_teguran_sp.sql', import.meta.url), 'utf8');
assert.match(sqlT, /if public\.teguran_urutan\(p_tingkat\) > public\.teguran_urutan\(v_saran\) then/);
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
// Migrasi 079 (kontrak): hanya Owner/Finance, tanpa hapus, agen lewat service_role, akun baru tidak terblokir.
const sqlK = fs.readFileSync(new URL('../supabase/migrations/20261226000079_kontrak_karyawan.sql', import.meta.url), 'utf8');
assert.match(sqlK, /alter table public\.employee_contracts enable row level security;/);
assert.match(sqlK, /for select to authenticated using \(public\.is_payroll_admin\(\)\);/);
assert.match(sqlK, /revoke insert, update, delete, truncate on public\.employee_contracts from authenticated;/);
assert.doesNotMatch(sqlK, /delete from public\.employee_contracts|for delete|for all/i, 'kontrak tidak bisa dihapus');
assert.match(sqlK, /if not public\.is_payroll_admin\(\) then\s+raise exception 'Akses ditolak: data kontrak hanya untuk Owner dan Finance'/);
assert.match(sqlK, /if not public\.is_payroll_admin\(\) then\s+raise exception 'Akses ditolak: hanya Owner dan Finance yang boleh mengubah kontrak'/);
assert.match(sqlK, /grant execute on function public\.agen_simpan_kontrak\(text, uuid, uuid, text, date, date, text, text, text\) to service_role;/);
assert.doesNotMatch(sqlK, /agen_simpan_kontrak\([^)]*\) to [^;]*authenticated/);
assert.match(sqlK, /if not \('UBAH_KONTRAK' = any\(v_agen\.hak\)\)/);
assert.match(sqlK, /'AGEN_SIMPAN_KONTRAK'/);
assert.match(sqlK, /after insert on public\.profiles/);
assert.match(sqlK, /exception when others then\s+raise warning 'kontrak_training_akun_baru gagal/, 'gagal isi training tidak menggagalkan pendaftaran');
assert.match(sqlK, /\(v_mulai \+ interval '3 months'\)::date/);
assert.match(sqlK, /p\.id <> '7d1e3f88-1b10-4486-9361-e38211376330'/, 'Jaya (akun tes) tidak ikut daftar kontrak');
assert.doesNotMatch(sqlK, /gaji_bulanan|payroll_runs|payroll_details|publish_payroll/i, 'migrasi kontrak tidak menyentuh gaji');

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

console.log('MCP Agen HRD (tindakan terbatas): autentikasi, 8 tool (peraturan, lembur, kontrak, akun baru, teguran), validasi, Telegram, jaminan satu jalur tulis, migrasi: ok');
