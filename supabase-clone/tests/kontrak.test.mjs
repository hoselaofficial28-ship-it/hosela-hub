// Test layar Kontrak Karyawan (app/js/kontrak.js) tanpa browser: DOM & server palsu.
// Jalankan: node tests/kontrak.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../app/js/kontrak.js', import.meta.url), 'utf8');
const el = {};
function elemen(id) {
  return el[id] || (el[id] = { id, innerHTML: '', textContent: '', value: '', hidden: true, disabled: false, scrollIntoView() {} });
}
const panggilan = [];
let jawab = {};
const toast = [];
const ctx = {
  console, Date, Math, String, Number, JSON, Array,
  document: { getElementById: elemen },
  gasCall: (aksi, args, ok) => { panggilan.push([aksi, args]); ok(jawab[aksi]); },
  showToast: (m) => toast.push(m),
};
vm.createContext(ctx);
vm.runInContext(src, ctx);
// Objek dari konteks vm punya prototipe lain: bandingkan lewat JSON.
const j = (x) => JSON.parse(JSON.stringify(x));

// Keadaan & ringkasan
assert.deepEqual(j(ctx.kontrakKeadaan(null)), { kelas: 'muted', teks: 'Belum ada data' });
assert.deepEqual(j(ctx.kontrakKeadaan({ kontrak: {}, sisaHari: -3 })), { kelas: 'danger', teks: 'Habis 3 hari lalu' });
assert.deepEqual(j(ctx.kontrakKeadaan({ kontrak: {}, sisaHari: 0 })), { kelas: 'danger', teks: 'Habis hari ini' });
assert.deepEqual(j(ctx.kontrakKeadaan({ kontrak: {}, sisaHari: 14 })), { kelas: 'warn', teks: '14 hari lagi' });
assert.deepEqual(j(ctx.kontrakKeadaan({ kontrak: {}, sisaHari: 15 })), { kelas: 'ok', teks: 'Sisa 15 hari' });
assert.equal(ctx.kontrakRingkas({ kontrak: { status: 'KONTRAK', tanggalSelesai: '2027-06-30' } }), 'Kontrak, habis 30 Jun 2027');
assert.equal(ctx.kontrakTanggal('2026-12-05'), '5 Des 2026');
assert.equal(ctx.kontrakTambahHari('2027-01-31', 1), '2027-02-01');

// Validasi form
const v = (o) => ctx.kontrakValidasiForm(Object.assign({ status: 'KONTRAK', mulai: '2027-01-06', selesai: '2027-07-05', link: '' }, o));
assert.equal(v({}), '');
assert.match(v({ status: 'TETAP' }), /Training atau Kontrak/);
assert.match(v({ selesai: '' }), /wajib diisi/);
assert.match(v({ selesai: '2027-01-01' }), /tidak boleh sebelum/);
assert.match(v({ link: 'drive.google.com/x' }), /https:\/\//);

// Daftar: data dari server, nama di-escape, tombol sesuai data
jawab.getKontrakKaryawan = { success: true, data: [
  { userId: 'u1', nama: 'Rina <b>X</b>', bagian: 'Live', jabatan: 'Host Live', sisaHari: -2,
    kontrak: { id: 'k1', status: 'KONTRAK', tanggalMulai: '2026-01-01', tanggalSelesai: '2026-12-24', link: 'https://drive.google.com/file/d/a', sumber: 'MANUAL' },
    riwayat: [{ id: 'k1', status: 'KONTRAK', tanggalMulai: '2026-01-01', tanggalSelesai: '2026-12-24', link: 'https://drive.google.com/file/d/a' }, { id: 'k0', status: 'TRAINING', tanggalMulai: '2025-10-01', tanggalSelesai: '2025-12-31', link: null }] },
  { userId: 'u2', nama: 'Baru', bagian: 'Packing', jabatan: 'Admin Packing 2', sisaHari: null, kontrak: null, riwayat: [] },
] };
ctx.loadKontrakKaryawan();
const list = elemen('kontrak-list').innerHTML;
assert.match(list, /1 sudah habis/);
assert.match(list, /1 belum ada data/);
assert.match(list, /Rina &lt;b&gt;X&lt;\/b&gt;/, 'nama di-escape');
assert.doesNotMatch(list, /<b>X<\/b>/);
assert.match(list, /Habis 2 hari lalu/);
assert.match(list, /Buka dokumen/);
assert.match(list, /Riwayat \(2\)/);
assert.match(list, />Isi data</, 'karyawan tanpa kontrak: tombol Isi data');
assert.match(list, /href="https:\/\/drive\.google\.com\/file\/d\/a" target="_blank" rel="noopener noreferrer"/);

// Perpanjang: mulai = sehari setelah kontrak terakhir, lalu simpan
ctx.bukaFormKontrak('u1', null);
assert.equal(elemen('kontrak-form').hidden, false);
assert.equal(elemen('kontrak-form-title').textContent, 'Perpanjang — Rina <b>X</b>');
assert.equal(elemen('kontrak-mulai').value, '2026-12-25');
assert.equal(elemen('kontrak-selesai').value, '');
elemen('kontrak-selesai').value = '2027-06-24';
elemen('kontrak-link').value = ' https://drive.google.com/file/d/b ';
jawab.simpanKontrak = { success: true, msg: 'Data kontrak tersimpan', id: 'k2' };
ctx.simpanFormKontrak();
assert.deepEqual(j(panggilan.find((p) => p[0] === 'simpanKontrak')[1]), [null, 'u1', 'KONTRAK', '2026-12-25', '2027-06-24', 'https://drive.google.com/file/d/b', '']);
assert.deepEqual(toast, ['Data kontrak tersimpan']);
assert.equal(elemen('kontrak-form').hidden, true, 'form ditutup dan daftar dimuat ulang');

// Ubah periode lama + server menolak: pesan asli ditampilkan
ctx.bukaFormKontrak('u1', 'k0');
assert.equal(elemen('kontrak-status').value, 'TRAINING');
assert.equal(elemen('kontrak-mulai').value, '2025-10-01');
jawab.simpanKontrak = { success: false, msg: 'Akses ditolak: hanya Owner dan Finance yang boleh mengubah kontrak' };
ctx.simpanFormKontrak();
assert.equal(elemen('kontrak-form-error').textContent, 'Gagal menyimpan: Akses ditolak: hanya Owner dan Finance yang boleh mengubah kontrak');
assert.equal(panggilan.filter((p) => p[0] === 'simpanKontrak').at(-1)[1][0], 'k0', 'ubah = id periode dikirim');

// Loloskan Training lebih cepat: tombol hanya di baris Training; satu panggilan ke server
jawab.getKontrakKaryawan = { success: true, data: [
  { userId: 'u3', nama: 'Training Cepat', bagian: 'Packing', jabatan: 'Admin Packing 1', sisaHari: 40,
    kontrak: { id: 'k3', status: 'TRAINING', tanggalMulai: '2026-11-01', tanggalSelesai: '2027-02-01', link: null, sumber: 'OTOMATIS' },
    riwayat: [{ id: 'k3', status: 'TRAINING', tanggalMulai: '2026-11-01', tanggalSelesai: '2027-02-01', link: null }] },
  { userId: 'u4', nama: 'Sudah Kontrak', bagian: 'Live', jabatan: 'Host Live', sisaHari: 100,
    kontrak: { id: 'k4', status: 'KONTRAK', tanggalMulai: '2026-10-01', tanggalSelesai: '2027-04-05', link: null, sumber: 'MANUAL' },
    riwayat: [{ id: 'k4', status: 'KONTRAK', tanggalMulai: '2026-10-01', tanggalSelesai: '2027-04-05', link: null }] },
] };
ctx.loadKontrakKaryawan();
const daftarLolos = elemen('kontrak-list').innerHTML;
assert.equal((daftarLolos.match(/bukaFormLoloskan\('u3'\)/g) || []).length, 1, 'tombol Loloskan di baris Training');
assert.doesNotMatch(daftarLolos, /bukaFormLoloskan\('u4'\)/, 'tidak ada tombol Loloskan di baris Kontrak');
ctx.bukaFormLoloskan('u4');
assert.equal(elemen('kontrak-form').hidden, true, 'karyawan Kontrak tidak bisa dibuka form Loloskan');
ctx.bukaFormLoloskan('u3');
assert.equal(elemen('kontrak-form').hidden, false);
assert.equal(elemen('kontrak-form-title').textContent, 'Loloskan jadi Kontrak — Training Cepat');
assert.equal(elemen('kontrak-status').value, 'KONTRAK');
assert.equal(elemen('kontrak-status').disabled, true, 'status dikunci ke Kontrak');
assert.equal(elemen('kontrak-mulai').value, ctx.kontrakHariIni(), 'kontrak mulai hari ini (WIB)');
assert.match(elemen('kontrak-form-help').textContent, /Periode Training ditutup sehari sebelum kontrak mulai/);
elemen('kontrak-mulai').value = '2026-11-01';
elemen('kontrak-selesai').value = '2027-05-01';
const nLolos = panggilan.length;
ctx.simpanFormKontrak();
assert.match(elemen('kontrak-form-error').textContent, /harus sesudah tanggal mulai training \(1 Nov 2026\)/);
assert.equal(panggilan.length, nLolos, 'tanggal salah tidak dikirim ke server');
elemen('kontrak-mulai').value = '2026-12-26';
elemen('kontrak-link').value = 'https://drive.google.com/file/d/kontrak-u3';
jawab.loloskanTraining = { success: true, msg: 'Karyawan diloloskan jadi Kontrak', id: 'k5' };
toast.length = 0;
ctx.simpanFormKontrak();
assert.deepEqual(j(panggilan.filter((x) => x[0] === 'loloskanTraining').at(-1)), ['loloskanTraining', ['u3', '2026-12-26', '2027-05-01', 'https://drive.google.com/file/d/kontrak-u3', '']]);
assert.deepEqual(toast, ['Karyawan diloloskan jadi Kontrak']);
// Form biasa sesudahnya kembali normal (status bisa dipilih lagi)
ctx.bukaFormKontrak('u4', 'k4');
assert.equal(elemen('kontrak-status').disabled, false);
assert.match(elemen('kontrak-form-help').textContent, /Perpanjang menambah periode baru/);

// Gagal memuat
jawab.getKontrakKaryawan = { success: false, msg: 'Akses ditolak: data kontrak hanya untuk Owner dan Finance' };
ctx.loadKontrakKaryawan();
assert.match(elemen('kontrak-list').innerHTML, /Gagal memuat data kontrak: Akses ditolak/);

// Sambungan ke aplikasi
const app = fs.readFileSync(new URL('../app/js/app.js', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
const rb = fs.readFileSync(new URL('../app/js/real-backend.js', import.meta.url), 'utf8');
const sw = fs.readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');
assert.match(app, /if \(id === 's-kontrak'\) loadKontrakKaryawan\(\);/);
assert.equal((app.match(/menus\.push\(\{id:'s-kontrak'/g) || []).length, 2, 'menu Kontrak hanya di blok Finance dan Owner');
assert.match(html, /<div class="screen" id="s-kontrak">/);
assert.match(html, /<script src="js\/kontrak\.js\?v=/);
assert.match(rb, /getKontrakKaryawan: async function[\s\S]{0,120}rpc\('get_kontrak_karyawan'\)/);
assert.match(rb, /simpanKontrak: async function[\s\S]{0,200}rpc\('simpan_kontrak'/);
assert.match(sw, /'\.\/js\/kontrak\.js'/);
assert.match(rb, /loloskanTraining: async function[\s\S]{0,200}rpc\('loloskan_training'/);
assert.match(html, /id="kontrak-form-help"/);

// Migrasi: loloskan_training hanya Owner/Finance, satu langkah, tercatat di audit, riwayat Training tidak dihapus
const sql = fs.readFileSync(new URL('../supabase/migrations/20261226000079_kontrak_karyawan.sql', import.meta.url), 'utf8');
const fnLolos = sql.slice(sql.indexOf('create or replace function public.loloskan_training('), sql.indexOf('grant execute on function public.loloskan_training('));
assert.match(fnLolos, /if not public\.is_payroll_admin\(\) then\s+raise exception 'Akses ditolak: hanya Owner dan Finance yang boleh meloloskan training'/);
assert.match(fnLolos, /v_training\.status <> 'TRAINING'/);
assert.match(fnLolos, /p_mulai <= v_training\.tanggal_mulai/);
assert.match(fnLolos, /set tanggal_selesai = least\(tanggal_selesai, p_mulai - 1\)/, 'Training ditutup sehari sebelum kontrak, tidak diperpanjang');
assert.match(fnLolos, /'LOLOSKAN_TRAINING'/);
assert.doesNotMatch(fnLolos, /delete from/i, 'periode Training tidak dihapus');
assert.match(sql, /revoke all on function public\.loloskan_training\(uuid, date, date, text, text\) from public, anon;\ngrant execute on function public\.loloskan_training\(uuid, date, date, text, text\) to authenticated;/);

console.log('Layar Kontrak Karyawan: keadaan, validasi, daftar, perpanjang, ubah, loloskan, error, sambungan, migrasi: ok');
