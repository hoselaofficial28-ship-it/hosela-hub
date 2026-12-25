// Hasil tap jelas (25 Des 2026): hijau "Tap berhasil HH:MM" atau merah
// "Tap ditolak" + alasan; kuning bila koneksi putus dan status belum pasti.
// Memakai potongan kode asli app/js/app.js + DOM palsu. Tanpa jaringan.
// Jalankan: node tests/hasil-tap.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const app = fs.readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../app/css/style.css', import.meta.url), 'utf8');
function potong(dari, sampai) {
  const a = app.indexOf(dari), b = app.indexOf(sampai, a + 1);
  assert.ok(a >= 0 && b > a, `potongan kode tidak ketemu: ${dari}`);
  return app.slice(a, b);
}

// ---------------------------------------------------------------- DOM palsu
function elemen(id) {
  return { id, hidden: false, textContent: '', className: '', innerHTML: '', value: '', disabled: false, style: {}, classList: { add() {}, remove() {} } };
}
const dom = {};
for (const id of ['toast', 'cam-result', 'cam-result-title', 'cam-result-detail', 'cam-result-retry', 'cam-submit', 'cam-card', 'cam-card-status',
  'cam-card-nama', 'cam-card-id', 'cam-card-waktu', 'attendance-type', 'attendance-submit-btn', 'attendance-location-status', 'attendance-today']) dom[id] = elemen(id);
const toasts = [];
const ctx = vm.createContext({
  console, Date, Math, Number, String, isFinite, JSON, setTimeout: (fn) => fn(),
  document: { getElementById: (id) => dom[id] || null },
  htmlEscape: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
  attendancePhotoRowHtml: () => '',
  showToast: (m) => toasts.push(m),
  currentUser: { id: 'u-1', nama: 'Karyawan Uji' },
});
vm.runInContext(potong('function jamAbsenSekarang()', '// ===== Face Oval Cutout Overlay'), ctx);

// ------------------------------------------------------- alasan penolakan
ctx._attendanceTodayRows = [{ id: 'e1', tipe: 'MASUK', status: 'DITERIMA', jam: '08:02:13.511' }];
assert.equal(ctx.alasanTapDitolak({ success: false, status: 'DITOLAK', distance: 250, radius: 120, msg: 'Absensi ditolak karena di luar radius kantor.' }, 'MASUK'),
  'Di luar radius kantor: jarak 250 m, batas 120 m. Dekati kantor lalu tap ulang.');
assert.equal(ctx.alasanTapDitolak({ success: false, status: 'DITOLAK', code: 'DUPLICATE_TAP', msg: 'Absensi masuk hari ini sudah tercatat.' }, 'MASUK'),
  'Tap masuk hari ini sudah tercatat jam 08:02. Tidak perlu tap lagi.');
assert.equal(ctx.alasanTapDitolak({ success: false, status: 'DITOLAK', code: 'DUPLICATE_TAP' }, 'PULANG'),
  'Tap pulang hari ini sudah tercatat. Tidak perlu tap lagi.', 'jam lama tidak dikarang bila belum termuat');
assert.equal(ctx.alasanTapDitolak({ success: false, status: 'DITOLAK', code: 'MAX_TAP_HARIAN' }, 'MASUK'), 'Hari ini sudah ada tap masuk dan tap pulang.');
assert.equal(ctx.alasanTapDitolak({ success: false, msg: 'Lokasi kantor belum diset. Isi OFFICE_LAT dan OFFICE_LNG di Pengaturan.' }, 'MASUK'),
  'Lokasi kantor belum diset. Isi OFFICE_LAT dan OFFICE_LNG di Pengaturan.', 'pesan server lain ditampilkan apa adanya');
// Jalur cadangan (status dibaca ulang dari "Status Hari Ini"): radius tidak tersimpan di event.
assert.equal(ctx.alasanTapDitolak({ success: false, status: 'DITOLAK', distance: 250, radius: 0, msg: 'Di luar radius kantor' }, 'MASUK'),
  'Di luar radius kantor: jarak 250 m. Dekati kantor lalu tap ulang.');
assert.equal(ctx.alasanTapDitolak(null, 'MASUK'), 'Server tidak mengirim alasan penolakan.');
assert.equal(ctx.tapBolehDiulang({ code: 'DUPLICATE_TAP' }), false);
assert.equal(ctx.tapBolehDiulang({ code: 'MAX_TAP_HARIAN' }), false);
assert.equal(ctx.tapBolehDiulang({ status: 'DITOLAK' }), true);
assert.equal(ctx.pesanKoneksiGagal('TypeError: Failed to fetch'), true);
assert.equal(ctx.pesanKoneksiGagal('Load failed'), true);
assert.equal(ctx.pesanKoneksiGagal('Lokasi kantor belum diset.'), false);
assert.equal(ctx.jamTapTeks('8:05:00'), '08:05');
assert.equal(ctx.jamTapTeks(''), '');

// ------------------------------------------------------- kotak hasil
let toastDisembunyikan = false;
dom.toast.classList = { add() {}, remove(c) { if (c === 'show') toastDisembunyikan = true; } };
ctx.tampilkanHasilTap({ jenis: 'ok', tipe: 'MASUK', jam: '08:02', eventId: 'e1', detail: 'Absen masuk tercatat.' });
assert.equal(toastDisembunyikan, true, 'toast "sedang dikirim" disembunyikan saat hasil muncul');
assert.equal(dom['cam-result'].hidden, false);
assert.equal(dom['cam-result'].className, 'cam-result ok');
assert.equal(dom['cam-result-title'].textContent, 'Tap berhasil 08:02');
assert.equal(dom['cam-result-retry'].hidden, true, 'tap berhasil tidak perlu tombol ulang');
assert.equal(dom['cam-submit'].hidden, true, 'tombol pilih Masuk/Pulang disembunyikan setelah ada hasil');
assert.equal(dom['cam-card-status'].textContent, 'Berhasil 08:02');
assert.equal(dom['cam-card-status'].className, 'ok');
// Jam di kotak hijau mengikuti jam server begitu Status Hari Ini termuat.
ctx.sesuaikanJamHasilTap([{ id: 'e1', tipe: 'MASUK', status: 'DITERIMA', jam: '08:03:01' }]);
assert.equal(dom['cam-result-title'].textContent, 'Tap berhasil 08:03');

ctx.tampilkanHasilTap({ jenis: 'bad', tipe: 'MASUK', detail: 'Di luar radius kantor: jarak 250 m, batas 120 m.', ulang: true });
assert.equal(dom['cam-result'].className, 'cam-result bad');
assert.equal(dom['cam-result-title'].textContent, 'Tap ditolak');
assert.equal(dom['cam-result-detail'].textContent, 'Di luar radius kantor: jarak 250 m, batas 120 m.');
assert.equal(dom['cam-result-retry'].hidden, false);
assert.equal(dom['cam-card-status'].textContent, 'Ditolak');
assert.equal(dom['cam-card-status'].className, 'bad');

ctx.tampilkanHasilTap({ jenis: 'warn', tipe: 'PULANG', detail: 'Koneksi terputus.', ulang: true });
assert.equal(dom['cam-result'].className, 'cam-result warn');
assert.equal(dom['cam-result-title'].textContent, 'Status tap belum pasti', 'koneksi putus tidak pernah ditampilkan sebagai berhasil');
ctx.sembunyikanHasilTap();
assert.equal(dom['cam-result'].hidden, true);

// ------------------------------------------------------- baris "Status Hari Ini"
const barisOk = ctx.barisStatusHariIniHtml({ id: 'e1', tipe: 'MASUK', status: 'DITERIMA', jam: '08:02:13', distance: 35 });
assert.match(barisOk, /tap-row ok/);
assert.match(barisOk, /Tap berhasil 08:02/);
assert.match(barisOk, />Berhasil</);
assert.doesNotMatch(barisOk, /tap-row-reason/);
const barisTolak = ctx.barisStatusHariIniHtml({ id: 'e2', tipe: 'MASUK', status: 'DITOLAK', jam: '07:40:00', distance: 250, catatan: 'Di luar radius kantor' });
assert.match(barisTolak, /tap-row bad/);
assert.match(barisTolak, /Tap ditolak 07:40/);
assert.match(barisTolak, /Di luar radius kantor: jarak 250 m/);
assert.match(barisTolak, />Ditolak</);
assert.match(ctx.barisStatusHariIniHtml({ tipe: 'PULANG', status: 'DITOLAK', jam: '19:00', catatan: '<b>x</b>' }), /&lt;b&gt;x&lt;\/b&gt;/, 'catatan di-escape');

// ------------------------------------------------------- alur kirim absensi (kode asli)
const flowSrc = potong('function submitAttendanceCamera()', '// Notifikasi Owner tidak boleh');
function jalankanAlur(tipe, jawabSubmit, jawabCek) {
  const panggil = [];
  const hasil = [];
  const f = vm.createContext({
    console, Date, Math, setTimeout: (fn) => fn(), document: ctx.document,
    currentUser: { id: 'u-1', nama: 'Karyawan Uji' }, _attendanceSubmitting: false,
    _attendancePhotoData: 'data:image/jpeg;base64,AAAA', _attendancePhotoTakenAt: '', _pendingAttendancePhoto: null,
    _attendanceLocation: { lat: -6.2, lng: 106.8, accuracy: 10 }, _workCheckoutAnswers: [],
    showToast: (m) => panggil.push(['toast', m]),
    updateAttendanceLocationStatus: (t, s) => panggil.push(['lokasi', t, s]),
    keluarLayarPenuhKamera: () => panggil.push(['keluar-layar-penuh']),
    loadShiftSaya() {}, notifyAttendanceOwner: (id) => panggil.push(['notif', id]), sendAttendancePhoto() {}, syncAttendanceSubmitState() {},
    loadAttendanceToday() {}, refreshAttendanceMatrixIfOpen() {}, clearAttendanceMatrixCache() {}, attendanceMonthKey: () => '2026-12', cekShiftPopupAbsen() {},
    jamAbsenSekarang: () => '08:01', jamTapTeks: ctx.jamTapTeks, labelTipeTap: ctx.labelTipeTap, pesanKoneksiGagal: ctx.pesanKoneksiGagal,
    alasanTapDitolak: ctx.alasanTapDitolak, tapBolehDiulang: ctx.tapBolehDiulang,
    tampilkanHasilTap: (h) => hasil.push(h),
    gasCall(action, args, ok, gagal) {
      panggil.push(['gas', action]);
      if (action === 'submitAbsensiCamera') return jawabSubmit(ok, gagal);
      if (action === 'getAbsensiCameraToday') return jawabCek(ok, gagal);
    },
  });
  dom['attendance-type'].value = tipe;
  vm.runInContext(flowSrc + '\nsubmitAttendanceCamera();', f);
  return { panggil, hasil, ctx: f };
}

let r = jalankanAlur('MASUK', (ok) => ok({ success: true, id: 'ev-baru', status: 'DITERIMA', distance: 35, radius: 120, msg: 'Absensi diterima' }));
assert.equal(r.hasil.length, 1);
assert.equal(r.hasil[0].jenis, 'ok');
assert.equal(r.hasil[0].jam, '08:01', 'sebelum jam server termuat memakai jam HP');
assert.equal(r.hasil[0].eventId, 'ev-baru');
assert.match(r.hasil[0].detail, /Absen masuk tercatat\. Jarak dari kantor 35 m/);
assert.ok(r.panggil.some((p) => p[0] === 'toast' && p[1] === 'Tap berhasil 08:01'));
assert.ok(r.panggil.some((p) => p[0] === 'notif' && p[1] === 'ev-baru'), 'notifikasi Owner tetap jalan');
assert.equal(r.ctx._pendingAttendancePhoto.eventId, 'ev-baru', 'foto tetap diunggah ke event yang benar');

r = jalankanAlur('MASUK', (ok) => ok({ success: false, id: 'ev-tolak', status: 'DITOLAK', distance: 250, radius: 120, msg: 'Absensi ditolak karena di luar radius kantor.' }));
assert.equal(r.hasil[0].jenis, 'bad');
assert.equal(r.hasil[0].detail, 'Di luar radius kantor: jarak 250 m, batas 120 m. Dekati kantor lalu tap ulang.');
assert.equal(r.hasil[0].ulang, true);
assert.ok(!r.panggil.some((p) => p[0] === 'toast' && /ditolak/i.test(p[1])), 'tanpa toast "ditolak" yang menutupi kotak merah');
assert.ok(r.panggil.some((p) => p[0] === 'lokasi' && p[2] === 'bad' && /^Tap ditolak: Di luar radius kantor/.test(p[1])));
assert.ok(!r.panggil.some((p) => p[0] === 'notif'), 'tap ditolak tidak dikirim ke Telegram Owner');

r = jalankanAlur('PULANG', (ok) => ok({ success: false, status: 'DITOLAK', code: 'DUPLICATE_TAP', msg: 'Absensi pulang hari ini sudah tercatat.' }));
assert.equal(r.hasil[0].jenis, 'bad');
assert.equal(r.hasil[0].ulang, false, 'sudah tercatat: tidak ada tombol tap ulang');

// Koneksi putus, ternyata tap sudah tercatat di server -> hijau dengan jam server.
r = jalankanAlur('MASUK', (ok) => ok({ success: false, msg: 'TypeError: Failed to fetch' }),
  (ok) => ok({ success: true, data: [{ id: 'ev-ada', tipe: 'MASUK', status: 'DITERIMA', jam: '08:04:59', distance: 20 }] }));
assert.deepEqual(r.panggil.filter((p) => p[0] === 'gas').map((p) => p[1]), ['submitAbsensiCamera', 'getAbsensiCameraToday']);
assert.equal(r.hasil[0].jenis, 'ok');
assert.equal(r.hasil[0].jam, '08:04');

// Koneksi putus dan tap belum terlihat -> kuning "belum pasti" + pesan asli, keluar layar penuh.
r = jalankanAlur('MASUK', (ok, gagal) => gagal(new Error('Network request failed')), (ok) => ok({ success: true, data: [] }));
assert.equal(r.hasil[0].jenis, 'warn');
assert.match(r.hasil[0].detail, /Network request failed/);
assert.equal(r.hasil[0].ulang, true);
assert.ok(r.panggil.some((p) => p[0] === 'keluar-layar-penuh'), 'Status Hari Ini harus terlihat');
r = jalankanAlur('MASUK', (ok, gagal) => gagal(new Error('Failed to fetch')), (ok, gagal) => gagal(new Error('Failed to fetch')));
assert.equal(r.hasil[0].jenis, 'warn');

// ------------------------------------------------------- HTML + CSS
assert.match(html, /id="cam-result" role="status" aria-live="assertive" hidden/);
assert.match(html, /id="cam-result-retry" onclick="tapUlangSetelahDitolak\(\)"/);
assert.match(css, /\.cam-result\.ok\{border-color:#16a34a/);
assert.match(css, /\.cam-result\.bad\{border-color:#dc2626/);
assert.match(css, /#s-absensi-camera\.cam-fs \.cam-result\{position:fixed/);

console.log('Hasil tap jelas: alasan, kotak hijau/merah/kuning, Status Hari Ini, dan alur kirim: ok');
