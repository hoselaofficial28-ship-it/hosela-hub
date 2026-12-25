// ============================================================================
// Kontrak & masa training karyawan (Owner dan Finance saja). 26 Des 2026.
// Data: RPC get_kontrak_karyawan / simpan_kontrak (migrasi 079). File kontrak
// tetap di Google Drive; Hosela Hub hanya menyimpan tautannya.
// ============================================================================
var _kontrakData = [];
var _kontrakEdit = null; // { userId, id, mode } — id null = periode baru; mode 'loloskan' = Training jadi Kontrak
var KONTRAK_BANTUAN = {
  biasa: 'File tetap di folder Drive "Kontrak Karyawan" (hanya Owner & Desi). Perpanjang menambah periode baru; periode lama tetap tersimpan.',
  loloskan: 'Periode Training ditutup sehari sebelum kontrak mulai; riwayat Training tetap tersimpan. File kontrak tetap di folder Drive "Kontrak Karyawan".'
};
var KONTRAK_BATAS_HARI = 14;
var KONTRAK_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function kontrakEsc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function kontrakTanggal(iso) {
  var s = String(iso || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '-';
  var p = s.split('-');
  return parseInt(p[2], 10) + ' ' + KONTRAK_BULAN[parseInt(p[1], 10) - 1] + ' ' + p[0];
}

function kontrakStatusLabel(status) {
  return status === 'TRAINING' ? 'Training' : status === 'KONTRAK' ? 'Kontrak' : '-';
}

// Kelas warna + teks sisa waktu untuk satu karyawan.
function kontrakKeadaan(item, batas) {
  batas = batas || KONTRAK_BATAS_HARI;
  if (!item || !item.kontrak) return { kelas: 'muted', teks: 'Belum ada data' };
  var sisa = Number(item.sisaHari);
  if (sisa < 0) return { kelas: 'danger', teks: 'Habis ' + Math.abs(sisa) + ' hari lalu' };
  if (sisa === 0) return { kelas: 'danger', teks: 'Habis hari ini' };
  if (sisa <= batas) return { kelas: 'warn', teks: sisa + ' hari lagi' };
  return { kelas: 'ok', teks: 'Sisa ' + sisa + ' hari' };
}

// Ringkasan untuk profil: "Kontrak, habis 30 Jun 2027".
function kontrakRingkas(item) {
  if (!item || !item.kontrak) return 'Belum ada data kontrak';
  return kontrakStatusLabel(item.kontrak.status) + ', habis ' + kontrakTanggal(item.kontrak.tanggalSelesai);
}

function kontrakTambahHari(iso, n) {
  var d = new Date(String(iso).slice(0, 10) + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function kontrakHariIni() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function loadKontrakKaryawan() {
  var list = document.getElementById('kontrak-list');
  tutupFormKontrak();
  if (list) list.innerHTML = '<div class="empty-state">Memuat data kontrak...</div>';
  gasCall('getKontrakKaryawan', [], function (res) {
    if (!res || res.success === false) {
      if (list) list.innerHTML = '<div class="empty-state">Gagal memuat data kontrak: ' + kontrakEsc(res && res.msg || 'tanpa keterangan') + '</div>';
      return;
    }
    _kontrakData = res.data || [];
    renderKontrakList(_kontrakData);
  }, function (err) {
    if (list) list.innerHTML = '<div class="empty-state">Gagal memuat data kontrak: ' + kontrakEsc(err && err.message || err) + '</div>';
  });
}

function renderKontrakList(items) {
  var list = document.getElementById('kontrak-list');
  if (!list) return;
  items = items || [];
  if (!items.length) { list.innerHTML = '<div class="empty-state">Belum ada karyawan aktif.</div>'; return; }
  var hitung = { danger: 0, warn: 0, muted: 0 };
  items.forEach(function (it) { var k = kontrakKeadaan(it).kelas; if (hitung[k] !== undefined) hitung[k]++; });
  var html = '<div class="kontrak-ringkasan">' +
    '<span class="kontrak-chip kontrak-chip-danger">' + hitung.danger + ' sudah habis</span>' +
    '<span class="kontrak-chip kontrak-chip-warn">' + hitung.warn + ' habis ≤ ' + KONTRAK_BATAS_HARI + ' hari</span>' +
    '<span class="kontrak-chip kontrak-chip-muted">' + hitung.muted + ' belum ada data</span></div>';
  items.forEach(function (it) {
    var ke = kontrakKeadaan(it);
    var k = it.kontrak;
    var riwayat = it.riwayat || [];
    html += '<div class="kontrak-row kontrak-' + ke.kelas + '" data-user="' + kontrakEsc(it.userId) + '">' +
      '<div class="kontrak-row-head"><div class="kontrak-info"><strong>' + kontrakEsc(it.nama) + '</strong>' +
      '<span>' + kontrakEsc([it.jabatan, it.bagian].filter(Boolean).join(' · ')) + '</span></div>' +
      '<span class="kontrak-sisa kontrak-sisa-' + ke.kelas + '">' + kontrakEsc(ke.teks) + '</span></div>' +
      '<div class="kontrak-detail">' + (k
        ? '<b>' + kontrakEsc(kontrakStatusLabel(k.status)) + '</b> ' + kontrakEsc(kontrakTanggal(k.tanggalMulai)) + ' – ' + kontrakEsc(kontrakTanggal(k.tanggalSelesai)) +
          (k.sumber === 'OTOMATIS' ? ' <span class="kontrak-tag">otomatis</span>' : k.sumber === 'AGEN' ? ' <span class="kontrak-tag">diisi Agen HRD</span>' : '')
        : 'Belum ada data kontrak atau training.') + '</div>' +
      '<div class="kontrak-aksi">' +
      (k && /^https:\/\//i.test(k.link || '') ? '<a class="btn btn-sm btn-secondary" href="' + kontrakEsc(k.link) + '" target="_blank" rel="noopener noreferrer">Buka dokumen</a>' : '') +
      (k && k.status === 'TRAINING' ? '<button type="button" class="btn btn-sm btn-primary" onclick="bukaFormLoloskan(\'' + kontrakEsc(it.userId) + '\')">Loloskan</button>' : '') +
      (k ? '<button type="button" class="btn btn-sm btn-secondary" onclick="bukaFormKontrak(\'' + kontrakEsc(it.userId) + '\', \'' + kontrakEsc(k.id) + '\')">Ubah</button>' : '') +
      '<button type="button" class="btn btn-sm btn-primary" onclick="bukaFormKontrak(\'' + kontrakEsc(it.userId) + '\', null)">' + (k ? 'Perpanjang' : 'Isi data') + '</button>' +
      (riwayat.length > 1 ? '<button type="button" class="btn btn-sm btn-secondary" onclick="toggleRiwayatKontrak(this)">Riwayat (' + riwayat.length + ')</button>' : '') +
      '</div>' +
      (riwayat.length > 1 ? '<div class="kontrak-riwayat" hidden>' + riwayat.map(function (r) {
        return '<div class="kontrak-riwayat-row"><span>' + kontrakEsc(kontrakStatusLabel(r.status)) + ' ' + kontrakEsc(kontrakTanggal(r.tanggalMulai)) + ' – ' + kontrakEsc(kontrakTanggal(r.tanggalSelesai)) + '</span>' +
          (/^https:\/\//i.test(r.link || '') ? '<a href="' + kontrakEsc(r.link) + '" target="_blank" rel="noopener noreferrer">dokumen</a>' : '<span class="field-help">tanpa dokumen</span>') + '</div>';
      }).join('') + '</div>' : '') +
      '</div>';
  });
  list.innerHTML = html;
}

function toggleRiwayatKontrak(btn) {
  var row = btn && btn.closest ? btn.closest('.kontrak-row') : null;
  var box = row && row.querySelector('.kontrak-riwayat');
  if (box) box.hidden = !box.hidden;
}

function kontrakCari(userId) {
  for (var i = 0; i < _kontrakData.length; i++) if (String(_kontrakData[i].userId) === String(userId)) return _kontrakData[i];
  return null;
}

function bukaFormKontrak(userId, kontrakId) {
  var it = kontrakCari(userId);
  var form = document.getElementById('kontrak-form');
  if (!it || !form) return;
  var periode = null;
  (it.riwayat || []).forEach(function (r) { if (kontrakId && String(r.id) === String(kontrakId)) periode = r; });
  _kontrakEdit = { userId: userId, id: periode ? periode.id : null, mode: 'simpan' };
  kontrakAturMode('simpan');
  var terakhir = it.kontrak;
  var mulaiBaru = terakhir ? kontrakTambahHari(terakhir.tanggalSelesai, 1) : kontrakHariIni();
  document.getElementById('kontrak-form-title').textContent = (periode ? 'Ubah periode — ' : (terakhir ? 'Perpanjang — ' : 'Isi data — ')) + (it.nama || '');
  document.getElementById('kontrak-status').value = periode ? periode.status : 'KONTRAK';
  document.getElementById('kontrak-mulai').value = periode ? String(periode.tanggalMulai).slice(0, 10) : mulaiBaru;
  document.getElementById('kontrak-selesai').value = periode ? String(periode.tanggalSelesai).slice(0, 10) : '';
  document.getElementById('kontrak-link').value = periode ? (periode.link || '') : '';
  document.getElementById('kontrak-catatan').value = periode ? (periode.catatan || '') : '';
  document.getElementById('kontrak-form-error').textContent = '';
  form.hidden = false;
  if (form.scrollIntoView) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function kontrakAturMode(mode) {
  var status = document.getElementById('kontrak-status');
  var bantuan = document.getElementById('kontrak-form-help');
  if (status) status.disabled = mode === 'loloskan';
  if (bantuan) bantuan.textContent = mode === 'loloskan' ? KONTRAK_BANTUAN.loloskan : KONTRAK_BANTUAN.biasa;
}

// Loloskan Training lebih cepat: kontrak mulai hari ini (bisa diubah), tanggal selesai & link diisi Owner/Finance.
function bukaFormLoloskan(userId) {
  var it = kontrakCari(userId);
  var form = document.getElementById('kontrak-form');
  if (!it || !form || !it.kontrak || it.kontrak.status !== 'TRAINING') return;
  _kontrakEdit = { userId: userId, id: null, mode: 'loloskan', trainingMulai: String(it.kontrak.tanggalMulai).slice(0, 10) };
  kontrakAturMode('loloskan');
  document.getElementById('kontrak-form-title').textContent = 'Loloskan jadi Kontrak — ' + (it.nama || '');
  document.getElementById('kontrak-status').value = 'KONTRAK';
  document.getElementById('kontrak-mulai').value = kontrakHariIni();
  document.getElementById('kontrak-selesai').value = '';
  document.getElementById('kontrak-link').value = '';
  document.getElementById('kontrak-catatan').value = '';
  document.getElementById('kontrak-form-error').textContent = '';
  form.hidden = false;
  if (form.scrollIntoView) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function tutupFormKontrak() {
  var form = document.getElementById('kontrak-form');
  if (form) form.hidden = true;
  _kontrakEdit = null;
}

function kontrakValidasiForm(v) {
  if (v.status !== 'TRAINING' && v.status !== 'KONTRAK') return 'Pilih status Training atau Kontrak.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.mulai) || !/^\d{4}-\d{2}-\d{2}$/.test(v.selesai)) return 'Tanggal mulai dan tanggal selesai wajib diisi.';
  if (v.selesai < v.mulai) return 'Tanggal selesai tidak boleh sebelum tanggal mulai.';
  if (v.link && !/^https:\/\//i.test(v.link)) return 'Tautan dokumen harus diawali https:// (salin dari Google Drive).';
  return '';
}

function simpanFormKontrak() {
  if (!_kontrakEdit) return;
  var v = {
    status: document.getElementById('kontrak-status').value,
    mulai: document.getElementById('kontrak-mulai').value,
    selesai: document.getElementById('kontrak-selesai').value,
    link: document.getElementById('kontrak-link').value.trim(),
    catatan: document.getElementById('kontrak-catatan').value.trim(),
  };
  var loloskan = _kontrakEdit.mode === 'loloskan';
  if (loloskan) v.status = 'KONTRAK';
  var err = kontrakValidasiForm(v);
  if (!err && loloskan && _kontrakEdit.trainingMulai && v.mulai <= _kontrakEdit.trainingMulai) {
    err = 'Tanggal mulai kontrak harus sesudah tanggal mulai training (' + kontrakTanggal(_kontrakEdit.trainingMulai) + ').';
  }
  var errEl = document.getElementById('kontrak-form-error');
  if (err) { errEl.textContent = err; return; }
  var btn = document.getElementById('kontrak-simpan-btn');
  btn.disabled = true;
  errEl.textContent = '';
  var aksi = loloskan ? 'loloskanTraining' : 'simpanKontrak';
  var args = loloskan
    ? [_kontrakEdit.userId, v.mulai, v.selesai, v.link, v.catatan]
    : [_kontrakEdit.id, _kontrakEdit.userId, v.status, v.mulai, v.selesai, v.link, v.catatan];
  gasCall(aksi, args, function (res) {
    btn.disabled = false;
    if (!res || res.success !== true) { errEl.textContent = 'Gagal menyimpan: ' + (res && res.msg || 'tanpa keterangan'); return; }
    showToast(loloskan ? 'Karyawan diloloskan jadi Kontrak' : 'Data kontrak tersimpan');
    loadKontrakKaryawan();
  }, function (e) {
    btn.disabled = false;
    errEl.textContent = 'Gagal menyimpan: ' + (e && e.message || e);
  });
}
