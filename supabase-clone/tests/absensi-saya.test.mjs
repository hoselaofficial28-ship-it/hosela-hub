// Tes Absensi Saya, Persetujuan Absensi, catatan rekap gaji, dan migrasi 082/083
// (26 Des 2026: konfirmasi pulang, koreksi, lembur). Tanpa browser & tanpa database.
// Jalankan: node tests/absensi-saya.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const baca = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const j = (x) => JSON.parse(JSON.stringify(x));

// ---------------------------------------------------------------- DOM palsu + modul
const el = {};
const elemen = (id) => el[id] || (el[id] = { id, innerHTML: '', textContent: '', value: '', hidden: true, disabled: false, options: [], appendChild(o) { this.options.push(o); } });
const panggilan = [];
const jawab = {};
const toast = [];
const ctx = {
  console, Date, Math, String, Number, JSON, Array, Object, RegExp, Promise,
  document: { getElementById: elemen, createElement: () => ({}), querySelectorAll: () => [] },
  gasCall: (aksi, args, ok) => { panggilan.push([aksi, j(args)]); const r = typeof jawab[aksi] === 'function' ? jawab[aksi](args) : jawab[aksi]; if (ok) ok(r); },
  showToast: (m) => toast.push(m),
  goTo: (id) => panggilan.push(['goTo', id]),
  currentUser: { id: 'u1', nama: 'Dimas', bagian: 'Packing' },
  navigator: {},
  confirm: () => true,
  prompt: () => 'Tidak sesuai jadwal',
};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(baca('../app/js/absensi-saya.js'), ctx);
vm.runInContext(baca('../app/js/persetujuan-absensi.js'), ctx);

const ATURAN = { maksPerBulan: 2, batasHari: 1, batasJam: '12:00', menitPengingatKedua: 15,
  alasan: [{ kode: 'LUPA_TAP', label: 'Lupa tap' }, { kode: 'HP_MATI', label: 'HP mati / baterai habis' }, { kode: 'LAINNYA', label: 'Lainnya (tulis alasannya)' }] };

// ---------------------------------------------------------------- aturan & batas
assert.equal(ctx.asBatasKoreksi('2026-12-24', ATURAN), '2026-12-25 12:00');
assert.equal(ctx.asBatasKoreksi('2026-12-31', ATURAN), '2027-01-01 12:00', 'lintas tahun');
assert.equal(ctx.asLewat('2026-12-25 12:00', '2026-12-25 11:59'), false);
assert.equal(ctx.asLewat('2026-12-25 12:00', '2026-12-25 12:00'), true);
assert.equal(ctx.asTanggalLabel('2026-12-24'), 'Kam, 24 Des');

// Nilai bawaan aturan di database = konstanta kalender (real-backend.js) = MCP.
const mig082 = baca('../supabase/migrations/20261226000082_konfirmasi_koreksi_lembur.sql');
const backend = baca('../app/js/real-backend.js');
const mcp = baca('../supabase/functions/hosela-hub-mcp/mcp.ts');
const batasJs = (src) => (src.match(/BATAS_KOREKSI(?:: [^=]+)? = \{ hariSesudah: (\d+), jam: '(\d\d:\d\d)' \}/) || []).slice(1).join(' ');
assert.equal(batasJs(backend), '1 12:00');
assert.equal(batasJs(mcp), '1 12:00');
assert.match(mig082, /\('KOREKSI_BATAS_HARI', '1'\)/);
assert.match(mig082, /\('KOREKSI_BATAS_JAM', '12:00'\)/);
assert.match(mig082, /\('KOREKSI_MAKS_PER_BULAN', '2'\)/);

// ---------------------------------------------------------------- status per hari
const s = (cell, o = {}) => j(ctx.asStatusHari(cell, Object.assign({ dateKey: '2026-12-24', hariIni: '2026-12-26', sekarang: '2026-12-26 10:00', aturan: ATURAN, pengajuan: null }, o)));
assert.equal(s({ masuk: '07:58:00', pulang: '17:05:00' }).kode, 'LENGKAP');
assert.equal(s({ masuk: '08:20:00', pulang: '17:05:00', telat: true }).label, 'Telat');
assert.equal(s({ leaveApproved: 'SAKIT' }).label, 'Sakit disetujui');

// Lupa tap pulang kemarin lusa (lewat batas): merah, setengah hari, koreksi perlu Owner.
let x = s({ masuk: '08:00:00', jadwalPulang: '17:00' });
assert.equal(x.kode, 'SETENGAH_HARI');
assert.equal(x.merah, true);
assert.deepEqual(x.koreksi, { isiMasuk: false, isiPulang: true, lewatBatas: true, sebab: 'BATAS_WAKTU' });
assert.match(x.catatan, /setengah hari kecuali Owner/);
// Sebelum batas: koreksi biasa.
x = s({ masuk: '08:00:00', jadwalPulang: '17:00' }, { dateKey: '2026-12-25', sekarang: '2026-12-26 11:59' });
assert.equal(x.kode, 'TANPA_PULANG');
assert.equal(x.koreksi.lewatBatas, false);
assert.match(x.catatan, /Batas koreksi 2026-12-26 12:00 WIB/);
// Lupa tap masuk.
x = s({ pulang: '17:01:00' }, { dateKey: '2026-12-25', sekarang: '2026-12-26 09:00' });
assert.equal(x.kode, 'TANPA_MASUK');
assert.deepEqual(x.koreksi, { isiMasuk: true, isiPulang: false, lewatBatas: false, sebab: null });
// Hanya tap ditolak, sebelum batas: dua jam diisi (bukan hari ini).
x = s({ rejected: true, rows: [{ tipe: 'MASUK', status: 'DITOLAK' }] }, { dateKey: '2026-12-25', sekarang: '2026-12-26 09:00' });
assert.equal(x.kode, 'DITOLAK');
assert.deepEqual(x.koreksi, { isiMasuk: true, isiPulang: true, lewatBatas: false, sebab: null });
// Hanya tap ditolak hari ini: pulang lewat tap/konfirmasi nanti.
x = s({ rejected: true, rows: [{ tipe: 'MASUK', status: 'DITOLAK' }] }, { dateKey: '2026-12-26' });
assert.equal(x.koreksi.isiPulang, false);
// Tap ditolak lewat batas (kalender sudah mengubahnya jadi Absen): masih bisa koreksi lewat Owner.
x = s({ absen: true, absenOtomatis: true, absenSebab: 'TAP_DITOLAK', rows: [{ tipe: 'MASUK', status: 'DITOLAK' }] });
assert.equal(x.kode, 'ABSEN');
assert.equal(x.koreksi.lewatBatas, true);
// Absen tanpa tap sama sekali: tidak bisa dikoreksi.
x = s({ absen: true, absenOtomatis: true, absenSebab: 'TANPA_TAP' });
assert.equal(x.koreksi, null);
assert.match(x.catatan, /tidak bisa dikoreksi/);
// Hari ini, sudah masuk: sebelum jam pulang = sedang bekerja; sesudahnya = tombol konfirmasi pulang.
x = s({ masuk: '08:00:00', jadwalPulang: '17:00' }, { dateKey: '2026-12-26', sekarang: '2026-12-26 16:59' });
assert.equal(x.label, 'Sedang bekerja');
assert.equal(x.merah, false);
x = s({ masuk: '08:00:00', jadwalPulang: '17:00' }, { dateKey: '2026-12-26', sekarang: '2026-12-26 17:00' });
assert.equal(x.label, 'Belum tap pulang');
assert.equal(x.konfirmasiPulang, true);
assert.equal(x.koreksi, null, 'pulang hari ini lewat Konfirmasi pulang, bukan koreksi');
// Pengajuan menunggu.
x = s({ masuk: '08:00:00' }, { dateKey: '2026-12-26', pengajuan: { jenis: 'KONFIRMASI_PULANG', status: 'MENUNGGU' } });
assert.equal(x.label, 'Pulang, menunggu verifikasi');
x = s({ masuk: '08:00:00' }, { pengajuan: { jenis: 'KOREKSI', status: 'MENUNGGU', lewatBatas: true } });
assert.match(x.catatan, /hanya Owner/);
x = s({ masuk: '08:00:00', pulang: '17:00:00' }, { pengajuan: { jenis: 'KOREKSI', status: 'DISETUJUI' } });
assert.equal(x.kode, 'LENGKAP');
assert.equal(x.catatan, 'Koreksi disetujui.');
// Jatah habis: koreksi tetap bisa dikirim tetapi ditandai perlu Owner.
x = j(ctx.asTerapkanJatah(ctx.asStatusHari({ pulang: '17:01:00' }, { dateKey: '2026-12-25', hariIni: '2026-12-26', sekarang: '2026-12-26 09:00', aturan: ATURAN, pengajuan: null }), 0));
assert.deepEqual([x.koreksi.lewatBatas, x.koreksi.sebab], [true, 'JATAH_HABIS']);

// ---------------------------------------------------------------- validasi form
const vk = (o) => ctx.asValidasiKoreksi(Object.assign({ isiMasuk: true, isiPulang: false, jamMasuk: '08:30', jadwalMasuk: '08:00', jadwalPulang: '17:00', alasanKode: 'LUPA_TAP', saksiId: 's1' }, o));
assert.equal(vk({}), '');
assert.match(vk({ jamMasuk: '' }), /Isi jam masuk/);
assert.match(vk({ jamMasuk: '07:30' }), /di dalam shift \(08:00–17:00\)/, 'tidak boleh di luar shift');
assert.match(vk({ jamMasuk: '17:30' }), /di dalam shift/);
assert.match(vk({ saksiId: '', adaFoto: false }), /foto bukti atau pilih saksi/);
assert.equal(vk({ saksiId: '', adaFoto: true }), '');
assert.match(vk({ alasanKode: 'LAINNYA', alasan: 'ok' }), /minimal 5 huruf/);
assert.match(vk({ isiMasuk: false, isiPulang: true, jamPulang: '07:00', tapMasuk: '08:00' }), /lebih awal dari jam masuk/);
assert.equal(vk({ isiMasuk: false, isiPulang: true, jamPulang: '19:00', tapMasuk: '08:00' }), '', 'batas lembur dicek server');
const vkp = (o) => ctx.asValidasiKonfirmasi(Object.assign({ jam: '17:00', alasanKode: 'HP_MATI', batasPulang: '17:00', tapMasuk: '08:00', sekarang: '17:20' }, o));
assert.equal(vkp({}), '');
assert.match(vkp({ jam: '17:30' }), /maksimal 17:00/);
assert.match(vkp({ jam: '07:59' }), /lebih awal dari tap masuk/);
assert.match(vkp({ jam: '17:00', sekarang: '16:50', batasPulang: '19:00' }), /belum lewat/);
const vl = (o) => ctx.asValidasiLembur(Object.assign({ jam: '20:00', alasan: 'Packing promo 12.12', jadwalPulang: '17:00' }, o));
assert.equal(vl({}), '');
assert.match(vl({ jam: '16:00' }), /setelah jadwal pulang \(17:00\)/);
assert.match(vl({ alasan: 'ok' }), /5–300 huruf/);

// ---------------------------------------------------------------- layar Absensi Saya
const DATA = {
  success: true, bulan: '2026-12', hariIni: '2026-12-26', sekarang: '2026-12-26 17:30', aturan: ATURAN,
  jatah: { maks: 2, terpakai: 1 },
  jadwalHariIni: { shift: 'Shift Pagi', masuk: '08:00', pulang: '17:00', batasPulang: '17:00' },
  pengajuan: [{ id: 'k1', jenis: 'KOREKSI', tanggal: '2026-12-22', jamMasuk: '08:00', jamPulang: null, alasan: 'Lupa tap', adaFoto: true, saksi: null, status: 'DITOLAK', lewatBatas: false, catatan: 'Tidak sesuai CCTV', dibuat: '2026-12-22T05:00:00Z' }],
  lembur: [{ id: 'l1', tanggal: '2026-12-27', sumber: 'ATASAN', dari: 'Sanjaya', rencana: '20:00', disetujui: null, alasan: 'Stok opname', status: 'MENUNGGU_KARYAWAN', dibuat: '2026-12-26T09:00:00Z' }],
  saksi: [{ id: 's1', nama: 'Agus', jabatan: 'Kepala Gudang' }],
};
const MATRIX = { success: true, users: [{ id: 'u1', days: {
  26: { masuk: '08:01:00', jadwalMasuk: '08:00', jadwalPulang: '17:00', shiftName: 'Shift Pagi', rows: [] },
  25: { masuk: '08:00:00', jadwalMasuk: '08:00', jadwalPulang: '17:00', shiftName: 'Shift Pagi', rows: [] },
  24: { masuk: '07:55:00', pulang: '17:02:00', jadwalMasuk: '08:00', jadwalPulang: '17:00', rows: [] },
  22: { masuk: '08:00:00', jadwalMasuk: '08:00', jadwalPulang: '17:00', rows: [] },
  21: { absen: true, absenOtomatis: true, absenSebab: 'TANPA_TAP' },
} }] };
jawab.getAbsensiSaya = DATA;
jawab.getAbsensiMatrixUser = MATRIX;
ctx.loadAbsensiSaya(true);
assert.deepEqual(panggilan.slice(0, 2).map((p) => p[0]), ['getAbsensiSaya', 'getAbsensiMatrixUser']);
// Regresi 20261226e: karyawan HARUS minta kalender dirinya sendiri (userId, bulan),
// bukan getAbsensiMatrix (kalender tim) yang ditolak RLS "Akses jadwal tim ditolak".
assert.deepEqual(panggilan[1][1], ['u1', '2026-12'], 'kalender Absensi Saya pakai userId sendiri + bulan');
assert.ok(!panggilan.some((p) => p[0] === 'getAbsensiMatrix'), 'Absensi Saya tidak boleh memanggil kalender tim getAbsensiMatrix');
const hari = elemen('as-hari-list').innerHTML;
assert.equal((hari.match(/<div class="as-hari( as-hari-merah)?">/g) || []).length, 5, 'hanya hari yang ada catatannya, tidak ada hari depan');
assert.ok(hari.indexOf('Sab, 26 Des') < hari.indexOf('Jum, 25 Des'), 'terbaru di atas');
assert.equal((hari.match(/as-hari-merah/g) || []).length, 4, 'hari bolong merah: 26 (belum tap pulang), 25, 22, 21');
// 17.30 tanggal 26: batas koreksi tanggal 25 (26 Des 12.00) sudah lewat.
assert.match(hari, /Jum, 25 Des[\s\S]*Tanpa tap pulang · setengah hari[\s\S]*bukaFormKoreksi\('2026-12-25'\)[\s\S]*Ajukan koreksi \(perlu Owner\)/);
assert.match(hari, /Sel, 22 Des[\s\S]*setengah hari[\s\S]*Ajukan koreksi \(perlu Owner\)/);
assert.match(hari, /Sen, 21 Des[\s\S]*tidak bisa dikoreksi[\s\S]*>Absen</);
assert.match(elemen('as-hari-ini').innerHTML, /Belum tap pulang[\s\S]*bukaKonfirmasiPulang\(\)[\s\S]*Ajukan lembur/);
assert.match(elemen('as-jatah').innerHTML, /1 dari 2/);
assert.match(elemen('as-lembur-atasan').innerHTML, /Lembur dari Sanjaya[\s\S]*sampai 20:00[\s\S]*Terima/);
assert.match(elemen('as-pengajuan').innerHTML, /Koreksi · Sel, 22 Des[\s\S]*Tidak sesuai CCTV[\s\S]*Ditolak/);
assert.doesNotMatch(elemen('as-pengajuan').innerHTML, /Lembur dari Sanjaya/, 'lembur menunggu jawaban tampil di kartunya sendiri');

// Konfirmasi pulang: form + kiriman (jam, alasan, lokasi).
ctx.navigator.geolocation = { getCurrentPosition: (ok) => ok({ coords: { latitude: -6.2, longitude: 106.8, accuracy: 14.6 } }) };
ctx.bukaKonfirmasiPulang();
assert.equal(elemen('as-sheet').hidden, false);
assert.match(elemen('as-sheet-isi').innerHTML, /Jam pulang \(maks 17:00\)[\s\S]*Lupa tap[\s\S]*Pulang, menunggu verifikasi/);
assert.match(elemen('as-kp-lokasi').textContent, /±15 m/);
elemen('as-kp-jam').value = '17:00';
elemen('as-kp-alasan').value = 'HP_MATI';
jawab.ajukanKonfirmasiPulang = { success: true, msg: 'Pulang 17:00 tercatat, menunggu verifikasi.' };
const RealDate = Date;
ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : ['2026-12-26T17:20:00'])); } static now() { return new RealDate('2026-12-26T17:20:00').getTime(); } };
ctx.kirimKonfirmasiPulang();
ctx.Date = RealDate;
const kp = panggilan.find((p) => p[0] === 'ajukanKonfirmasiPulang');
assert.deepEqual(kp[1], ['17:00', 'HP_MATI', '', -6.2, 106.8, 15, null]);
assert.equal(toast.pop(), 'Pulang 17:00 tercatat, menunggu verifikasi.');
assert.equal(elemen('as-sheet').hidden, true);

// Error dari server ditampilkan apa adanya.
ctx.bukaKonfirmasiPulang();
elemen('as-kp-jam').value = '17:00';
elemen('as-kp-alasan').value = 'HP_MATI';
jawab.ajukanKonfirmasiPulang = { success: false, msg: 'Jam pulang maksimal 17:00 (jadwal pulang atau lembur yang disetujui). Diisi 17:30' };
ctx.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : ['2026-12-26T17:20:00'])); } };
ctx.kirimKonfirmasiPulang();
ctx.Date = RealDate;
assert.match(toast.pop(), /Diisi 17:30/);
ctx.tutupSheetAbsensi();

// Koreksi dengan saksi atasan.
ctx.bukaFormKoreksi('2026-12-25');
assert.match(elemen('as-sheet-isi').innerHTML, /Jam pulang sebenarnya[\s\S]*Agus \(Kepala Gudang\)/);
assert.doesNotMatch(elemen('as-sheet-isi').innerHTML, /id="as-kr-masuk"/, 'tap masuk sudah ada: hanya jam pulang yang diisi');
elemen('as-kr-pulang').value = '17:05';
elemen('as-kr-alasan').value = 'LUPA_TAP';
elemen('as-kr-saksi').value = 's1';
jawab.ajukanKoreksiAbsensi = { success: true, msg: 'Koreksi terkirim, menunggu persetujuan.' };
ctx.kirimKoreksiAbsensi();
assert.deepEqual(panggilan.find((p) => p[0] === 'ajukanKoreksiAbsensi')[1], ['2026-12-25', '', '17:05', 'LUPA_TAP', '', '', 's1']);

// Koreksi lewat batas: peringatan jelas.
ctx.bukaFormKoreksi('2026-12-22');
assert.match(elemen('as-sheet-isi').innerHTML, /lewat batas koreksi \(2026-12-23 12:00 WIB\)[\s\S]*hanya Owner[\s\S]*setengah hari/);
ctx.tutupSheetAbsensi();

// Ajukan lembur.
ctx.bukaFormLembur();
assert.match(elemen('as-sheet-isi').innerHTML, /tap pulang asli<\/b>, maksimal jam yang disetujui/);
elemen('as-lb-tanggal').value = '2026-12-26';
elemen('as-lb-jam').value = '20:00';
elemen('as-lb-alasan').value = 'Packing promo akhir tahun';
jawab.ajukanLembur = { success: true, msg: 'Pengajuan lembur sampai 20:00 terkirim.' };
ctx.kirimLembur();
assert.deepEqual(panggilan.find((p) => p[0] === 'ajukanLembur')[1], ['2026-12-26', '20:00', 'Packing promo akhir tahun']);

// Lembur dari atasan: Terima.
jawab.jawabLemburAtasan = { success: true, msg: 'Lembur diterima, sampai 20:00.' };
ctx.jawabLemburAtasan('l1', true, null);
assert.deepEqual(panggilan.find((p) => p[0] === 'jawabLemburAtasan')[1], ['l1', true, '']);

// Pilihan pengingat (iPhone tidak punya tombol di notifikasi).
ctx.bukaPilihanPengingatPulang();
assert.match(elemen('as-sheet-isi').innerHTML, /Saya sudah pulang[\s\S]*Masih kerja \/ lembur[\s\S]*Tap pulang sekarang/);

// ---------------------------------------------------------------- Persetujuan Absensi
const K = { id: 'c1', nama: 'Dimas', jenis: 'KONFIRMASI_PULANG', tanggal: '2026-12-26', jamPulang: '17:00', tapMasuk: '08:01', tapPulang: null, tapDitolak: 0,
  shift: 'Shift Pagi', jadwalMasuk: '08:00', jadwalPulang: '17:00', alasan: 'HP mati / baterai habis', jarak: 850, akurasi: 15, lewatBatas: false, jatahTerpakai: 2, terkunci: false };
let kartu = ctx.paKartuKoreksi(K, 'Finance');
assert.match(kartu, /Konfirmasi pulang[\s\S]*diajukan <b>pulang 17:00<\/b>[\s\S]*Lokasi saat isi: 850 m dari kantor \(±15 m\)/);
assert.match(kartu, /paPutuskanKoreksi\('c1',true/, 'Finance boleh menyetujui yang tidak lewat batas');
kartu = ctx.paKartuKoreksi(Object.assign({}, K, { lewatBatas: true, sebab: 'JATAH_HABIS' }), 'Finance');
assert.doesNotMatch(kartu, /paPutuskanKoreksi\('c1',true/, 'lewat batas: Finance tidak bisa menyetujui');
assert.match(kartu, /hanya Owner[\s\S]*paPutuskanKoreksi\('c1',false/);
assert.match(ctx.paKartuKoreksi(Object.assign({}, K, { lewatBatas: true, sebab: 'BATAS_WAKTU' }), 'Owner'), /paPutuskanKoreksi\('c1',true/);
assert.match(ctx.paKartuKoreksi(Object.assign({}, K, { terkunci: true }), 'Owner'), /Slip bulan ini sudah terbit/);
assert.match(ctx.paKartuKoreksi(Object.assign({}, K, { jenis: 'KOREKSI', jamPulang: null, jamMasuk: '08:00', buktiFoto: 'supabase://attendance-photos/u1/x.jpg' }), 'Owner'), /Lihat foto bukti/);
assert.match(ctx.paKartuKoreksi(Object.assign({}, K, { jarak: null, lokasiError: 'User denied Geolocation' }), 'Owner'), /Lokasi tidak terbaca: User denied Geolocation/);
assert.equal(ctx.paDurasi('17:00', '20:30'), '3 jam 30 menit');
assert.equal(ctx.paDurasi('17:00', '17:45'), '45 menit');
const L = { id: 'l9', nama: 'Irpan', tanggal: '2026-12-26', sumber: 'KARYAWAN', status: 'MENUNGGU', rencana: '20:00', jadwalPulang: '17:00', alasan: 'Packing', terkunci: false };
assert.match(ctx.paKartuLembur(L), /sampai <b>20:00<\/b> \(jadwal pulang 17:00, 3 jam\)[\s\S]*id="pa-jam-l9" value="20:00"/);
assert.match(ctx.paKartuLembur(Object.assign({}, L, { status: 'MENUNGGU_KARYAWAN', sumber: 'ATASAN' })), /menunggu karyawan menekan Terima/);
assert.doesNotMatch(ctx.paKartuLembur(Object.assign({}, L, { status: 'MENUNGGU_KARYAWAN' })), /paPutuskanLembur/);

jawab.getPersetujuanAbsensi = { success: true, peran: 'Owner', pengajuan: [K], lembur: [L], riwayat: [], karyawan: [{ id: 'u1', nama: 'Dimas', bagian: 'Packing' }] };
ctx.loadPersetujuanAbsensi();
assert.match(elemen('pa-ringkas').innerHTML, /1 konfirmasi\/koreksi dan 1 lembur menunggu/);
elemen('pa-jam-l9').value = '19:30';
jawab.putuskanLemburPengajuan = { success: true, msg: 'Lembur Irpan disetujui sampai 19:30.' };
ctx.paPutuskanLembur('l9', true, null);
assert.deepEqual(panggilan.find((p) => p[0] === 'putuskanLemburPengajuan')[1], ['l9', true, '19:30', ''], 'jam bisa diubah penyetuju');
jawab.putuskanPengajuanAbsensi = { success: true, msg: 'Konfirmasi pulang Dimas ditolak.' };
ctx.paPutuskanKoreksi('c1', false, null);
assert.deepEqual(panggilan.find((p) => p[0] === 'putuskanPengajuanAbsensi')[1], ['c1', false, 'Tidak sesuai jadwal'], 'alasan tolak dikirim');

// ---------------------------------------------------------------- catatan rekap gaji
{
  const c2 = { console, String, Number, JSON, Array, Object, document: { getElementById: elemen, querySelectorAll: () => [] }, gasCall: () => {}, currentUser: { bagian: 'Owner' } };
  c2.window = c2;
  vm.createContext(c2);
  vm.runInContext(baca('../app/js/payroll.js'), c2);
  const html = c2.payrollCatatanAbsensiHtml({
    pengajuan: [{ jenis: 'KONFIRMASI_PULANG', tanggal: '2026-12-03', status: 'DISETUJUI', lewatBatas: false }, { jenis: 'KOREKSI', tanggal: '2026-12-10', status: 'DITOLAK', lewatBatas: true }],
    lembur: [{ tanggal: '2026-12-12', status: 'DISETUJUI', disetujui: '20:00' }],
    setengahHari: [{ tanggal: '2026-12-05', ada: 'MASUK' }, { tanggal: '2026-12-17', ada: 'PULANG' }],
  });
  assert.match(html, /Koreksi\/konfirmasi pulang 2x:<\/b> 3 Des konfirmasi pulang disetujui, 10 Des koreksi ditolak \(lewat batas\)/);
  assert.match(html, /Lembur dari aplikasi:<\/b> 12 Des s\.d\. 20:00/);
  assert.match(html, /Setengah hari 2x \(lewat batas koreksi, gaji belum dipotong\):<\/b> 5 Des hanya tap masuk, 17 Des hanya tap pulang/);
  assert.equal(c2.payrollCatatanAbsensiHtml({ pengajuan: [], lembur: [], setengahHari: [] }), '');
  assert.equal(c2.payrollCatatanAbsensiHtml(undefined), '');
}

// ---------------------------------------------------------------- tautan notifikasi = rute aplikasi
{
  const app = baca('../app/js/app.js');
  const peta = app.match(/var PETA_GOTO = \{([\s\S]*?)\};/)[1];
  const form = app.match(/var GOTO_FORM_ABSENSI = \{([^}]*)\}/)[1];
  const dikenal = new Set([...peta.matchAll(/'?([a-z-]+)'?\s*:/g), ...form.matchAll(/'([a-z-]+)'\s*:/g)].map((m) => m[1]));
  const sumber = [mig082, baca('../supabase/migrations/20261226000081_web_push.sql'), baca('../supabase/migrations/20261226000083_pengingat_pulang.sql'),
    baca('../supabase/functions/kirim-push/push.ts'), baca('../app/manifest.webmanifest')].join('\n');
  const dipakai = [...new Set([...sumber.matchAll(/\/\?goto=([a-z-]+)/g)].map((m) => m[1]))];
  assert.ok(dipakai.length >= 7);
  for (const g of dipakai) assert.ok(dikenal.has(g), 'tautan ?goto=' + g + ' tidak dikenal aplikasi');
  assert.match(app, /bukaGotoAwal\(\);/, 'shortcut/tautan notifikasi benar-benar dijalankan saat Beranda siap');
  assert.match(app, /if \(id === 's-absensi-saya' && typeof loadAbsensiSaya === 'function'\) loadAbsensiSaya\(true\);/);
  assert.match(app, /if \(u\.bagian === 'Owner' \|\| u\.bagian === 'Finance'\)\s*\n\s*menus\.push\(\{id:'s-persetujuan-absensi'/, 'menu persetujuan hanya Owner/Finance');
  const html = baca('../app/index.html');
  for (const id of ['s-absensi-saya', 's-persetujuan-absensi', 'push-banner', 'push-status-card', 'as-sheet']) assert.match(html, new RegExp('id="' + id + '"'), 'elemen ' + id);
  for (const f of ['push', 'absensi-saya', 'persetujuan-absensi']) assert.match(html, new RegExp('<script src="js/' + f + '\\.js\\?v='), 'skrip ' + f);
}

// ---------------------------------------------------------------- migrasi 082 (aturan bisnis kunci)
{
  const m = mig082;
  for (const t of ['attendance_corrections', 'lembur_pengajuan']) {
    assert.match(m, new RegExp(`alter table public\\.${t} enable row level security`), 'RLS ' + t);
    assert.match(m, new RegExp(`revoke all on public\\.${t} from public, anon, authenticated`));
    assert.match(m, new RegExp(`for select to authenticated using \\(user_id = auth\\.uid\\(\\) or public\\.is_payroll_admin\\(\\)\\)`));
    assert.doesNotMatch(m, new RegExp(`grant (insert|update|delete)[^;]*on public\\.${t} to authenticated`), 'tulis hanya lewat RPC: ' + t);
  }
  // Penyetuju = Owner + Finance; lewat batas hanya Owner; tidak boleh menyetujui milik sendiri.
  assert.match(m, /v_pemutus\.bagian not in \('Owner','Finance'\)/);
  assert.match(m, /if c\.lewat_batas and p_setuju and v_pemutus\.bagian <> 'Owner' then/);
  assert.match(m, /Tidak boleh memutuskan pengajuan sendiri/);
  assert.doesNotMatch(m, /Kepala Gudang'\)\s*then[^;]*memutuskan/, 'Kepala Gudang tidak memutuskan');
  // Jatah: semua kecuali DIBATALKAN (yang ditolak ikut dihitung).
  assert.match(m, /where user_id = p_user_id and status <> 'DIBATALKAN'/);
  // Lembur: dari tap pulang asli, maksimal jam disetujui; tidak dobel dengan jalur lama.
  assert.match(m, /v_pulang_efektif := least\(coalesce\(new\.waktu, v_batas\), v_batas\);/);
  assert.match(m, /d\.tipe = 'LEMBUR_PULANG' and d\.is_generated = false\) then\s*\n\s*return null;/);
  assert.match(m, /l\.status in \('MENUNGGU','MENUNGGU_KARYAWAN','DITOLAK'\)\) then\s*\n\s*return null;/);
  // Jalur lama dipertahankan persis (selain penerima kabar Owner + Finance).
  const lama = baca('../supabase/migrations/20261124000070_rapikan_teks_lembur.sql');
  const potong = (src) => src.slice(src.indexOf("v_menit := greatest(0, (coalesce(new.nilai, 0) / 10000) * 30);"), src.indexOf("return null;\nend;"));
  assert.equal(potong(m).replace("bagian in ('Owner','Finance')", "bagian = 'Owner'"), potong(lama), 'jalur lembur lama tidak berubah');
  // Setengah hari hanya ditandai: tidak ada potongan otomatis.
  assert.doesNotMatch(m, /insert into public\.attendance_details[^;]*(POTONGAN|SETENGAH)/i, 'gaji tidak dipotong otomatis');
  assert.match(m, /'setengahHari', coalesce\(\(/);
  // Konfirmasi pulang hanya hari ini; koreksi hanya hari yang ada tap; wajib bukti.
  assert.match(m, /v_tanggal date := \(public\._wib_sekarang\(\)\)::date;/);
  assert.match(m, /Koreksi hanya untuk hari yang punya salah satu tap/);
  assert.match(m, /Wajib lampirkan foto bukti atau pilih saksi atasan/);
  assert.match(m, /Jam masuk harus di dalam shift/);
  // Slip terbit = terkunci.
  assert.equal((m.match(/if public\._slip_terbit\((c|l)\.tanggal\) then/g) || []).length, 2);
  // Finance boleh memutuskan lembur jalur lama (keputusan Ko 26 Des), ditambal dengan aman.
  assert.match(m, /replace\(def, \$s\$bagian = 'Owner' and status = 'AKTIF'\$s\$, \$s\$bagian in \('Owner','Finance'\) and status = 'AKTIF'\$s\$\)/);
  assert.match(m, /if baru = def then raise exception/);
  // Semua RPC karyawan/penyetuju security definer + search_path.
  const fungsi = [...m.matchAll(/create or replace function public\.([a-z_]+)\(/g)].map((x) => x[1]);
  assert.ok(fungsi.length >= 25);
  const blok = m.split('create or replace function public.').slice(1);
  for (const b of blok) {
    const nama = b.slice(0, b.indexOf('('));
    if (['_menit_dari_jam', '_wib_sekarang', '_jam_dari_teks'].includes(nama)) continue; // murni, tanpa akses tabel
    assert.match(b.slice(0, 400), /security definer\s*\nset search_path = public, pg_temp/, 'security definer: ' + nama);
  }
}

console.log('Absensi Saya, konfirmasi pulang, koreksi, lembur, persetujuan, catatan gaji, migrasi 082: ok');
