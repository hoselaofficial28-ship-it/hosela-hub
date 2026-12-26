// ============================================================================
// Absensi Saya (karyawan) — 26 Des 2026, permintaan Ko nomor 3, 4, 5.
// - Daftar hari: hari bolong ditandai merah + tombol "Ajukan koreksi".
// - Konfirmasi pulang (hari ini s.d. 23:59): jam pulang, alasan, lokasi + jam isi.
// - Ajukan lembur (perkiraan selesai + alasan) dan jawab lembur dari atasan.
// Aturan (batas H+1 12:00, jatah 2x/bulan, wajib bukti) dibaca dari server
// (aturan_absensi) dan dicek ulang di server. Status harian memakai data
// kalender yang sama dengan Catatan Kehadiran (getAbsensiMatrix).
// ============================================================================

var _asData = null;      // hasil get_absensi_saya
var _asMatrix = null;    // user kalender bulan terpilih
var _asBulan = '';
var _asFotoBukti = '';
var _asFotoWaktu = '';
var _asLokasi = null;    // { lat, lng, akurasi } | { error }
var _asSheetJenis = '';
var _asTanggalForm = '';
var _asTujuanSetelahMuat = null; // 'konfirmasi' | 'lembur' | 'pengingat'

var AS_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
var AS_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function asEsc(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}

function asTanggalLabel(dateKey) {
  var m = String(dateKey || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(dateKey || '-');
  var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return AS_HARI[d.getUTCDay()] + ', ' + Number(m[3]) + ' ' + AS_BULAN[+m[2] - 1];
}

function asTambahHari(dateKey, n) {
  var p = String(dateKey).split('-');
  return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)).toISOString().slice(0, 10);
}

// "2026-12-25 12:00" untuk tanggal kerja 2026-12-24 (aturan dari server).
function asBatasKoreksi(dateKey, aturan) {
  var hari = (aturan && Number(aturan.batasHari)) || 1;
  var jam = (aturan && aturan.batasJam) || '12:00';
  return asTambahHari(dateKey, hari) + ' ' + jam;
}

// Perbandingan teks "YYYY-MM-DD HH:MM" (format sama = urutan sama).
function asLewat(batas, sekarang) {
  return String(sekarang) >= String(batas);
}

function asMenit(jam) {
  var m = String(jam || '').match(/^(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// Status satu hari untuk karyawan. Murni (tanpa DOM) supaya bisa dites.
// cell = sel kalender (getAbsensiMatrix), ctx = { dateKey, hariIni, sekarang,
// aturan, pengajuan (pengajuan aktif tanggal ini atau null), jatahSisa }
function asStatusHari(cell, ctx) {
  cell = cell || {};
  var masuk = cell.masuk || '', pulang = cell.pulang || '';
  var adaTap = !!(masuk || pulang);
  var adaTapApapun = adaTap || !!(cell.rows && cell.rows.length);
  var hariIni = ctx.dateKey === ctx.hariIni;
  var batas = asBatasKoreksi(ctx.dateKey, ctx.aturan);
  var lewatBatas = asLewat(batas, ctx.sekarang);
  var jadwalPulang = cell.jadwalPulang || '';
  var sudahJamPulang = !hariIni || (asMenit(jadwalPulang) !== null && asMenit(String(ctx.sekarang).slice(11, 16)) >= asMenit(jadwalPulang));
  var aktif = ctx.pengajuan;

  var hasil = { kode: 'LENGKAP', label: 'Hadir lengkap', warna: 'hijau', merah: false, koreksi: null, catatan: '' };
  if (cell.leaveApproved && !adaTap) return { kode: 'IZIN', label: cell.leaveApproved === 'SAKIT' ? 'Sakit disetujui' : 'Izin disetujui', warna: 'biru', merah: false, koreksi: null, catatan: '' };
  if (aktif && aktif.status === 'MENUNGGU') {
    return { kode: 'MENUNGGU', label: aktif.jenis === 'KONFIRMASI_PULANG' ? 'Pulang, menunggu verifikasi' : 'Koreksi menunggu verifikasi', warna: 'kuning', merah: false, koreksi: null,
      catatan: aktif.lewatBatas ? 'Lewat batas: hanya Owner yang bisa menyetujui.' : '' };
  }
  if (cell.absen && !adaTap) {
    // Absen otomatis karena tap ditolak lewat batas: masih bisa koreksi (perlu Owner).
    var bisa = cell.absenSebab === 'TAP_DITOLAK' && adaTapApapun;
    return { kode: 'ABSEN', label: cell.absenSebab === 'TAP_DITOLAK' ? 'Absen (tap ditolak, lewat batas)' : 'Absen', warna: 'merah', merah: true,
      koreksi: bisa ? { isiMasuk: true, isiPulang: true, lewatBatas: true, sebab: 'BATAS_WAKTU' } : null,
      catatan: bisa ? '' : 'Tidak ada tap sama sekali: tidak bisa dikoreksi. Ajukan izin bila memang berhalangan.' };
  }
  if (cell.rejected && !adaTap) {
    return { kode: 'DITOLAK', label: 'Tap ditolak', warna: 'merah', merah: true,
      koreksi: { isiMasuk: true, isiPulang: !hariIni, lewatBatas: lewatBatas, sebab: lewatBatas ? 'BATAS_WAKTU' : null },
      catatan: lewatBatas ? 'Lewat batas koreksi (' + batas + ' WIB): tanpa persetujuan Owner dihitung absen.' : 'Batas koreksi ' + batas + ' WIB; lewat itu dihitung absen.' };
  }
  if (masuk && !pulang) {
    if (hariIni) {
      return { kode: 'BELUM_PULANG', label: sudahJamPulang ? 'Belum tap pulang' : 'Sedang bekerja', warna: sudahJamPulang ? 'merah' : 'biru', merah: sudahJamPulang,
        koreksi: null, konfirmasiPulang: sudahJamPulang, catatan: sudahJamPulang ? 'Lupa tap pulang? Isi Konfirmasi pulang sampai jam 23:59.' : '' };
    }
    return { kode: lewatBatas ? 'SETENGAH_HARI' : 'TANPA_PULANG', label: lewatBatas ? 'Tanpa tap pulang · setengah hari' : 'Tanpa tap pulang', warna: 'merah', merah: true,
      koreksi: { isiMasuk: false, isiPulang: true, lewatBatas: lewatBatas, sebab: lewatBatas ? 'BATAS_WAKTU' : null },
      catatan: lewatBatas ? 'Lewat batas koreksi (' + batas + ' WIB): ditandai setengah hari kecuali Owner menyetujui koreksi.' : 'Batas koreksi ' + batas + ' WIB.' };
  }
  if (pulang && !masuk) {
    return { kode: lewatBatas && !hariIni ? 'SETENGAH_HARI' : 'TANPA_MASUK', label: lewatBatas && !hariIni ? 'Tanpa tap masuk · setengah hari' : 'Tanpa tap masuk', warna: 'merah', merah: true,
      koreksi: { isiMasuk: true, isiPulang: false, lewatBatas: lewatBatas, sebab: lewatBatas ? 'BATAS_WAKTU' : null },
      catatan: lewatBatas ? 'Lewat batas koreksi (' + batas + ' WIB): ditandai setengah hari kecuali Owner menyetujui koreksi.' : 'Batas koreksi ' + batas + ' WIB.' };
  }
  if (cell.izinTelat) hasil = { kode: 'IZIN_TELAT', label: 'Izin datang terlambat', warna: 'biru', merah: false, koreksi: null, catatan: '' };
  else if (cell.telat) hasil = { kode: 'TELAT', label: cell.lembur ? 'Telat dan lembur' : 'Telat', warna: 'kuning', merah: false, koreksi: null, catatan: '' };
  else if (cell.lembur) hasil = { kode: 'LEMBUR', label: 'Lembur', warna: 'ungu', merah: false, koreksi: null, catatan: '' };
  if (aktif && aktif.status === 'DISETUJUI') hasil.catatan = (aktif.jenis === 'KONFIRMASI_PULANG' ? 'Konfirmasi pulang' : 'Koreksi') + ' disetujui.';
  return hasil;
}

// Tandai jatah habis pada usulan koreksi (lewat batas karena jatah).
function asTerapkanJatah(status, jatahSisa) {
  if (status && status.koreksi && !status.koreksi.lewatBatas && jatahSisa <= 0) {
    status.koreksi.lewatBatas = true;
    status.koreksi.sebab = 'JATAH_HABIS';
  }
  return status;
}

// Hari yang ditampilkan: sampai hari ini (bulan berjalan) atau akhir bulan.
function asDaftarHari(user, bulan, hariIni, ctxDasar) {
  var p = String(bulan).split('-');
  var total = new Date(Date.UTC(+p[0], +p[1], 0)).getUTCDate();
  var out = [];
  for (var d = total; d >= 1; d--) {
    var dateKey = bulan + '-' + String(d).padStart(2, '0');
    if (dateKey > hariIni) continue;
    if (user && user.tglMasuk && dateKey < user.tglMasuk) continue;
    var cell = (user && user.days && user.days[d]) || null;
    var minggu = new Date(Date.UTC(+p[0], +p[1] - 1, d)).getUTCDay() === 0;
    var adaIsi = cell && (cell.masuk || cell.pulang || cell.absen || cell.rejected || cell.leaveApproved || cell.lembur || (cell.rows && cell.rows.length));
    var pengajuan = (ctxDasar.pengajuanPerTanggal || {})[dateKey] || null;
    if (!adaIsi && !pengajuan) continue;
    var status = asStatusHari(cell, {
      dateKey: dateKey, hariIni: hariIni, sekarang: ctxDasar.sekarang, aturan: ctxDasar.aturan, pengajuan: pengajuan,
    });
    asTerapkanJatah(status, ctxDasar.jatahSisa);
    out.push({ dateKey: dateKey, minggu: minggu, cell: cell || {}, status: status, pengajuan: pengajuan });
  }
  return out;
}

// Validasi form koreksi sebelum dikirim (server memeriksa ulang).
function asValidasiKoreksi(f) {
  if (f.isiMasuk && !f.jamMasuk) return 'Isi jam masuk.';
  if (f.isiPulang && !f.jamPulang) return 'Isi jam pulang.';
  var jm = asMenit(f.jadwalMasuk), jk = asMenit(f.jadwalPulang);
  if (f.isiMasuk && jm !== null && jk !== null && (asMenit(f.jamMasuk) < jm || asMenit(f.jamMasuk) > jk)) {
    return 'Jam masuk harus di dalam shift (' + f.jadwalMasuk + '–' + f.jadwalPulang + ').';
  }
  // Batas jam pulang (jadwal atau lembur disetujui) dicek server bila tidak diketahui di sini.
  if (f.isiPulang && f.batasPulang && asMenit(f.jamPulang) > asMenit(f.batasPulang)) return 'Jam pulang maksimal ' + f.batasPulang + '.';
  var acuanMasuk = f.isiMasuk ? f.jamMasuk : (f.tapMasuk || f.jadwalMasuk);
  if (f.isiPulang && acuanMasuk && asMenit(f.jamPulang) < asMenit(acuanMasuk)) return 'Jam pulang tidak boleh lebih awal dari jam masuk.';
  if (!f.alasanKode) return 'Pilih alasan.';
  if (f.alasanKode === 'LAINNYA' && String(f.alasan || '').trim().length < 5) return 'Tulis alasannya minimal 5 huruf.';
  if (!f.adaFoto && !f.saksiId) return 'Lampirkan foto bukti atau pilih saksi atasan.';
  return '';
}

function asValidasiKonfirmasi(f) {
  if (!f.jam) return 'Isi jam pulang.';
  if (f.batasPulang && asMenit(f.jam) > asMenit(f.batasPulang)) return 'Jam pulang maksimal ' + f.batasPulang + ' (jadwal atau lembur disetujui).';
  if (f.tapMasuk && asMenit(f.jam) < asMenit(f.tapMasuk)) return 'Jam pulang tidak boleh lebih awal dari tap masuk ' + f.tapMasuk + '.';
  if (f.sekarang && asMenit(f.jam) > asMenit(f.sekarang)) return 'Jam pulang belum lewat (sekarang ' + f.sekarang + ').';
  if (!f.alasanKode) return 'Pilih alasan.';
  if (f.alasanKode === 'LAINNYA' && String(f.alasan || '').trim().length < 5) return 'Tulis alasannya minimal 5 huruf.';
  return '';
}

function asValidasiLembur(f) {
  if (!f.jam) return 'Isi perkiraan jam selesai.';
  if (f.jadwalPulang && asMenit(f.jam) <= asMenit(f.jadwalPulang)) return 'Perkiraan selesai harus setelah jadwal pulang (' + f.jadwalPulang + ').';
  var a = String(f.alasan || '').trim().length;
  if (a < 5 || a > 300) return 'Alasan lembur wajib 5–300 huruf.';
  return '';
}

// ---------------------------------------------------------------------------
// Muat & tampilkan
// ---------------------------------------------------------------------------
function asBulanSekarang() {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}

function asIsiPilihanBulan() {
  var sel = document.getElementById('as-bulan');
  if (!sel || sel.options.length) return;
  var d = new Date();
  for (var i = 0; i < 3; i++) {
    var x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    var key = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0');
    var opt = document.createElement('option');
    opt.value = key;
    opt.textContent = AS_BULAN[x.getMonth()] + ' ' + x.getFullYear();
    sel.appendChild(opt);
  }
}

function loadAbsensiSaya(paksa) {
  if (!currentUser) return;
  asIsiPilihanBulan();
  var sel = document.getElementById('as-bulan');
  var bulan = (sel && sel.value) || asBulanSekarang();
  _asBulan = bulan;
  var daftar = document.getElementById('as-hari-list');
  if (daftar && (paksa || !_asData)) daftar.innerHTML = '<div class="empty-state">Memuat absensi...</div>';
  if (paksa && typeof cacheClearAction === 'function') { cacheClearAction('getAbsensiMatrixUser'); cacheClearAction('getAbsensiCameraToday'); }
  var selesai = 0, galat = '';
  function cek() {
    selesai++;
    if (selesai < 2) return;
    if (galat) { if (daftar) daftar.innerHTML = '<div class="empty-state as-error">' + asEsc(galat) + '</div>'; return; }
    renderAbsensiSaya();
    if (_asTujuanSetelahMuat) { var t = _asTujuanSetelahMuat; _asTujuanSetelahMuat = null; asBukaTujuan(t); }
  }
  gasCall('getAbsensiSaya', [bulan], function (r) {
    if (!r || r.success === false) galat = 'Gagal memuat Absensi Saya: ' + ((r && r.msg) || 'tidak ada balasan');
    else _asData = r;
    cek();
  }, function (e) { galat = 'Gagal memuat Absensi Saya: ' + String((e && e.message) || e || 'koneksi'); cek(); });
  // Karyawan hanya boleh membaca kalender dirinya sendiri (getAbsensiMatrixUser),
  // bukan kalender tim (getAbsensiMatrix) yang ditolak RLS get_employee_schedule_month.
  gasCall('getAbsensiMatrixUser', [currentUser.id, bulan], function (r) {
    if (!r || r.success === false) { galat = galat || ('Gagal memuat kalender: ' + ((r && r.msg) || 'tidak ada balasan')); cek(); return; }
    var users = r.users || [];
    _asMatrix = users.filter(function (u) { return String(u.id) === String(currentUser.id); })[0] || { id: currentUser.id, days: {} };
    cek();
  }, function (e) { galat = galat || ('Gagal memuat kalender: ' + String((e && e.message) || e || 'koneksi')); cek(); });
}

function asPengajuanPerTanggal() {
  var map = {};
  ((_asData && _asData.pengajuan) || []).forEach(function (p) {
    if (p.status !== 'MENUNGGU' && p.status !== 'DISETUJUI') return;
    var k = String(p.tanggal).slice(0, 10);
    if (!map[k]) map[k] = p;
  });
  return map;
}

function asJatahSisa() {
  var j = (_asData && _asData.jatah) || { maks: 2, terpakai: 0 };
  return Math.max(0, Number(j.maks) - Number(j.terpakai));
}

function asSelHariIni() {
  var hariIni = (_asData && _asData.hariIni) || '';
  if (!_asMatrix || !hariIni || hariIni.slice(0, 7) !== _asBulan) return {};
  return (_asMatrix.days && _asMatrix.days[Number(hariIni.slice(8, 10))]) || {};
}

function renderAbsensiSaya() {
  if (!_asData) return;
  var hariIni = String(_asData.hariIni || '').slice(0, 10);
  var sekarang = _asData.sekarang || '';
  var jatah = _asData.jatah || { maks: 2, terpakai: 0 };
  var ctx = { sekarang: sekarang, aturan: _asData.aturan, jatahSisa: asJatahSisa(), pengajuanPerTanggal: asPengajuanPerTanggal() };

  // Kartu hari ini
  var kartu = document.getElementById('as-hari-ini');
  if (kartu) {
    var j = _asData.jadwalHariIni || {};
    var sel = hariIni.slice(0, 7) === _asBulan ? asSelHariIni() : null;
    var st = sel ? asStatusHari(sel, { dateKey: hariIni, hariIni: hariIni, sekarang: sekarang, aturan: _asData.aturan, pengajuan: ctx.pengajuanPerTanggal[hariIni] || null }) : null;
    var masuk = sel && sel.masuk ? String(sel.masuk).slice(0, 5) : '-';
    var pulang = sel && sel.pulang ? String(sel.pulang).slice(0, 5) : '-';
    var lemburHariIni = (_asData.lembur || []).filter(function (l) { return String(l.tanggal).slice(0, 10) === hariIni && (l.status === 'MENUNGGU' || l.status === 'DISETUJUI'); });
    kartu.innerHTML = '<div class="card as-today">' +
      '<div class="card-title"><div class="card-dot"></div>Hari ini · ' + asEsc(asTanggalLabel(hariIni)) + '</div>' +
      '<p class="as-today-jadwal">' + asEsc(j.shift || 'Shift') + ' ' + asEsc(j.masuk || '-') + '–' + asEsc(j.pulang || '-') +
        (j.batasPulang && j.batasPulang !== j.pulang ? ' · lembur disetujui s.d. ' + asEsc(j.batasPulang) : '') + '</p>' +
      '<div class="as-today-tap"><span>Masuk <b>' + asEsc(masuk) + '</b></span><span>Pulang <b>' + asEsc(pulang) + '</b></span>' +
        (st ? '<span class="as-badge as-' + st.warna + '">' + asEsc(st.label) + '</span>' : '') + '</div>' +
      (lemburHariIni.length ? '<p class="field-help">' + lemburHariIni.map(function (l) {
          return 'Lembur ' + (l.status === 'DISETUJUI' ? 'disetujui s.d. ' + asEsc(l.disetujui) : 'diajukan s.d. ' + asEsc(l.rencana) + ' (menunggu)');
        }).join(' · ') + '</p>' : '') +
      (st && st.catatan ? '<p class="field-help">' + asEsc(st.catatan) + '</p>' : '') +
      '<div class="as-today-actions">' +
        (st && st.konfirmasiPulang ? '<button type="button" class="btn btn-primary" onclick="bukaKonfirmasiPulang()">Konfirmasi pulang</button>' : '') +
        (!(sel && sel.pulang) ? '<button type="button" class="btn btn-secondary" onclick="bukaFormLembur()">Ajukan lembur</button>' : '') +
      '</div></div>';
  }

  // Lembur dari atasan yang menunggu jawaban
  var atasan = document.getElementById('as-lembur-atasan');
  if (atasan) {
    var tunggu = (_asData.lembur || []).filter(function (l) { return l.status === 'MENUNGGU_KARYAWAN'; });
    atasan.innerHTML = tunggu.map(function (l) {
      return '<div class="card as-lembur-atasan">' +
        '<b>Lembur dari ' + asEsc(l.dari || 'atasan') + '</b>' +
        '<p>' + asEsc(asTanggalLabel(l.tanggal)) + ' sampai ' + asEsc(l.rencana) + '. ' + asEsc(l.alasan) + '</p>' +
        '<div class="as-today-actions"><button type="button" class="btn btn-primary" onclick="jawabLemburAtasan(\'' + asEsc(l.id) + '\',true,this)">Terima</button>' +
        '<button type="button" class="btn btn-secondary" onclick="jawabLemburAtasan(\'' + asEsc(l.id) + '\',false,this)">Tolak</button></div></div>';
    }).join('');
  }

  var jatahEl = document.getElementById('as-jatah');
  if (jatahEl) {
    var a = _asData.aturan || {};
    jatahEl.innerHTML = '<div class="as-jatah">Jatah koreksi bulan ini: <b>' + asEsc(jatah.terpakai) + ' dari ' + asEsc(jatah.maks) + '</b> terpakai' +
      ' <span>· batas koreksi H+' + asEsc(a.batasHari || 1) + ' jam ' + asEsc(a.batasJam || '12:00') + ' · termasuk konfirmasi pulang</span></div>';
  }

  var daftar = document.getElementById('as-hari-list');
  if (daftar) {
    var hari = asDaftarHari(_asMatrix, _asBulan, hariIni, ctx);
    daftar.innerHTML = hari.length ? hari.map(function (h) {
      var c = h.cell, s = h.status;
      var tombol = '';
      if (s.koreksi) {
        tombol = '<button type="button" class="btn btn-sm ' + (s.koreksi.lewatBatas ? 'btn-secondary' : 'btn-primary') + '" onclick="bukaFormKoreksi(\'' + h.dateKey + '\')">' +
          (s.koreksi.lewatBatas ? 'Ajukan koreksi (perlu Owner)' : 'Ajukan koreksi') + '</button>';
      } else if (s.konfirmasiPulang) {
        tombol = '<button type="button" class="btn btn-sm btn-primary" onclick="bukaKonfirmasiPulang()">Konfirmasi pulang</button>';
      }
      return '<div class="as-hari' + (s.merah ? ' as-hari-merah' : '') + '">' +
        '<div class="as-hari-kiri"><b>' + asEsc(asTanggalLabel(h.dateKey)) + '</b>' +
          '<small>Masuk ' + asEsc(c.masuk ? String(c.masuk).slice(0, 5) : '-') + ' · Pulang ' + asEsc(c.pulang ? String(c.pulang).slice(0, 5) : '-') +
          (c.jadwalMasuk ? ' · jadwal ' + asEsc(c.jadwalMasuk) + '–' + asEsc(c.jadwalPulang) : '') + '</small>' +
          (s.catatan ? '<small class="as-hari-catatan">' + asEsc(s.catatan) + '</small>' : '') + '</div>' +
        '<div class="as-hari-kanan"><span class="as-badge as-' + s.warna + '">' + asEsc(s.label) + '</span>' + tombol + '</div></div>';
    }).join('') : '<div class="empty-state">Belum ada catatan absensi bulan ini.</div>';
  }

  var riwayat = document.getElementById('as-pengajuan');
  if (riwayat) {
    var semua = [];
    (_asData.pengajuan || []).forEach(function (p) { semua.push({ tipe: 'koreksi', d: p }); });
    (_asData.lembur || []).forEach(function (l) { if (l.status !== 'MENUNGGU_KARYAWAN') semua.push({ tipe: 'lembur', d: l }); });
    semua.sort(function (x, y) { return String(y.d.dibuat || '').localeCompare(String(x.d.dibuat || '')); });
    riwayat.innerHTML = '<div class="card"><div class="card-title"><div class="card-dot"></div>Pengajuan saya</div>' +
      (semua.length ? semua.map(asBarisPengajuan).join('') : '<p class="field-help">Belum ada pengajuan bulan ini.</p>') + '</div>';
  }
}

var AS_STATUS_LABEL = { MENUNGGU: 'Menunggu', MENUNGGU_KARYAWAN: 'Menunggu jawabanmu', DISETUJUI: 'Disetujui', DITOLAK: 'Ditolak', DIBATALKAN: 'Dibatalkan' };
var AS_STATUS_WARNA = { MENUNGGU: 'kuning', MENUNGGU_KARYAWAN: 'kuning', DISETUJUI: 'hijau', DITOLAK: 'merah', DIBATALKAN: 'abu' };

function asBarisPengajuan(x) {
  var d = x.d;
  var judul, rinci;
  if (x.tipe === 'lembur') {
    judul = 'Lembur' + (d.sumber === 'ATASAN' ? ' dari ' + (d.dari || 'atasan') : '');
    rinci = 'sampai ' + (d.disetujui || d.rencana) + (d.disetujui && d.disetujui !== d.rencana ? ' (diajukan ' + d.rencana + ')' : '') + ' · ' + (d.alasan || '');
  } else {
    judul = d.jenis === 'KONFIRMASI_PULANG' ? 'Konfirmasi pulang' : 'Koreksi';
    rinci = [d.jamMasuk ? 'masuk ' + d.jamMasuk : '', d.jamPulang ? 'pulang ' + d.jamPulang : ''].filter(Boolean).join(', ') + ' · ' + (d.alasan || '') +
      (d.adaFoto ? ' · foto' : '') + (d.saksi ? ' · saksi ' + d.saksi : '') + (d.lewatBatas ? ' · lewat batas' : '');
  }
  var batal = d.status === 'MENUNGGU'
    ? '<button type="button" class="btn btn-sm btn-secondary" onclick="batalkanPengajuanSaya(\'' + asEsc(x.tipe) + '\',\'' + asEsc(d.id) + '\',this)">Batalkan</button>' : '';
  return '<div class="as-pengajuan">' +
    '<div><b>' + asEsc(judul) + ' · ' + asEsc(asTanggalLabel(d.tanggal)) + '</b><small>' + asEsc(rinci) + '</small>' +
      (d.catatan ? '<small class="as-hari-catatan">Catatan: ' + asEsc(d.catatan) + '</small>' : '') + '</div>' +
    '<div class="as-hari-kanan"><span class="as-badge as-' + (AS_STATUS_WARNA[d.status] || 'abu') + '">' + asEsc(AS_STATUS_LABEL[d.status] || d.status) + '</span>' + batal + '</div></div>';
}

// ---------------------------------------------------------------------------
// Lembar form
// ---------------------------------------------------------------------------
function asBukaSheet(judul, html, jenis) {
  _asSheetJenis = jenis;
  var sheet = document.getElementById('as-sheet');
  document.getElementById('as-sheet-judul').textContent = judul;
  document.getElementById('as-sheet-isi').innerHTML = html;
  if (sheet) sheet.hidden = false;
}

function tutupSheetAbsensi() {
  var sheet = document.getElementById('as-sheet');
  if (sheet) sheet.hidden = true;
  _asSheetJenis = '';
  _asFotoBukti = '';
  _asFotoWaktu = '';
}

function asPilihanAlasan(id) {
  var list = ((_asData && _asData.aturan && _asData.aturan.alasan) || []);
  return '<select class="form-input" id="' + id + '" onchange="asAlasanBerubah(\'' + id + '\')"><option value="">Pilih alasan...</option>' +
    list.map(function (a) { return '<option value="' + asEsc(a.kode) + '">' + asEsc(a.label) + '</option>'; }).join('') + '</select>' +
    '<textarea class="form-input" id="' + id + '-teks" rows="2" maxlength="300" placeholder="Tulis alasannya (wajib bila memilih Lainnya)" hidden></textarea>';
}

function asAlasanBerubah(id) {
  var sel = document.getElementById(id), teks = document.getElementById(id + '-teks');
  if (teks) teks.hidden = !(sel && sel.value);
}

// Jam HP saat ini (WIB di Indonesia); server tetap memeriksa dengan jamnya sendiri.
function asJamSekarang() {
  var d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function bukaKonfirmasiPulang() {
  if (!_asData) { _asTujuanSetelahMuat = 'konfirmasi'; goTo('s-absensi-saya'); return; }
  var hariIni = String(_asData.hariIni).slice(0, 10);
  var sel = asSelHariIni();
  if (!sel.masuk) { showToast('Belum ada tap masuk hari ini. Pakai Ajukan koreksi.'); return; }
  if (sel.pulang) { showToast('Tap pulang hari ini sudah tercatat.'); return; }
  var j = _asData.jadwalHariIni || {};
  var batas = j.batasPulang || j.pulang || '18:00';
  var sekarang = asJamSekarang();
  var usul = asMenit(sekarang) < asMenit(batas) ? sekarang : batas;
  _asLokasi = null;
  asBukaSheet('Konfirmasi pulang', '' +
    '<p class="field-help">' + asEsc(asTanggalLabel(hariIni)) + ' · ' + asEsc(j.shift || 'Shift') + ' ' + asEsc(j.masuk) + '–' + asEsc(j.pulang) +
      ' · tap masuk ' + asEsc(String(sel.masuk).slice(0, 5)) + '. Hanya untuk hari ini sampai jam 23:59.</p>' +
    '<label class="form-label" for="as-kp-jam">Jam pulang (maks ' + asEsc(batas) + ')</label>' +
    '<input type="time" class="form-input" id="as-kp-jam" value="' + asEsc(usul) + '" max="' + asEsc(batas) + '">' +
    '<label class="form-label" for="as-kp-alasan">Alasan tidak tap pulang</label>' + asPilihanAlasan('as-kp-alasan') +
    '<p class="field-help" id="as-kp-lokasi">Membaca lokasi saat ini...</p>' +
    '<p class="field-help">Status setelah dikirim: <b>Pulang, menunggu verifikasi</b> Owner/Finance. Memakai 1 jatah koreksi (' +
      asEsc(_asData.jatah.terpakai) + '/' + asEsc(_asData.jatah.maks) + ' terpakai).</p>' +
    '<button type="button" class="btn btn-primary" id="as-kp-kirim" onclick="kirimKonfirmasiPulang()">Kirim konfirmasi pulang</button>', 'konfirmasi');
  asBacaLokasi('as-kp-lokasi');
}

function asBacaLokasi(elId) {
  var el = document.getElementById(elId);
  if (!navigator.geolocation) { _asLokasi = { error: 'HP tidak mendukung lokasi' }; if (el) el.textContent = 'Lokasi tidak tersedia di HP ini (tetap bisa dikirim).'; return; }
  navigator.geolocation.getCurrentPosition(function (pos) {
    _asLokasi = { lat: pos.coords.latitude, lng: pos.coords.longitude, akurasi: Math.round(pos.coords.accuracy || 0) };
    if (el) el.textContent = 'Lokasi terbaca (±' + _asLokasi.akurasi + ' m). Lokasi dan jam isi ikut tersimpan.';
  }, function (err) {
    _asLokasi = { error: (err && err.message) || 'Lokasi ditolak' };
    if (el) el.innerHTML = 'Lokasi tidak terbaca: ' + asEsc(_asLokasi.error) + '. <button type="button" class="btn btn-sm btn-secondary" onclick="asBacaLokasi(\'' + elId + '\')">Coba lagi</button>';
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
}

function kirimKonfirmasiPulang() {
  var j = (_asData && _asData.jadwalHariIni) || {};
  var sel = asSelHariIni();
  var f = {
    jam: (document.getElementById('as-kp-jam') || {}).value || '',
    alasanKode: (document.getElementById('as-kp-alasan') || {}).value || '',
    alasan: (document.getElementById('as-kp-alasan-teks') || {}).value || '',
    batasPulang: j.batasPulang || j.pulang, tapMasuk: sel.masuk ? String(sel.masuk).slice(0, 5) : '', sekarang: asJamSekarang(),
  };
  var salah = asValidasiKonfirmasi(f);
  if (salah) { showToast(salah); return; }
  var btn = document.getElementById('as-kp-kirim');
  if (btn) { btn.disabled = true; btn.textContent = 'Mengirim...'; }
  var lok = _asLokasi || { error: 'Lokasi belum terbaca saat dikirim' };
  gasCall('ajukanKonfirmasiPulang', [f.jam, f.alasanKode, f.alasan, lok.lat == null ? null : lok.lat, lok.lng == null ? null : lok.lng, lok.akurasi == null ? null : lok.akurasi, lok.error || null], function (r) {
    if (btn) { btn.disabled = false; btn.textContent = 'Kirim konfirmasi pulang'; }
    if (!r || r.success === false) { showToast((r && r.msg) || 'Gagal mengirim konfirmasi pulang'); return; }
    showToast(r.msg || 'Konfirmasi pulang terkirim');
    tutupSheetAbsensi();
    loadAbsensiSaya(true);
  }, function (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Kirim konfirmasi pulang'; }
    showToast('Gagal mengirim: ' + String((e && e.message) || e || 'koneksi'));
  });
}

function bukaFormKoreksi(dateKey) {
  if (!_asData || !_asMatrix) return;
  _asTanggalForm = dateKey;
  _asFotoBukti = '';
  _asFotoWaktu = '';
  var cell = (_asMatrix.days && _asMatrix.days[Number(dateKey.slice(8, 10))]) || {};
  var hariIni = String(_asData.hariIni).slice(0, 10);
  var st = asTerapkanJatah(asStatusHari(cell, { dateKey: dateKey, hariIni: hariIni, sekarang: _asData.sekarang, aturan: _asData.aturan, pengajuan: null }), asJatahSisa());
  if (!st.koreksi) { showToast('Tanggal ini tidak bisa dikoreksi.'); return; }
  var k = st.koreksi;
  var ditolak = (cell.rows || []).filter(function (x) { return x.status !== 'DITERIMA'; })
    .map(function (x) { return x.tipe.toLowerCase() + ' ' + String(x.jam || '').slice(0, 5) + (x.catatan ? ' (' + x.catatan + ')' : ''); });
  var saksi = (_asData.saksi || []);
  asBukaSheet('Ajukan koreksi · ' + asTanggalLabel(dateKey), '' +
    '<p class="field-help">' + asEsc(cell.shiftName || 'Shift') + ' ' + asEsc(cell.jadwalMasuk || '-') + '–' + asEsc(cell.jadwalPulang || '-') +
      ' · tap diterima: masuk ' + asEsc(cell.masuk ? String(cell.masuk).slice(0, 5) : '-') + ', pulang ' + asEsc(cell.pulang ? String(cell.pulang).slice(0, 5) : '-') +
      (ditolak.length ? ' · tap ditolak: ' + asEsc(ditolak.join('; ')) : '') + '</p>' +
    (k.lewatBatas ? '<p class="as-peringatan">' + (k.sebab === 'JATAH_HABIS' ? 'Jatah koreksi bulan ini sudah habis.' : 'Sudah lewat batas koreksi (' + asEsc(asBatasKoreksi(dateKey, _asData.aturan)) + ' WIB).') +
      ' Pengajuan tetap terkirim tetapi hanya Owner yang bisa menyetujui. Tanpa persetujuan, hari ini ditandai setengah hari.</p>' : '') +
    (k.isiMasuk ? '<label class="form-label" for="as-kr-masuk">Jam masuk sebenarnya (dalam shift)</label><input type="time" class="form-input" id="as-kr-masuk" min="' + asEsc(cell.jadwalMasuk || '') + '" max="' + asEsc(cell.jadwalPulang || '') + '">' : '') +
    (k.isiPulang ? '<label class="form-label" for="as-kr-pulang">Jam pulang sebenarnya (maks jadwal ' + asEsc(cell.jadwalPulang || '-') + ' atau lembur disetujui)</label><input type="time" class="form-input" id="as-kr-pulang">' : '') +
    '<label class="form-label" for="as-kr-alasan">Alasan</label>' + asPilihanAlasan('as-kr-alasan') +
    '<div class="as-bukti"><b>Bukti (pilih salah satu)</b>' +
      '<label class="form-label" for="as-kr-foto">Foto bukti</label><input type="file" accept="image/*" capture="environment" class="form-input" id="as-kr-foto" onchange="asPilihFotoBukti(this)">' +
      '<img id="as-kr-foto-preview" alt="Pratinjau foto bukti" hidden><p class="field-help" id="as-kr-foto-status" hidden></p>' +
      '<label class="form-label" for="as-kr-saksi">atau saksi atasan</label><select class="form-input" id="as-kr-saksi"><option value="">Tanpa saksi</option>' +
      saksi.map(function (s) { return '<option value="' + asEsc(s.id) + '">' + asEsc(s.nama) + ' (' + asEsc(s.jabatan) + ')</option>'; }).join('') + '</select></div>' +
    '<p class="field-help">Memakai 1 jatah koreksi (' + asEsc(_asData.jatah.terpakai) + '/' + asEsc(_asData.jatah.maks) + ' terpakai). Semua koreksi tercatat dan tampil di rekap gaji.</p>' +
    '<button type="button" class="btn btn-primary" id="as-kr-kirim" onclick="kirimKoreksiAbsensi()">Kirim koreksi</button>', 'koreksi');
  _asSheetKoreksi = { k: k, cell: cell };
}
var _asSheetKoreksi = null;

function asPilihFotoBukti(input) {
  var file = input && input.files && input.files[0];
  var preview = document.getElementById('as-kr-foto-preview');
  var status = document.getElementById('as-kr-foto-status');
  _asFotoBukti = '';
  if (!file) { if (preview) preview.hidden = true; if (status) status.hidden = true; return; }
  if (!/^image\//i.test(file.type || '')) { showToast('Pilih file gambar'); input.value = ''; return; }
  if (status) { status.hidden = false; status.textContent = 'Mengompres foto...'; }
  var reader = new FileReader();
  reader.onerror = function () { if (status) status.textContent = 'Foto tidak dapat dibaca.'; };
  reader.onload = function () {
    var img = new Image();
    img.onerror = function () { if (status) status.textContent = 'Format foto tidak didukung.'; };
    img.onload = function () {
      var canvas = document.createElement('canvas');
      var scale = Math.min(1, 1400 / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      var data = encodeIzinPhoto(canvas);
      var bytes = attendanceDataUrlByteLength(data);
      if (!data || bytes > 180 * 1024) { if (status) status.textContent = 'Foto belum dapat diperkecil. Coba foto ulang.'; input.value = ''; return; }
      _asFotoBukti = data;
      _asFotoWaktu = new Date().toISOString();
      if (preview) { preview.src = data; preview.hidden = false; }
      if (status) status.textContent = 'Foto siap (' + Math.round(bytes / 1024) + ' KB).';
    };
    img.src = String(reader.result || '');
  };
  reader.readAsDataURL(file);
}

function kirimKoreksiAbsensi() {
  if (!_asSheetKoreksi) return;
  var k = _asSheetKoreksi.k, cell = _asSheetKoreksi.cell;
  var f = {
    isiMasuk: k.isiMasuk, isiPulang: k.isiPulang,
    jamMasuk: (document.getElementById('as-kr-masuk') || {}).value || '',
    jamPulang: (document.getElementById('as-kr-pulang') || {}).value || '',
    jadwalMasuk: cell.jadwalMasuk || '', jadwalPulang: cell.jadwalPulang || '', tapMasuk: cell.masuk ? String(cell.masuk).slice(0, 5) : '',
    alasanKode: (document.getElementById('as-kr-alasan') || {}).value || '',
    alasan: (document.getElementById('as-kr-alasan-teks') || {}).value || '',
    adaFoto: !!_asFotoBukti, saksiId: (document.getElementById('as-kr-saksi') || {}).value || '',
  };
  var salah = asValidasiKoreksi(f);
  if (salah) { showToast(salah); return; }
  var btn = document.getElementById('as-kr-kirim');
  if (btn) { btn.disabled = true; btn.textContent = 'Mengirim...'; }
  function kirim(fotoLocator) {
    gasCall('ajukanKoreksiAbsensi', [_asTanggalForm, f.isiMasuk ? f.jamMasuk : '', f.isiPulang ? f.jamPulang : '', f.alasanKode, f.alasan, fotoLocator || '', f.saksiId || ''], function (r) {
      if (btn) { btn.disabled = false; btn.textContent = 'Kirim koreksi'; }
      if (!r || r.success === false) { showToast((r && r.msg) || 'Gagal mengirim koreksi'); return; }
      showToast(r.msg || 'Koreksi terkirim');
      tutupSheetAbsensi();
      loadAbsensiSaya(true);
    }, function (e) {
      if (btn) { btn.disabled = false; btn.textContent = 'Kirim koreksi'; }
      showToast('Gagal mengirim: ' + String((e && e.message) || e || 'koneksi'));
    });
  }
  if (!_asFotoBukti) { kirim(''); return; }
  var uploadId = (window.crypto && typeof window.crypto.randomUUID === 'function') ? window.crypto.randomUUID() : String(Date.now());
  photoStorageUpload({ userId: currentUser.id, eventId: uploadId, tipe: 'KOREKSI', dataUrl: _asFotoBukti, takenAt: _asFotoWaktu || new Date().toISOString() }, function (err, up) {
    if (err || !up || !up.path) {
      if (btn) { btn.disabled = false; btn.textContent = 'Kirim koreksi'; }
      showToast((err && err.message) || 'Gagal menyimpan foto bukti');
      return;
    }
    kirim('supabase://attendance-photos/' + up.path);
  });
}

function bukaFormLembur(tanggal) {
  if (!_asData) { _asTujuanSetelahMuat = 'lembur'; goTo('s-absensi-saya'); return; }
  var hariIni = String(_asData.hariIni).slice(0, 10);
  var j = _asData.jadwalHariIni || {};
  var pilihan = '';
  for (var i = 0; i <= 7; i++) {
    var k = asTambahHari(hariIni, i);
    pilihan += '<option value="' + k + '"' + (k === (tanggal || hariIni) ? ' selected' : '') + '>' + asEsc(asTanggalLabel(k)) + (i === 0 ? ' (hari ini)' : '') + '</option>';
  }
  asBukaSheet('Ajukan lembur', '' +
    '<label class="form-label" for="as-lb-tanggal">Tanggal</label><select class="form-input" id="as-lb-tanggal">' + pilihan + '</select>' +
    '<label class="form-label" for="as-lb-jam">Perkiraan selesai (jadwal pulang hari ini ' + asEsc(j.pulang || '-') + ')</label>' +
    '<input type="time" class="form-input" id="as-lb-jam">' +
    '<label class="form-label" for="as-lb-alasan">Alasan lembur</label><textarea class="form-input" id="as-lb-alasan" rows="3" maxlength="300" placeholder="Contoh: packing pesanan promo 12.12 belum selesai"></textarea>' +
    '<p class="field-help">Lembur dihitung dari <b>tap pulang asli</b>, maksimal jam yang disetujui Owner/Finance. ' +
      'Dihitung bila minimal 60 menit setelah jadwal pulang, per 30 menit. Pengingat tap pulang dimundurkan ke jam selesai ini.</p>' +
    '<button type="button" class="btn btn-primary" id="as-lb-kirim" onclick="kirimLembur()">Ajukan lembur</button>', 'lembur');
}

function kirimLembur() {
  var tgl = (document.getElementById('as-lb-tanggal') || {}).value || '';
  var j = (_asData && _asData.jadwalHariIni) || {};
  var f = { jam: (document.getElementById('as-lb-jam') || {}).value || '', alasan: (document.getElementById('as-lb-alasan') || {}).value || '',
            jadwalPulang: tgl === String(_asData.hariIni).slice(0, 10) ? j.pulang : '' };
  var salah = asValidasiLembur(f);
  if (salah) { showToast(salah); return; }
  var btn = document.getElementById('as-lb-kirim');
  if (btn) { btn.disabled = true; btn.textContent = 'Mengirim...'; }
  gasCall('ajukanLembur', [tgl, f.jam, f.alasan], function (r) {
    if (btn) { btn.disabled = false; btn.textContent = 'Ajukan lembur'; }
    if (!r || r.success === false) { showToast((r && r.msg) || 'Gagal mengajukan lembur'); return; }
    showToast(r.msg || 'Pengajuan lembur terkirim');
    tutupSheetAbsensi();
    loadAbsensiSaya(true);
  }, function (e) {
    if (btn) { btn.disabled = false; btn.textContent = 'Ajukan lembur'; }
    showToast('Gagal mengirim: ' + String((e && e.message) || e || 'koneksi'));
  });
}

// iPhone tidak menampilkan tombol di notifikasi: pilihannya muncul di sini.
function bukaPilihanPengingatPulang() {
  if (!_asData) { _asTujuanSetelahMuat = 'pengingat'; goTo('s-absensi-saya'); return; }
  var sel = asSelHariIni();
  if (sel.pulang) { showToast('Tap pulang hari ini sudah tercatat.'); return; }
  asBukaSheet('Belum ada tap pulang', '' +
    '<p>Jam pulang sudah lewat dan belum ada tap pulang hari ini. Pilih yang sesuai:</p>' +
    '<div class="as-pilihan">' +
      '<button type="button" class="btn btn-primary" onclick="bukaKonfirmasiPulang()">Saya sudah pulang</button>' +
      '<button type="button" class="btn btn-secondary" onclick="bukaFormLembur()">Masih kerja / lembur</button>' +
      '<button type="button" class="btn btn-secondary" onclick="tutupSheetAbsensi();goTo(\'s-absensi-camera\')">Tap pulang sekarang</button>' +
    '</div>', 'pengingat');
}

function asBukaTujuan(t) {
  if (t === 'konfirmasi') bukaKonfirmasiPulang();
  else if (t === 'lembur') bukaFormLembur();
  else if (t === 'pengingat') bukaPilihanPengingatPulang();
}

// Dipanggil dari tautan notifikasi (?goto=...): buka layar lalu form-nya.
function bukaAbsensiSayaDengan(tujuan, tgl) {
  var hariIni = new Date();
  var kunci = hariIni.getFullYear() + '-' + String(hariIni.getMonth() + 1).padStart(2, '0') + '-' + String(hariIni.getDate()).padStart(2, '0');
  if (tgl && tgl !== kunci && (tujuan === 'konfirmasi' || tujuan === 'pengingat')) {
    showToast('Pengingat itu untuk ' + asTanggalLabel(tgl) + '. Konfirmasi pulang hanya hari itu; pakai Ajukan koreksi di Absensi Saya.');
    tujuan = null;
  }
  _asData = null;
  _asTujuanSetelahMuat = tujuan || null;
  goTo('s-absensi-saya');
}

function jawabLemburAtasan(id, terima, btn) {
  var alasan = '';
  if (!terima) {
    alasan = window.prompt('Alasan menolak lembur ini (minimal 5 huruf):', '') || '';
    if (alasan.trim().length < 5) { showToast('Alasan menolak minimal 5 huruf.'); return; }
  }
  if (btn) btn.disabled = true;
  gasCall('jawabLemburAtasan', [id, !!terima, alasan], function (r) {
    if (btn) btn.disabled = false;
    if (!r || r.success === false) { showToast((r && r.msg) || 'Gagal menjawab lembur'); return; }
    showToast(r.msg || 'Tersimpan');
    loadAbsensiSaya(true);
  }, function (e) { if (btn) btn.disabled = false; showToast('Gagal: ' + String((e && e.message) || e || 'koneksi')); });
}

function batalkanPengajuanSaya(tipe, id, btn) {
  if (!window.confirm('Batalkan pengajuan ini? Jatah koreksi tidak terpakai.')) return;
  if (btn) btn.disabled = true;
  var selesai = function (r) {
    if (btn) btn.disabled = false;
    if (!r || r.success === false) { showToast((r && r.msg) || 'Gagal membatalkan'); return; }
    showToast(r.msg || 'Dibatalkan');
    loadAbsensiSaya(true);
  };
  var gagal = function (e) { if (btn) btn.disabled = false; showToast('Gagal: ' + String((e && e.message) || e || 'koneksi')); };
  if (tipe === 'lembur') gasCall('batalkanLemburPengajuan', [id], selesai, gagal);
  else gasCall('batalkanPengajuanAbsensi', [id], selesai, gagal);
}
