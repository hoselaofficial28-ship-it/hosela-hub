// Test MCP server baca saja (supabase/functions/hosela-hub-mcp).
// - Memakai database PALSU (data uji anonim), tidak menyentuh Supabase produksi.
// - Menjalankan server HTTP sungguhan di 127.0.0.1 lalu meniru alur klien Claude:
//   initialize -> notifications/initialized -> tools/list -> tools/call.
// Jalankan: node tests/hosela-hub-mcp.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import crypto from 'node:crypto';
import { createMcpHandler } from '../supabase/functions/hosela-hub-mcp/mcp.ts';

const KUNCI = crypto.randomBytes(32).toString('base64url'); // kunci acak per run, tidak disimpan
const SERVICE_KEY = 'kunci-server-palsu-untuk-test';
const SUPABASE_URL = 'https://contoh-uji.supabase.co';
const TGL = '2026-12-24'; // Kamis
const MINGGU = '2026-12-27';

// ---------------------------------------------------------------- data uji
const U = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const profiles = [
  { id: U(1), nama: 'Uji A Lengkap', bagian: 'Gudang', jabatan: 'Staff', status: 'AKTIF', tgl_masuk: '2026-01-05', nonaktif_at: null, email: 'a@contoh.test', gaji_bulanan: 3000000 },
  { id: U(2), nama: 'Uji B Telat', bagian: 'Gudang', jabatan: 'Staff', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  { id: U(3), nama: 'Uji C Sakit', bagian: 'Admin', jabatan: 'Admin', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  { id: U(4), nama: 'Uji D Absen', bagian: 'Gudang', jabatan: 'Staff', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  { id: U(5), nama: 'Uji E Anomali', bagian: 'Gudang', jabatan: 'Staff', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  { id: U(6), nama: 'Uji F Ditolak', bagian: 'Gudang', jabatan: 'Staff', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  { id: U(7), nama: 'Uji G Shift Siang', bagian: 'Live', jabatan: 'Host', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  { id: U(8), nama: 'Uji H Izin Telat', bagian: 'Gudang', jabatan: 'Staff', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  { id: U(9), nama: 'Uji I Belum Mulai', bagian: 'Gudang', jabatan: 'Staff', status: 'AKTIF', tgl_masuk: '2026-12-26', nonaktif_at: null },
  { id: U(10), nama: 'Uji J Kosong', bagian: 'Gudang', jabatan: 'Staff', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  { id: U(11), nama: 'Uji K Lembur', bagian: 'Gudang', jabatan: 'Staff', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  { id: U(12), nama: 'Uji Owner', bagian: 'Owner', jabatan: 'Owner', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  { id: U(13), nama: 'Uji Finance', bagian: 'Finance', jabatan: 'Finance', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  { id: U(14), nama: 'Uji Nonaktif', bagian: 'Gudang', jabatan: 'Staff', status: 'NONAKTIF', tgl_masuk: null, nonaktif_at: '2026-11-30T20:00:00+00:00' },
  // Akun dibuat 25 Des 00.30 WIB (24 Des UTC): tanggal 24 belum boleh dianggap absen.
  { id: U(15), nama: 'Uji L Akun Baru', bagian: 'Gudang', jabatan: 'Staff', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null, created_at: '2026-12-24T17:30:00+00:00' },
  { id: U(16), nama: 'Uji M Siang Kosong', bagian: 'Live', jabatan: 'Host', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
  // ID sama dengan AKUN_TES (akun tes pemilik): tidak pernah Absen otomatis.
  { id: '7d1e3f88-1b10-4486-9361-e38211376330', nama: 'Uji N Akun Tes', bagian: 'Digital Marketing', jabatan: 'Staff', status: 'AKTIF', tgl_masuk: null, nonaktif_at: null },
];
let urut = 0;
const ev = (user, tanggal, jam, tipe, status = 'DITERIMA') => ({ id: `ev${++urut}`, user_id: U(user), tanggal, jam, tipe, status, source: 'CAMERA', catatan: null, created_at: `2026-12-24T00:00:${String(urut).padStart(2, '0')}Z` });
const attendance_events = [
  ev(1, TGL, '07:55:10', 'MASUK'), ev(1, TGL, '18:05:00', 'PULANG'),
  ev(2, TGL, '08:12:30', 'MASUK'),
  ev(5, TGL, '15:00:00', 'PULANG', 'DITOLAK'),
  ev(6, TGL, '07:40:00', 'MASUK', 'DITOLAK'),
  ev(7, TGL, '11:50:00', 'MASUK'), ev(7, TGL, '20:00:00', 'PULANG'),
  ev(8, TGL, '09:30:00', 'MASUK'), ev(8, TGL, '18:00:00', 'PULANG'),
  ev(9, TGL, '08:00:00', 'MASUK'),
  ev(11, TGL, '07:58:00', 'MASUK'), ev(11, TGL, '21:00:00', 'PULANG'),
  ev(12, TGL, '09:00:00', 'MASUK'), // Owner: tidak ikut rekap
  ev(2, MINGGU, '09:00:00', 'MASUK'), // hari Minggu: tidak dihitung telat
];
const attendance_details = [
  { id: 'd1', user_id: U(4), tanggal: TGL, waktu: null, tipe: 'ABSEN', keterangan: 'Tanpa keterangan' },
  { id: 'd2', user_id: U(8), tanggal: TGL, waktu: '09:30:00', tipe: 'IZIN_TELAT', keterangan: 'Izin datang terlambat' },
  { id: 'd3', user_id: U(11), tanggal: TGL, waktu: '21:00:00', tipe: 'LEMBUR_PULANG', keterangan: 'Lembur 3 jam' },
];
const attendance_anomalies = [
  { id: 'a1', user_id: U(5), tanggal: TGL, tipe: 'HANYA_1_TAP_SORE', status: 'MENUNGGU' },
];
const leave_requests = [
  { user_id: U(3), tanggal: TGL, jenis: 'SAKIT', keterangan: 'Demam', status: 'DISETUJUI' },
  { user_id: U(10), tanggal: TGL, jenis: 'IZIN', keterangan: 'Masih menunggu', status: 'MENUNGGU' },
];
const holidays = [{ tanggal: '2026-12-25', nama: 'Hari Natal', difasilitasi: true }];
const siang = [{ shift_id: 's2', shift_name: 'Shift Siang', jam_masuk: '12:00:00', jam_pulang: '20:00:00', sumber: 'PENEMPATAN' }];
const jadwal = { [U(7)]: siang, [U(16)]: siang };
// 26 Des 2026: pengajuan yang menunggu (tool masalah_absensi).
const JAYA = '7d1e3f88-1b10-4486-9361-e38211376330';
const overtime_requests = [
  { id: 'o1', user_id: U(11), tanggal: TGL, menit_lembur: 180, keterangan: 'Pulang 21:00, lembur 180 menit', status: 'MENUNGGU' },
  { id: 'o2', user_id: U(1), tanggal: TGL, menit_lembur: 60, keterangan: 'Sudah diputus', status: 'DISETUJUI' },
];
const lembur_pengajuan = [
  { id: 'l1', user_id: U(7), tanggal: TGL, jam_selesai_rencana: '22:00:00', jam_selesai_disetujui: null, alasan: 'Live tambahan', sumber: 'KARYAWAN', status: 'MENUNGGU' },
  { id: 'l2', user_id: U(1), tanggal: TGL, jam_selesai_rencana: '19:00:00', jam_selesai_disetujui: '19:00:00', alasan: 'Packing', sumber: 'ATASAN', status: 'DISETUJUI' },
  { id: 'l3', user_id: JAYA, tanggal: TGL, jam_selesai_rencana: '21:00:00', jam_selesai_disetujui: null, alasan: 'Uji', sumber: 'KARYAWAN', status: 'MENUNGGU' },
];
const attendance_corrections = [
  { id: 'c1', user_id: U(2), tanggal: TGL, jenis: 'KONFIRMASI_PULANG', jam_masuk: null, jam_pulang: '17:00:00', alasan_kode: 'LUPA_TAP', lewat_batas: false, lewat_batas_sebab: null, status: 'MENUNGGU' },
  { id: 'c2', user_id: JAYA, tanggal: TGL, jenis: 'KOREKSI', jam_masuk: '08:00:00', jam_pulang: null, alasan_kode: 'LUPA_TAP', lewat_batas: false, lewat_batas_sebab: null, status: 'MENUNGGU' },
];
const tabel = { profiles, attendance_events, attendance_details, attendance_anomalies, leave_requests, holidays, overtime_requests, lembur_pengajuan, attendance_corrections };

// ------------------------------------------------- PostgREST palsu (GET saja)
const panggilanDb = [];
let gagalkan = null; // { sumber, status, body }
let tanpaKolomTglMasuk = false;

async function fetchPalsu(url, init = {}) {
  const u = new URL(url);
  panggilanDb.push({ method: init.method, path: u.pathname, query: u.search, body: init.body });
  assert.equal(init.method, 'GET', 'server MCP hanya boleh membaca (GET)');
  assert.equal(init.body, undefined, 'GET tidak boleh membawa body');
  assert.equal(init.headers.apikey, SERVICE_KEY);
  assert.equal(init.headers.Authorization, `Bearer ${SERVICE_KEY}`);
  assert.ok(u.href.startsWith(`${SUPABASE_URL}/rest/v1/`));
  const sumber = u.pathname.replace('/rest/v1/', '');
  if (gagalkan && gagalkan.sumber === sumber) return new Response(gagalkan.body, { status: gagalkan.status });
  if (sumber === 'rpc/get_jadwal_karyawan') {
    assert.match(u.searchParams.get('p_tanggal'), /^\d{4}-\d{2}-\d{2}$/);
    return Response.json(jadwal[u.searchParams.get('p_user_id')] || []);
  }
  const kolom = u.searchParams.get('select').split(',');
  if (sumber === 'profiles' && tanpaKolomTglMasuk && kolom.includes('tgl_masuk')) {
    return Response.json({ code: '42703', message: 'column profiles.tgl_masuk does not exist' }, { status: 400 });
  }
  let rows = (tabel[sumber] || []).slice();
  for (const [k, v] of u.searchParams) {
    if (k === 'select' || k === 'order') continue;
    if (v.startsWith('eq.')) rows = rows.filter((r) => String(r[k]) === v.slice(3));
    else if (v.startsWith('not.in.(')) { const daftar = v.slice(8, -1).split(','); rows = rows.filter((r) => !daftar.includes(r[k])); }
    else if (v.startsWith('in.(')) { const daftar = v.slice(4, -1).split(','); rows = rows.filter((r) => daftar.includes(String(r[k]))); }
    else throw new Error(`filter tidak dikenal di test: ${k}=${v}`);
  }
  const order = u.searchParams.get('order');
  if (order) { const [f] = order.split('.'); rows.sort((a, b) => String(a[f]).localeCompare(String(b[f]))); }
  return Response.json(rows.map((r) => Object.fromEntries(kolom.map((c) => [c, r[c] ?? null]))));
}

// ------------------------------------------------- server HTTP sungguhan
function jalankanServer(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const request = new Request(`http://127.0.0.1${req.url}`, {
        method: req.method,
        headers: req.headers,
        body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
      });
      const response = await handler(request);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

const handler = createMcpHandler({
  accessKey: KUNCI,
  supabaseUrl: SUPABASE_URL,
  serviceKey: SERVICE_KEY,
  fetchImpl: fetchPalsu,
  now: () => new Date('2026-12-24T18:30:00Z'), // = 25 Des 01.30 WIB
});
const server = await jalankanServer(handler);
const ENDPOINT = `http://127.0.0.1:${server.address().port}/functions/v1/hosela-hub-mcp`;

async function kirim(body, { kunci = KUNCI, method = 'POST', authHeader } = {}) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' };
  if (authHeader !== undefined) headers.Authorization = authHeader;
  else if (kunci) headers.Authorization = `Bearer ${kunci}`;
  const res = await fetch(ENDPOINT, { method, headers, body: method === 'POST' ? JSON.stringify(body) : undefined });
  const teks = await res.text();
  return { status: res.status, headers: res.headers, json: teks ? JSON.parse(teks) : null };
}
let idBerikut = 1;
const rpc = (method, params) => kirim({ jsonrpc: '2.0', id: idBerikut++, method, params });
async function panggilTool(name, args) {
  const r = await rpc('tools/call', { name, arguments: args });
  assert.equal(r.status, 200);
  return r.json.result;
}
const isiTool = (result) => JSON.parse(result.content[0].text);

try {
  // ------------------------------------------------- autentikasi
  const init = { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'uji', version: '1' } };
  for (const [ket, opsi] of [
    ['tanpa header', { kunci: '' }],
    ['kunci salah', { kunci: KUNCI.slice(0, -1) + (KUNCI.endsWith('A') ? 'B' : 'A') }],
    ['bukan Bearer', { authHeader: `Basic ${KUNCI}` }],
  ]) {
    const r = await kirim({ jsonrpc: '2.0', id: 1, method: 'initialize', params: init }, opsi);
    assert.equal(r.status, 401, `harus ditolak: ${ket}`);
    assert.match(r.json.error.message, /Akses ditolak/);
    assert.ok(!JSON.stringify(r.json).includes(KUNCI), 'pesan error tidak boleh memuat kunci');
  }
  assert.equal(panggilanDb.length, 0, 'request tanpa kunci benar tidak boleh menyentuh database');
  assert.equal((await kirim({ jsonrpc: '2.0', id: 1, method: 'ping' }, { authHeader: `bearer ${KUNCI}` })).status, 200, 'kata Bearer tidak peka huruf besar/kecil');

  // Secret server kosong / terlalu pendek => gagal tertutup (503) walau kunci dikirim.
  for (const accessKey of ['', 'pendek-sekali']) {
    const h = createMcpHandler({ accessKey, supabaseUrl: SUPABASE_URL, serviceKey: SERVICE_KEY, fetchImpl: fetchPalsu });
    const r = await h(new Request('http://x/mcp', { method: 'POST', headers: { Authorization: `Bearer ${accessKey}` }, body: '{}' }));
    assert.equal(r.status, 503);
    assert.match((await r.json()).error.message, /HOSELA_HUB_MCP_KEY/);
  }

  // ------------------------------------------------- alur klien seperti Claude
  const ri = await rpc('initialize', init);
  assert.equal(ri.status, 200);
  assert.match(ri.headers.get('content-type'), /application\/json/);
  assert.equal(ri.json.result.protocolVersion, '2025-06-18');
  assert.deepEqual(ri.json.result.capabilities, { tools: { listChanged: false } });
  assert.equal(ri.json.result.serverInfo.name, 'hosela-hub-mcp');
  assert.match(ri.json.result.instructions, /hanya MEMBACA/);
  assert.equal((await rpc('initialize', { ...init, protocolVersion: '2025-11-25' })).json.result.protocolVersion, '2025-11-25');
  assert.equal((await rpc('initialize', { ...init, protocolVersion: '1999-01-01' })).json.result.protocolVersion, '2025-06-18');

  const notif = await kirim({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(notif.status, 202);
  assert.equal(notif.json, null);
  assert.deepEqual((await rpc('ping')).json.result, {});
  assert.equal((await kirim(null, { method: 'GET' })).status, 405, 'tanpa aliran SSE: GET dijawab 405');
  assert.equal((await rpc('resources/list')).json.error.code, -32601);

  // ------------------------------------------------- tools/list: tepat 3 tool, semuanya baca saja
  const tools = (await rpc('tools/list')).json.result.tools;
  assert.deepEqual(tools.map((t) => t.name), ['daftar_karyawan', 'rekap_absensi_harian', 'masalah_absensi']);
  for (const t of tools) {
    assert.equal(t.annotations.readOnlyHint, true, `${t.name} harus readOnlyHint`);
    assert.equal(t.annotations.destructiveHint, false, `${t.name} tidak boleh destruktif`);
    assert.equal(t.inputSchema.type, 'object');
    assert.ok(t.description.length > 20);
  }

  // ------------------------------------------------- daftar_karyawan
  const dk = isiTool(await panggilTool('daftar_karyawan', {}));
  assert.equal(dk.filter_status, 'AKTIF');
  assert.equal(dk.jumlah, 16);
  assert.deepEqual(dk.karyawan.map((k) => k.nama), dk.karyawan.map((k) => k.nama).slice().sort((a, b) => a.localeCompare(b)), 'urut nama');
  assert.ok(dk.karyawan.every((k) => !('gaji_bulanan' in k) && !('email' in k)), 'daftar karyawan tidak memuat gaji/email');
  const qProfil = panggilanDb.filter((c) => c.path.endsWith('/profiles')).map((c) => decodeURIComponent(c.query));
  assert.ok(qProfil.every((q) => !/gaji|email/.test(q)), 'kolom gaji/email tidak pernah diminta dari database');
  assert.equal(dk.karyawan.find((k) => k.nama === 'Uji A Lengkap').tgl_masuk, '2026-01-05');

  const dkNon = isiTool(await panggilTool('daftar_karyawan', { status: 'nonaktif' }));
  assert.deepEqual(dkNon.karyawan.map((k) => k.nama), ['Uji Nonaktif']);
  assert.equal(dkNon.karyawan[0].nonaktif_sejak, '2026-12-01', 'tanggal nonaktif dikonversi ke WIB');
  assert.equal(isiTool(await panggilTool('daftar_karyawan', { status: 'SEMUA' })).jumlah, 17);
  const salahStatus = await panggilTool('daftar_karyawan', { status: 'PECAT' });
  assert.equal(salahStatus.isError, true);
  assert.match(salahStatus.content[0].text, /PECAT/);

  tanpaKolomTglMasuk = true; // cadangan sama seperti aplikasi bila kolom tgl_masuk belum ada
  const dkLama = isiTool(await panggilTool('daftar_karyawan', {}));
  assert.equal(dkLama.jumlah, 16);
  assert.equal(dkLama.karyawan[0].tgl_masuk, null);
  tanpaKolomTglMasuk = false;

  // ------------------------------------------------- rekap_absensi_harian (logika = Kalender Absensi)
  const rk = isiTool(await panggilTool('rekap_absensi_harian', { tanggal: TGL }));
  assert.equal(rk.tanggal, TGL);
  assert.equal(rk.hari, 'Kamis');
  assert.deepEqual(rk.hari_libur, []);
  const per = Object.fromEntries(rk.karyawan.map((k) => [k.nama, k]));
  assert.ok(!per['Uji Owner'] && !per['Uji Finance'] && !per['Uji Nonaktif'], 'Owner/Finance/nonaktif tidak ikut rekap');
  assert.equal(rk.jumlah_karyawan, 14);
  const harapan = {
    'Uji A Lengkap': 'Hadir lengkap',
    'Uji B Telat': 'Telat',
    'Uji C Sakit': 'Sakit disetujui',
    'Uji D Absen': 'Absen',
    'Uji E Anomali': 'Tap anomali',
    'Uji F Ditolak': 'Ditolak',
    'Uji G Shift Siang': 'Hadir lengkap',
    'Uji H Izin Telat': 'Izin datang terlambat',
    'Uji I Belum Mulai': 'Belum ada data',
    'Uji J Kosong': 'Absen', // hari kerja tanpa tap, jam pulang sudah lewat
    'Uji K Lembur': 'Lembur',
    'Uji L Akun Baru': 'Belum ada data', // akun belum ada pada tanggal itu
    'Uji M Siang Kosong': 'Absen',
    'Uji N Akun Tes': 'Belum ada data', // akun tes dikecualikan
  };
  for (const [nama, status] of Object.entries(harapan)) assert.equal(per[nama].status, status, nama);
  assert.equal(per['Uji A Lengkap'].jam_masuk, '07:55:10');
  assert.equal(per['Uji A Lengkap'].jam_pulang, '18:05:00');
  assert.equal(per['Uji B Telat'].telat_menit, 12);
  assert.equal(per['Uji B Telat'].jadwal_masuk, '08:00');
  assert.equal(per['Uji G Shift Siang'].shift, 'Shift Siang');
  assert.equal(per['Uji G Shift Siang'].jadwal_masuk, '12:00', 'jadwal shift dari get_jadwal_karyawan dipakai');
  assert.equal(per['Uji G Shift Siang'].telat_menit, null);
  assert.deepEqual(per['Uji C Sakit'].izin, { jenis: 'SAKIT', keterangan: 'Demam' });
  assert.equal(per['Uji J Kosong'].izin, null, 'izin yang belum disetujui tidak dihitung');
  assert.equal(per['Uji E Anomali'].anomali_menunggu, 'HANYA_1_TAP_SORE');
  assert.equal(per['Uji F Ditolak'].tap_ditolak, 1);
  assert.equal(per['Uji I Belum Mulai'].jam_masuk, null);
  assert.match(per['Uji I Belum Mulai'].catatan, /2026-12-26/);
  assert.equal(per['Uji K Lembur'].lembur, true);
  assert.match(per['Uji J Kosong'].catatan, /Absen otomatis: tidak ada tap sampai jam pulang 18:00/);
  assert.match(per['Uji M Siang Kosong'].catatan, /jam pulang 20:00/, 'jam pulang mengikuti shift');
  assert.equal(per['Uji D Absen'].catatan, null, 'absen resmi dari rekap tidak ditandai otomatis');
  assert.equal(per['Uji L Akun Baru'].catatan, null);
  assert.deepEqual(rk.ringkasan_status, {
    'Hadir lengkap': 2, Telat: 1, 'Sakit disetujui': 1, Absen: 3, 'Tap anomali': 1, Ditolak: 1,
    'Izin datang terlambat': 1, 'Belum ada data': 3, Lembur: 1,
  });
  // Hanya tap ditolak: sampai H+1 12.00 WIB tetap "Ditolak" dengan batas koreksi.
  assert.equal(per['Uji F Ditolak'].catatan, 'Tap ditolak. Batas koreksi 2026-12-25 12:00 WIB; lewat itu tanpa koreksi menjadi Absen.');
  assert.equal(per['Uji N Akun Tes'].catatan, null);

  // Hari ini: Absen otomatis baru muncul setelah jam pulang jadwal masing-masing.
  async function rekapPadaJam(isoUtc, tanggal) {
    const h = createMcpHandler({ accessKey: KUNCI, supabaseUrl: SUPABASE_URL, serviceKey: SERVICE_KEY, fetchImpl: fetchPalsu, now: () => new Date(isoUtc) });
    const r = await h(new Request('http://x/mcp', {
      method: 'POST',
      headers: { Authorization: `Bearer ${KUNCI}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'rekap_absensi_harian', arguments: tanggal ? { tanggal } : {} } }),
    }));
    const isi = isiTool((await r.json()).result);
    assert.equal(isi.tanggal, TGL);
    rekapPadaJam.terakhir = isi;
    return Object.fromEntries(isi.karyawan.map((k) => [k.nama, k.status]));
  }
  let jam = await rekapPadaJam('2026-12-24T10:59:00Z'); // 17.59 WIB
  assert.equal(jam['Uji J Kosong'], 'Belum ada data', 'sebelum jam pulang belum absen');
  jam = await rekapPadaJam('2026-12-24T11:00:00Z'); // 18.00 WIB
  assert.equal(jam['Uji J Kosong'], 'Absen');
  assert.equal(jam['Uji M Siang Kosong'], 'Belum ada data', 'shift siang pulang 20.00');
  assert.equal(jam['Uji B Telat'], 'Telat', 'yang sudah tap tidak berubah');
  jam = await rekapPadaJam('2026-12-24T13:00:00Z'); // 20.00 WIB
  assert.equal(jam['Uji M Siang Kosong'], 'Absen');
  assert.equal(jam['Uji N Akun Tes'], 'Belum ada data');
  // Batas koreksi tap ditolak: 25 Des 11.59 WIB masih Ditolak, 12.00 WIB jadi Absen.
  jam = await rekapPadaJam('2026-12-25T04:59:00Z', TGL);
  assert.equal(jam['Uji F Ditolak'], 'Ditolak');
  jam = await rekapPadaJam('2026-12-25T05:00:00Z', TGL);
  assert.equal(jam['Uji F Ditolak'], 'Absen');
  const f = rekapPadaJam.terakhir.karyawan.find((k) => k.nama === 'Uji F Ditolak');
  assert.equal(f.catatan, 'Absen otomatis: tap ditolak dan tidak ada koreksi sampai 2026-12-25 12:00 WIB.');
  assert.equal(f.tap_ditolak, 1, 'jumlah tap ditolak tetap terlihat');
  assert.equal(jam['Uji E Anomali'], 'Tap anomali', 'anomali menunggu tidak diubah');

  const rkMinggu = isiTool(await panggilTool('rekap_absensi_harian', { tanggal: MINGGU }));
  assert.equal(rkMinggu.hari, 'Minggu');
  assert.equal(rkMinggu.karyawan.find((k) => k.nama === 'Uji B Telat').status, 'Belum pulang', 'hari Minggu tidak dihitung telat');

  const rkLibur = isiTool(await panggilTool('rekap_absensi_harian', { tanggal: '2026-12-25' }));
  assert.deepEqual(rkLibur.hari_libur, [{ nama: 'Hari Natal', difasilitasi: true }]);
  assert.equal(rkLibur.karyawan.find((k) => k.nama === 'Uji J Kosong').status, 'Belum ada data', 'libur difasilitasi bukan hari kerja');
  assert.equal(isiTool(await panggilTool('rekap_absensi_harian', {})).tanggal, '2026-12-25', 'tanpa tanggal = hari ini WIB');

  for (const salah of ['2026-02-30', '24-12-2026', 'kemarin']) {
    const r = await panggilTool('rekap_absensi_harian', { tanggal: salah });
    assert.equal(r.isError, true, salah);
    assert.ok(r.content[0].text.includes(salah), 'pesan error memuat nilai yang dipakai');
  }
  const asing = await panggilTool('rekap_absensi_harian', { tanggal: TGL, hapus: true });
  assert.equal(asing.isError, true);
  assert.match(asing.content[0].text, /Parameter tidak dikenal: hapus/);

  // ------------------------------------------------- masalah_absensi (26 Des): hanya yang bermasalah, ringkas
  const ma = isiTool(await panggilTool('masalah_absensi', { tanggal: TGL }));
  assert.equal(ma.tanggal, TGL);
  const jenisPer = {};
  for (const m of ma.masalah) (jenisPer[m.nama] = jenisPer[m.nama] || []).push(m.jenis);
  assert.deepEqual(jenisPer, {
    'Uji B Telat': ['KONFIRMASI_PULANG_MENUNGGU'], // tidak dobel sebagai lupa tap pulang
    'Uji D Absen': ['ABSEN'],
    'Uji E Anomali': ['TAP_ANOMALI'],
    'Uji F Ditolak': ['TAP_DITOLAK'],
    'Uji J Kosong': ['ABSEN'],
    'Uji M Siang Kosong': ['ABSEN'],
    'Uji G Shift Siang': ['LEMBUR_MENUNGGU'],
    'Uji K Lembur': ['LEMBUR_MENUNGGU'],
  });
  assert.deepEqual(ma.ringkasan, { KONFIRMASI_PULANG_MENUNGGU: 1, ABSEN: 3, TAP_ANOMALI: 1, TAP_DITOLAK: 1, LEMBUR_MENUNGGU: 2 });
  assert.equal(ma.jumlah_masalah, 8);
  assert.ok(!ma.masalah.some((m) => m.user_id === JAYA), 'akun tes Jaya diabaikan');
  assert.deepEqual(ma.diabaikan, ['Jaya (akun tes pemilik)']);
  assert.ok(!ma.masalah.some((m) => ['Uji A Lengkap', 'Uji C Sakit', 'Uji H Izin Telat', 'Uji I Belum Mulai'].includes(m.nama)), 'yang normal/izin tidak ditampilkan');
  assert.match(ma.masalah.find((m) => m.nama === 'Uji B Telat').detail, /pulang 17:00/);
  assert.match(ma.masalah.find((m) => m.nama === 'Uji G Shift Siang').detail, /sampai 22:00/);
  assert.equal(ma.catatan_data, undefined);

  // Telat + lupa tap pulang (tanpa konfirmasi) tetap terbaca sebagai lupa tap pulang.
  const simpanKoreksi = attendance_corrections.splice(0);
  const ma2 = isiTool(await panggilTool('masalah_absensi', { tanggal: TGL }));
  const b2 = ma2.masalah.find((m) => m.nama === 'Uji B Telat');
  assert.equal(b2.jenis, 'LUPA_TAP_PULANG');
  assert.match(b2.tindakan, /2026-12-25 12:00/);
  attendance_corrections.push(...simpanKoreksi);

  // Tabel fitur baru belum terpasang: tool tetap jalan, sebabnya dicatat.
  gagalkan = { sumber: 'attendance_corrections', status: 404, body: JSON.stringify({ code: 'PGRST205', message: "Could not find the table 'public.attendance_corrections' in the schema cache" }) };
  const ma3 = isiTool(await panggilTool('masalah_absensi', { tanggal: TGL }));
  assert.match(ma3.catatan_data.join(' '), /attendance_corrections belum tersedia/);
  assert.equal(ma3.masalah.find((m) => m.nama === 'Uji B Telat').jenis, 'LUPA_TAP_PULANG');
  gagalkan = null;
  const salahMa = await panggilTool('masalah_absensi', { tanggal: '2026-13-01' });
  assert.equal(salahMa.isError, true);
  assert.match(salahMa.content[0].text, /2026-13-01/);

  // Error database ditampilkan apa adanya + nilai yang dipakai.
  gagalkan = { sumber: 'attendance_events', status: 500, body: JSON.stringify({ code: 'XX000', message: 'koneksi putus' }) };
  const gagal = await panggilTool('rekap_absensi_harian', { tanggal: TGL });
  gagalkan = null;
  assert.equal(gagal.isError, true);
  assert.match(gagal.content[0].text, /HTTP 500/);
  assert.match(gagal.content[0].text, /koneksi putus/);
  assert.match(gagal.content[0].text, /attendance_events\?.*tanggal=eq\.2026-12-24/);
  assert.ok(!gagal.content[0].text.includes(SERVICE_KEY), 'kunci server tidak boleh bocor di pesan error');

  // Tool tidak dikenal.
  const tidakAda = await rpc('tools/call', { name: 'hapus_absensi', arguments: {} });
  assert.equal(tidakAda.json.error.code, -32602);

  // Batch JSON-RPC.
  const batch = await kirim([
    { jsonrpc: '2.0', id: 'x', method: 'ping' },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 'y', method: 'tools/list' },
  ]);
  assert.equal(batch.status, 200);
  assert.deepEqual(batch.json.map((x) => x.id), ['x', 'y']);
  const rusak = await fetch(ENDPOINT, { method: 'POST', headers: { Authorization: `Bearer ${KUNCI}` }, body: '{bukan json' });
  assert.equal(rusak.status, 400);
  assert.equal((await rusak.json()).error.code, -32700);
  assert.equal((await kirim('teks biasa')).json.error.code, -32600, 'pesan bukan objek JSON-RPC ditolak');

  // ------------------------------------------------- jaminan baca saja (seluruh panggilan database)
  assert.ok(panggilanDb.length > 20);
  const sumberDipakai = [...new Set(panggilanDb.map((c) => c.path.replace('/rest/v1/', '')))].sort();
  // 26 Des: + attendance_corrections, lembur_pengajuan, overtime_requests (tool masalah_absensi).
  assert.deepEqual(sumberDipakai, ['attendance_anomalies', 'attendance_corrections', 'attendance_details', 'attendance_events', 'holidays', 'leave_requests', 'lembur_pengajuan', 'overtime_requests', 'profiles', 'rpc/get_jadwal_karyawan']);
  assert.ok(panggilanDb.every((c) => c.method === 'GET' && c.body === undefined), 'semua akses database = GET tanpa body');
} finally {
  server.close();
}

// ------------------------------------------------- pemeriksaan statis
const mcpSrc = fs.readFileSync(new URL('../supabase/functions/hosela-hub-mcp/mcp.ts', import.meta.url), 'utf8');
const indexSrc = fs.readFileSync(new URL('../supabase/functions/hosela-hub-mcp/index.ts', import.meta.url), 'utf8');
const config = fs.readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8');
assert.equal((mcpSrc.match(/\bfetch\(/g) || []).length, 1, 'hanya satu titik akses database');
assert.match(mcpSrc, /method: 'GET'/);
assert.doesNotMatch(mcpSrc, /method: '(POST|PATCH|PUT|DELETE)'/);
assert.doesNotMatch(mcpSrc, /^\s*import /m, 'mcp.ts tanpa dependency');
assert.match(indexSrc, /Deno\.env\.get\('HOSELA_HUB_MCP_KEY'\)/);
assert.match(config, /\[functions\.hosela-hub-mcp\][^[]*verify_jwt = false/);
assert.doesNotMatch(mcpSrc + indexSrc, /eyJ[A-Za-z0-9_-]{20,}|sb_secret_|sbp_[A-Za-z0-9]{10,}/, 'tidak ada kunci asli di kode');

console.log('MCP server Hosela Hub (baca saja): autentikasi, protokol, 3 tool, dan jaminan GET-only: ok');
