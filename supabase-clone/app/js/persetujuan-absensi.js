// ============================================================================
// Persetujuan Absensi (Owner + Finance) — 26 Des 2026, keputusan Ko: yang
// menyetujui konfirmasi pulang, koreksi, dan lembur hanya Ko dan Desi.
// - Konfirmasi pulang & koreksi: Setujui / Tolak (alasan wajib bila tolak).
//   Pengajuan lewat batas hanya bisa disetujui Owner.
// - Lembur: Setujui (boleh ubah jam selesai) / Tolak.
// - Buat lembur untuk karyawan: karyawan menekan Terima di Absensi Saya.
// ============================================================================

var _paData = null;

function paEsc(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}

function paTanggal(t) {
  return typeof asTanggalLabel === 'function' ? asTanggalLabel(t) : String(t || '');
}

function paMenit(jam) {
  var m = String(jam || '').match(/^(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// "3 jam 30 menit" dari selisih jam pulang ke jam selesai (untuk dibaca cepat).
function paDurasi(dari, sampai) {
  var a = paMenit(dari), b = paMenit(sampai);
  if (a === null || b === null || b <= a) return '';
  var m = b - a, j = Math.floor(m / 60), s = m % 60;
  return (j ? j + ' jam' : '') + (j && s ? ' ' : '') + (s ? s + ' menit' : '');
}

// Kartu satu pengajuan koreksi/konfirmasi pulang. Murni (dites di Node).
function paKartuKoreksi(p, peran) {
  var jenis = p.jenis === 'KONFIRMASI_PULANG' ? 'Konfirmasi pulang' : 'Koreksi';
  var diajukan = [p.jamMasuk ? 'masuk ' + p.jamMasuk : '', p.jamPulang ? 'pulang ' + p.jamPulang : ''].filter(Boolean).join(', ');
  var lokasi = p.jenis === 'KONFIRMASI_PULANG'
    ? (p.jarak != null ? 'Lokasi saat isi: ' + p.jarak + ' m dari kantor' + (p.akurasi ? ' (±' + p.akurasi + ' m)' : '') : 'Lokasi tidak terbaca: ' + (p.lokasiError || '-'))
    : '';
  var bukti = p.buktiFoto
    ? '<button type="button" class="btn btn-sm btn-secondary" onclick="openIzinPhoto(\'' + paEsc(p.buktiFoto) + '\')">Lihat foto bukti</button>'
    : (p.saksi ? 'Saksi: <b>' + paEsc(p.saksi) + '</b>' : '');
  var hanyaOwner = p.lewatBatas && peran !== 'Owner';
  var aksi = p.terkunci
    ? '<span class="pa-kunci">Slip bulan ini sudah terbit; batalkan penerbitan untuk memutuskan.</span>'
    : '<div class="pa-aksi">' +
        (hanyaOwner ? '<span class="pa-kunci">Lewat batas: hanya Owner yang bisa menyetujui.</span>'
                    : '<button type="button" class="btn btn-primary btn-sm" onclick="paPutuskanKoreksi(\'' + paEsc(p.id) + '\',true,this)">Setujui</button>') +
        '<button type="button" class="btn btn-secondary btn-sm" onclick="paPutuskanKoreksi(\'' + paEsc(p.id) + '\',false,this)">Tolak</button>' +
      '</div>';
  return '<div class="pa-item' + (p.lewatBatas ? ' pa-lewat' : '') + '">' +
    '<div class="pa-item-head"><b>' + paEsc(p.nama) + '</b><span class="as-badge as-kuning">' + paEsc(jenis) + '</span></div>' +
    '<p>' + paEsc(paTanggal(p.tanggal)) + ' · diajukan <b>' + paEsc(diajukan) + '</b> · ' + paEsc(p.alasan) + (p.alasanTeks ? ': ' + paEsc(p.alasanTeks) : '') + '</p>' +
    '<p class="field-help">Tap asli: masuk ' + paEsc(p.tapMasuk || '-') + ', pulang ' + paEsc(p.tapPulang || '-') +
      (Number(p.tapDitolak) ? ' · ' + paEsc(p.tapDitolak) + ' tap ditolak' : '') +
      ' · ' + paEsc(p.shift || 'Shift') + ' ' + paEsc(p.jadwalMasuk || '-') + '–' + paEsc(p.jadwalPulang || '-') +
      ' · jatah ' + paEsc(p.jatahTerpakai) + ' terpakai</p>' +
    (lokasi ? '<p class="field-help">' + paEsc(lokasi) + '</p>' : '') +
    (bukti ? '<p class="field-help">' + bukti + '</p>' : '') +
    (p.lewatBatas ? '<p class="as-peringatan">Lewat batas (' + (p.sebab === 'JATAH_HABIS' ? 'jatah 2x bulan ini habis' : 'lewat H+1 jam 12:00') +
      '). Bila tidak disetujui, hari itu ditandai setengah hari.</p>' : '') +
    aksi + '</div>';
}

function paKartuLembur(l) {
  var durasi = paDurasi(l.jadwalPulang, l.rencana);
  var info = paEsc(paTanggal(l.tanggal)) + ' · sampai <b>' + paEsc(l.rencana) + '</b>' +
    (l.jadwalPulang ? ' (jadwal pulang ' + paEsc(l.jadwalPulang) + (durasi ? ', ' + paEsc(durasi) : '') + ')' : '') +
    (l.disetujuiSebelumnya ? ' · perpanjangan dari ' + paEsc(l.disetujuiSebelumnya) : '');
  var aksi;
  if (l.status === 'MENUNGGU_KARYAWAN') aksi = '<span class="pa-kunci">Dibuat atasan, menunggu karyawan menekan Terima.</span>';
  else if (l.terkunci) aksi = '<span class="pa-kunci">Slip bulan ini sudah terbit.</span>';
  else aksi = '<div class="pa-aksi"><label class="pa-jam">Jam selesai <input type="time" class="form-input" id="pa-jam-' + paEsc(l.id) + '" value="' + paEsc(l.rencana) + '"></label>' +
    '<button type="button" class="btn btn-primary btn-sm" onclick="paPutuskanLembur(\'' + paEsc(l.id) + '\',true,this)">Setujui</button>' +
    '<button type="button" class="btn btn-secondary btn-sm" onclick="paPutuskanLembur(\'' + paEsc(l.id) + '\',false,this)">Tolak</button></div>';
  return '<div class="pa-item"><div class="pa-item-head"><b>' + paEsc(l.nama) + '</b><span class="as-badge as-ungu">Lembur' +
    (l.sumber === 'ATASAN' ? ' dari atasan' : '') + '</span></div>' +
    '<p>' + info + '</p><p class="field-help">Alasan: ' + paEsc(l.alasan) + '. Dihitung dari tap pulang asli, maksimal jam yang disetujui.</p>' + aksi + '</div>';
}

function loadPersetujuanAbsensi() {
  var el = document.getElementById('pa-koreksi');
  if (el) el.innerHTML = '<div class="field-help">Memuat...</div>';
  gasCall('getPersetujuanAbsensi', [], function (r) {
    if (!r || r.success === false) {
      var pesan = 'Gagal memuat persetujuan: ' + ((r && r.msg) || 'tidak ada balasan');
      if (el) el.innerHTML = '<div class="empty-state as-error">' + paEsc(pesan) + '</div>';
      return;
    }
    _paData = r;
    renderPersetujuanAbsensi();
  }, function (e) {
    if (el) el.innerHTML = '<div class="empty-state as-error">Gagal memuat: ' + paEsc(String((e && e.message) || e || 'koneksi')) + '</div>';
  });
}

function renderPersetujuanAbsensi() {
  var d = _paData || {};
  var koreksi = d.pengajuan || [], lembur = d.lembur || [], riwayat = d.riwayat || [];
  var ringkas = document.getElementById('pa-ringkas');
  if (ringkas) ringkas.innerHTML = '<p class="overtime-review-summary">' + koreksi.length + ' konfirmasi/koreksi dan ' +
    lembur.filter(function (l) { return l.status === 'MENUNGGU'; }).length + ' lembur menunggu keputusan.</p>';
  var el = document.getElementById('pa-koreksi');
  if (el) el.innerHTML = koreksi.length ? koreksi.map(function (p) { return paKartuKoreksi(p, d.peran); }).join('') : '<p class="field-help">Tidak ada konfirmasi pulang / koreksi yang menunggu.</p>';
  var lb = document.getElementById('pa-lembur');
  if (lb) lb.innerHTML = lembur.length ? lembur.map(paKartuLembur).join('') : '<p class="field-help">Tidak ada pengajuan lembur yang menunggu.</p>';
  var rw = document.getElementById('pa-riwayat');
  if (rw) rw.innerHTML = riwayat.length ? riwayat.map(function (x) {
    var jenis = x.jenis === 'LEMBUR' ? 'Lembur' + (x.jam ? ' s.d. ' + x.jam : '') : (x.jenis === 'KONFIRMASI_PULANG' ? 'Konfirmasi pulang' : 'Koreksi');
    return '<div class="pa-riwayat"><span>' + paEsc(x.nama) + ' · ' + paEsc(jenis) + ' · ' + paEsc(paTanggal(x.tanggal)) + '</span>' +
      '<span class="as-badge as-' + (x.status === 'DISETUJUI' ? 'hijau' : 'merah') + '">' + paEsc(x.status === 'DISETUJUI' ? 'Disetujui' : 'Ditolak') + '</span>' +
      '<small>' + paEsc(x.oleh || '-') + (x.catatan ? ' · ' + paEsc(x.catatan) : '') + '</small></div>';
  }).join('') : '<p class="field-help">Belum ada keputusan 14 hari terakhir.</p>';
  paIsiFormBuatLembur();
}

function paIsiFormBuatLembur() {
  var sel = document.getElementById('pa-bl-karyawan');
  if (sel && !sel.options.length) {
    sel.innerHTML = '<option value="">Pilih karyawan...</option>' + ((_paData && _paData.karyawan) || []).map(function (k) {
      return '<option value="' + paEsc(k.id) + '">' + paEsc(k.nama) + ' (' + paEsc(k.bagian) + ')</option>';
    }).join('');
  }
  var tgl = document.getElementById('pa-bl-tanggal');
  if (tgl && !tgl.value) {
    var d = new Date();
    tgl.value = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
}

function paSetelahPutus(r, btn, label) {
  if (btn) btn.disabled = false;
  if (!r || r.success === false) { showToast((r && r.msg) || ('Gagal ' + label)); return; }
  showToast(r.msg || 'Tersimpan');
  ['getAbsensiMatrix', 'getAbsensiMatrixUser', 'getAbsensiRekap', 'getRekapBulananSemua', 'getPayrollPreview'].forEach(function (a) {
    if (typeof cacheClearAction === 'function') cacheClearAction(a);
  });
  loadPersetujuanAbsensi();
  if (typeof terapkanBadgePersetujuan === 'function') terapkanBadgePersetujuan();
}

function paPutuskanKoreksi(id, setuju, btn) {
  var p = ((_paData && _paData.pengajuan) || []).filter(function (x) { return x.id === id; })[0] || {};
  var catatan = '';
  if (setuju) {
    if (!window.confirm('Setujui ' + (p.jenis === 'KONFIRMASI_PULANG' ? 'konfirmasi pulang' : 'koreksi') + ' ' + (p.nama || '') + ' ' + paTanggal(p.tanggal) + '? Tap akan ditambahkan ke absensinya.')) return;
  } else {
    catatan = window.prompt('Alasan menolak (minimal 5 huruf, dikirim ke karyawan):', '') || '';
    if (catatan.trim().length < 5) { showToast('Alasan menolak minimal 5 huruf.'); return; }
  }
  if (btn) btn.disabled = true;
  gasCall('putuskanPengajuanAbsensi', [id, !!setuju, catatan], function (r) { paSetelahPutus(r, btn, 'memutuskan'); },
    function (e) { if (btn) btn.disabled = false; showToast('Gagal: ' + String((e && e.message) || e || 'koneksi')); });
}

function paPutuskanLembur(id, setuju, btn) {
  var l = ((_paData && _paData.lembur) || []).filter(function (x) { return x.id === id; })[0] || {};
  var jamEl = document.getElementById('pa-jam-' + id);
  var jam = jamEl ? jamEl.value : '';
  var catatan = '';
  if (setuju) {
    if (!jam) { showToast('Isi jam selesai lembur.'); return; }
    if (l.jadwalPulang && paMenit(jam) <= paMenit(l.jadwalPulang)) { showToast('Jam selesai harus setelah jadwal pulang ' + l.jadwalPulang + '.'); return; }
    if (!window.confirm('Setujui lembur ' + (l.nama || '') + ' ' + paTanggal(l.tanggal) + ' sampai ' + jam + (jam !== l.rencana ? ' (diajukan ' + l.rencana + ')' : '') + '?')) return;
  } else {
    catatan = window.prompt('Alasan menolak lembur (minimal 5 huruf):', '') || '';
    if (catatan.trim().length < 5) { showToast('Alasan menolak minimal 5 huruf.'); return; }
  }
  if (btn) btn.disabled = true;
  gasCall('putuskanLemburPengajuan', [id, !!setuju, setuju ? jam : '', catatan], function (r) { paSetelahPutus(r, btn, 'memutuskan lembur'); },
    function (e) { if (btn) btn.disabled = false; showToast('Gagal: ' + String((e && e.message) || e || 'koneksi')); });
}

function paBuatLembur() {
  var userId = (document.getElementById('pa-bl-karyawan') || {}).value || '';
  var tanggal = (document.getElementById('pa-bl-tanggal') || {}).value || '';
  var jam = (document.getElementById('pa-bl-jam') || {}).value || '';
  var alasan = ((document.getElementById('pa-bl-alasan') || {}).value || '').trim();
  if (!userId) { showToast('Pilih karyawan.'); return; }
  if (!tanggal) { showToast('Pilih tanggal.'); return; }
  if (!jam) { showToast('Isi jam selesai lembur.'); return; }
  if (alasan.length < 5) { showToast('Alasan lembur minimal 5 huruf.'); return; }
  var btn = document.getElementById('pa-bl-kirim');
  if (btn) btn.disabled = true;
  gasCall('buatLemburAtasan', [userId, tanggal, jam, alasan], function (r) {
    if (btn) btn.disabled = false;
    if (!r || r.success === false) { showToast((r && r.msg) || 'Gagal membuat lembur'); return; }
    showToast(r.msg || 'Lembur dibuat');
    var a = document.getElementById('pa-bl-alasan'); if (a) a.value = '';
    loadPersetujuanAbsensi();
  }, function (e) { if (btn) btn.disabled = false; showToast('Gagal: ' + String((e && e.message) || e || 'koneksi')); });
}
