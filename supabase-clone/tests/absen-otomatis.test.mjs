// Absen otomatis (25 Des 2026): hari kerja tanpa tap tampil "Absen" setelah jam
// pulang jadwal lewat (dulu "Belum ada data"). Memakai real-backend.js asli
// dengan Supabase PALSU dan jam dipatok. Tanpa jaringan, tidak menyentuh produksi.
// Jalankan: node tests/absen-otomatis.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const SEKARANG = Date.parse('2026-12-24T11:30:00Z'); // Kamis 24 Des 2026, 18.30 WIB
class JamPatok extends Date {
  constructor(...a) { super(...(a.length ? a : [SEKARANG])); }
  static now() { return SEKARANG; }
}

const bulan = '2026-12';
const semuaTanggal = Array.from({ length: 31 }, (_, i) => `${bulan}-${String(i + 1).padStart(2, '0')}`);
const fixtures = {
  profiles: [
    { id: 'u-a', nama: 'Ayu', bagian: 'Packing', jabatan: 'Admin Packing', created_at: '2026-10-01T02:00:00+00:00' },
    { id: 'u-b', nama: 'Budi', bagian: 'Live Streaming', jabatan: 'Host', created_at: '2026-10-01T02:00:00+00:00' },
    { id: 'u-c', nama: 'Citra', bagian: 'Gudang', jabatan: 'Staff', tgl_masuk: '2026-12-10', created_at: '2026-10-01T02:00:00+00:00' },
    // Akun dibuat 15 Des 06.00 WIB (14 Des UTC): tanggal 14 belum dianggap absen.
    { id: 'u-d', nama: 'Dedi', bagian: 'Gudang', jabatan: 'Staff', created_at: '2026-12-14T23:00:00+00:00' },
    // Akun tes pemilik (ID sama dengan AKUN_TES): tidak pernah absen otomatis.
    { id: '7d1e3f88-1b10-4486-9361-e38211376330', nama: 'Jaya', bagian: 'Digital Marketing', jabatan: 'Social Media Specialist', created_at: '2026-10-01T02:00:00+00:00' },
  ],
  attendance_events: [
    { id: 'e1', user_id: 'u-a', tanggal: '2026-12-01', jam: '07:58:00', tipe: 'MASUK', status: 'DITERIMA', source: 'CAMERA', catatan: '' },
    { id: 'e2', user_id: 'u-a', tanggal: '2026-12-01', jam: '18:02:00', tipe: 'PULANG', status: 'DITERIMA', source: 'CAMERA', catatan: '' },
    { id: 'e3', user_id: 'u-a', tanggal: '2026-12-02', jam: '07:50:00', tipe: 'MASUK', status: 'DITOLAK', source: 'CAMERA', catatan: 'Di luar radius kantor' },
    { id: 'e4', user_id: 'u-a', tanggal: '2026-12-03', jam: '18:10:00', tipe: 'PULANG', status: 'DITERIMA', source: 'CAMERA', catatan: '' },
    // Citra: kemarin dan hari ini hanya tap ditolak.
    { id: 'e5', user_id: 'u-c', tanggal: '2026-12-23', jam: '07:45:00', tipe: 'MASUK', status: 'DITOLAK', source: 'CAMERA', catatan: 'Di luar radius kantor' },
    { id: 'e6', user_id: 'u-c', tanggal: '2026-12-24', jam: '07:49:00', tipe: 'MASUK', status: 'DITOLAK', source: 'CAMERA', catatan: 'Di luar radius kantor' },
  ],
  attendance_details: [
    { id: 'd1', user_id: 'u-a', tanggal: '2026-12-04', waktu: null, tipe: 'ABSEN', keterangan: 'Tidak ada tap masuk' },
  ],
  attendance_anomalies: [
    { id: 'a1', user_id: 'u-a', tanggal: '2026-12-05', tipe: 'HANYA_1_TAP', status: 'MENUNGGU' },
  ],
  leave_requests: [
    { user_id: 'u-a', tanggal: '2026-12-07', jenis: 'SAKIT', keterangan: 'Demam', status: 'DISETUJUI' },
  ],
  holidays: [
    { tanggal: '2026-12-25', difasilitasi: true },
    { tanggal: '2026-12-08', difasilitasi: false }, // libur tidak difasilitasi = tetap hari kerja (sama dengan rekap gaji)
    { tanggal: '2026-12-16', difasilitasi: true },
  ],
};
const jadwalBulan = [];
for (const p of fixtures.profiles) for (const t of semuaTanggal) {
  const siang = p.id === 'u-b';
  jadwalBulan.push({ userId: p.id, tanggal: `${t}T00:00:00+00:00`, shiftName: siang ? 'Shift Siang' : 'Shift Pagi', jamMasuk: siang ? '14:00' : '08:00', jamPulang: siang ? '22:00' : '18:00', sumber: 'DEFAULT' });
}

let profilTambahan = null; // untuk uji tampilan pribadi Owner
function queryFor(table) {
  const result = { data: [...(table === 'profiles' && profilTambahan ? [profilTambahan] : fixtures[table] || [])], error: null };
  const chain = {
    select() { return chain; },
    eq(col, val) { if (table === 'profiles' && col === 'id') result.data = result.data.filter((r) => r.id === val); return chain; },
    not() { return chain; }, gte() { return chain; }, lte() { return chain; }, order() { return chain; },
    then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
  };
  return chain;
}
const window = {
  sb: {
    from: queryFor,
    rpc: async (name, args) => {
      if (name === 'get_employee_schedule_month') return { data: args.p_user_id ? jadwalBulan.filter((r) => r.userId === args.p_user_id) : jadwalBulan, error: null };
      if (name === 'get_late_leave_calendar') return { data: [], error: null };
      return { data: null, error: null };
    },
    auth: { getUser: async () => ({ data: { user: { id: 'u-a' } } }) },
    functions: { invoke: async () => ({ data: {}, error: null }) },
  },
};
const context = vm.createContext({ window, console, Date: JamPatok, Promise, String, Array, Object, Math, parseInt, isNaN, isFinite });
vm.runInContext(fs.readFileSync(new URL('../app/js/real-backend.js', import.meta.url), 'utf8'), context);

const m = await window.realBackend('getAbsensiMatrix', [bulan]);
assert.equal(m.success, true, m.msg);
const user = (id) => m.users.find((u) => u.id === id);
const otomatis = (id, d) => !!(user(id).days[d] && user(id).days[d].absenOtomatis);
const absen = (id, d) => !!(user(id).days[d] && user(id).days[d].absen);

// Ayu (Shift Pagi 08-18)
assert.equal(absen('u-a', 1), false, 'hadir lengkap');
// Hanya tap ditolak tanggal 2: batas koreksi 3 Des 12.00 sudah lewat -> Absen.
assert.equal(otomatis('u-a', 2), true, 'tap ditolak tanpa koreksi lewat H+1 12.00 jadi absen');
assert.equal(user('u-a').days[2].absenSebab, 'TAP_DITOLAK');
assert.equal(user('u-a').days[2].rejected, false, 'kalender membaca Absen, bukan Ditolak');
assert.equal(user('u-a').days[2].batasKoreksi, '2026-12-03 12:00');
assert.equal(otomatis('u-a', 3), false, 'hanya tap pulang = Tanpa masuk');
assert.equal(absen('u-a', 4), true, 'absen resmi dari rekap tetap');
assert.equal(otomatis('u-a', 4), false, 'absen resmi tidak ditandai otomatis');
assert.equal(absen('u-a', 5), false, 'tap anomali menunggu tidak dijadikan absen');
assert.equal(absen('u-a', 6), false, 'Minggu bukan hari kerja');
assert.equal(user('u-a').days[6], undefined);
assert.equal(absen('u-a', 7), false, 'sakit disetujui');
assert.equal(otomatis('u-a', 8), true, 'libur tidak difasilitasi tetap hari kerja');
assert.equal(otomatis('u-a', 9), true, 'hari kerja tanpa tap = Absen');
assert.equal(user('u-a').days[9].jadwalPulang, '18:00', 'jadwal ikut tersimpan untuk popup detail');
assert.equal(otomatis('u-a', 16), false, 'libur difasilitasi bukan hari kerja');
assert.equal(otomatis('u-a', 24), true, 'hari ini 18.30 sudah lewat jam pulang 18.00');
assert.equal(otomatis('u-a', 25), false, 'besok/libur belum absen');
assert.equal(user('u-a').days[26], undefined, 'tanggal yang belum terjadi tetap kosong');
// Budi (Shift Siang 14-22): hari ini belum lewat jam pulang.
assert.equal(otomatis('u-b', 23), true);
assert.equal(otomatis('u-b', 24), false, 'Shift Siang pulang 22.00: jam 18.30 belum absen');
// Citra mulai kerja 10 Des.
assert.equal(user('u-c').days[9], undefined, 'sebelum tanggal mulai kerja');
assert.equal(otomatis('u-c', 10), true);
// Tap ditolak kemarin (23 Des): batas 24 Des 12.00 sudah lewat jam 18.30 -> Absen.
assert.equal(otomatis('u-c', 23), true);
assert.equal(user('u-c').days[23].absenSebab, 'TAP_DITOLAK');
// Tap ditolak hari ini (24 Des): batas 25 Des 12.00 belum lewat -> tetap Ditolak.
assert.equal(otomatis('u-c', 24), false);
assert.equal(user('u-c').days[24].rejected, true);
assert.equal(user('u-c').days[24].batasKoreksi, '2026-12-25 12:00');
// Akun tes: tidak ada satu hari pun absen otomatis.
assert.equal(Object.values(user('7d1e3f88-1b10-4486-9361-e38211376330').days).filter((c) => c.absenOtomatis).length, 0, 'akun tes Jaya dikecualikan');
// Dedi: akun dibuat 15 Des WIB.
assert.equal(user('u-d').days[14], undefined, 'sebelum akun dibuat');
assert.equal(otomatis('u-d', 15), true);

// Owner melihat kalender pribadinya: Owner/Finance tidak wajib tap.
profilTambahan = { id: 'u-owner', nama: 'Owner', bagian: 'Owner', jabatan: 'Owner', created_at: '2026-10-01T02:00:00+00:00' };
const pribadiOwner = await window.realBackend('getAbsensiMatrixUser', ['u-owner', bulan]);
profilTambahan = null;
assert.equal(Object.values(pribadiOwner.users[0].days).filter((c) => c.absenOtomatis).length, 0, 'Owner tidak pernah absen otomatis');

// Kalender lama (sebelum ada data) tidak dibanjiri Absen: akun belum ada.
const lama = await window.realBackend('getAbsensiMatrix', ['2026-09']);
assert.equal(lama.users.reduce((n, u) => n + Object.values(u.days).filter((c) => c.absenOtomatis).length, 0), 0);

// ---------------------------------------------- tampilan kalender + rekap (kode asli app.js)
const appSource = fs.readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8');
const ui = { innerHTML: '' };
const uiContext = vm.createContext({
  window: {}, _attendanceMatrixCanEdit: false, Date: JamPatok,
  document: { getElementById: (id) => (id === 'att-matrix-content' ? ui : null) },
  uiIcon: () => '✓', esc: (v) => String(v), attendanceDayIsLate: () => false,
  renderAttendanceUserRecap: () => '', filterAttendanceMatrix: () => {}, lateLeaveStatus: (s) => s,
});
vm.runInContext(appSource.slice(appSource.indexOf('function renderAttendanceMatrix(res)'), appSource.indexOf('function estimateAttendanceScoreFromLiveRecap(')), uiContext);
uiContext.renderAttendanceMatrix(m);
const kartuAyu = ui.innerHTML.slice(ui.innerHTML.indexOf('<b>Ayu</b>'), ui.innerHTML.indexOf('<b>Budi</b>'));
assert.match(kartuAyu, /title="Absen"[^>]*><span>9<\/span>/);
assert.match(kartuAyu, /title="Absen"[^>]*><span>24<\/span>/);
assert.match(kartuAyu, /title="Belum ada data"[^>]*><span>26<\/span>/);
assert.match(kartuAyu, /title="Absen"[^>]*><span>2<\/span>/);
const kartuCitra = ui.innerHTML.slice(ui.innerHTML.indexOf('<b>Citra</b>'), ui.innerHTML.indexOf('<b>Dedi</b>'));
assert.match(kartuCitra, /title="Ditolak"[^>]*><span>24<\/span>/);
assert.match(kartuCitra, /title="Absen"[^>]*><span>23<\/span>/);

const recapCtx = vm.createContext({ Date: JamPatok, attendanceDayIsLate: () => false });
vm.runInContext(appSource.slice(appSource.indexOf('function buildAttendanceMatrixRecap('), appSource.indexOf('function renderAttendanceLegend(')), recapCtx);
const otomatisAyu = Object.values(user('u-a').days).filter((c) => c.absenOtomatis).length;
assert.ok(otomatisAyu > 10);
assert.equal(recapCtx.buildAttendanceMatrixRecap(user('u-a'), m).absen, otomatisAyu + 1, 'rekap Hari Absen menghitung absen otomatis + absen resmi');

// Popup detail hari menjelaskan alasannya.
const lateLeave = fs.readFileSync(new URL('../app/js/late-leave.js', import.meta.url), 'utf8');
let popup = '';
const popupCtx = vm.createContext({
  window: { lateLeaveMatrix: m }, esc: (v) => String(v == null ? '' : v), _attendanceMatrixCanEdit: false,
  attendanceDayIsLate: () => false, document: { getElementById: () => null },
});
vm.runInContext(lateLeave, popupCtx);
popupCtx.showLeaveInfoDialog = (judul, isi) => { popup = isi; };
popupCtx.openAttendanceDayInfo('u-b', 23);
assert.match(popup, /Tidak ada tap sampai jam pulang 22:00 \(Shift Siang\)\. Tercatat absen otomatis\./);
popupCtx.openAttendanceDayInfo('u-c', 23);
assert.match(popup, /Tap masuk 07:45 \(Di luar radius kantor\) ditolak, dan tidak ada koreksi sampai 2026-12-24 12:00 WIB\. Tercatat absen otomatis\./);
popupCtx.openAttendanceDayInfo('u-c', 24);
assert.match(popup, /Tap masuk 07:49 \(Di luar radius kantor\) ditolak\. Batas koreksi 2026-12-25 12:00 WIB; lewat itu tanpa koreksi menjadi Absen\./);

// Pengaturan aturan HARUS sama di aplikasi dan MCP.
const backendSrc = fs.readFileSync(new URL('../app/js/real-backend.js', import.meta.url), 'utf8');
const mcpSrc = fs.readFileSync(new URL('../supabase/functions/hosela-hub-mcp/mcp.ts', import.meta.url), 'utf8');
const idTes = (src) => [...((src.match(/AKUN_TES(?:: [^=]+)? = \{([\s\S]*?)\}/) || [])[1] || '').matchAll(/'([0-9a-f-]{36})'/g)].map((x) => x[1]).sort();
const batas = (src) => (src.match(/BATAS_KOREKSI(?:: [^=]+)? = \{ hariSesudah: (\d+), jam: '(\d\d:\d\d)' \}/) || []).slice(1).join(' ');
assert.deepEqual(idTes(backendSrc), ['7d1e3f88-1b10-4486-9361-e38211376330']);
assert.deepEqual(idTes(mcpSrc), idTes(backendSrc), 'AKUN_TES aplikasi = MCP');
assert.equal(batas(backendSrc), '1 12:00');
assert.equal(batas(mcpSrc), batas(backendSrc), 'BATAS_KOREKSI aplikasi = MCP');

console.log('Absen otomatis (tanpa tap, tap ditolak lewat batas, akun tes) di kalender, rekap, popup: ok');
