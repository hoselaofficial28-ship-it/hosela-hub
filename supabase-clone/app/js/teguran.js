// ============================================================================
// Teguran & SP manual (26 Des 2026). Pemberi: Owner, Finance, dan Agen HRD (lewat connector).
// Data: RPC get_teguran / beri_teguran / batal_teguran / get_teguran_saya (migrasi 080).
// Jenjang Peraturan Kantor Pasal 54: lisan → SP1 → SP2 → SP3; aktif 6 bulan; riwayat tidak dihapus.
// SP otomatis dari keterlambatan (warning_history, memicu denda payroll) hanya ditampilkan sebagai
// keterangan dan TIDAK dicampur dengan teguran manual.
// ============================================================================
var _teguranData = null;
var TEGURAN_LABEL = { LISAN: 'Teguran lisan', SP1: 'SP1', SP2: 'SP2', SP3: 'SP3' };
var TEGURAN_URUT = { LISAN: 0, SP1: 1, SP2: 2, SP3: 3 };
var TEGURAN_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function teguranEsc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function teguranTanggal(iso) {
  var s = String(iso || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '-';
  var p = s.split('-');
  return parseInt(p[2], 10) + ' ' + TEGURAN_BULAN[parseInt(p[1], 10) - 1] + ' ' + p[0];
}

function teguranHariIni() {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

// Teguran aktif tertinggi seorang karyawan (null kalau tidak ada).
function teguranAktifTertinggi(riwayat) {
  var top = null;
  (riwayat || []).forEach(function (w) {
    if (w && w.aktif && !w.dibatalkan && (!top || TEGURAN_URUT[w.tingkat] > TEGURAN_URUT[top.tingkat])) top = w;
  });
  return top;
}

function teguranBadge(tingkat, kecil) {
  var t = String(tingkat || '');
  return '<span class="teguran-badge teguran-' + teguranEsc(t.toLowerCase()) + (kecil ? ' teguran-badge-kecil' : '') + '">' + teguranEsc(TEGURAN_LABEL[t] || t) + '</span>';
}

function teguranBulan(bulanKey) {
  var m = String(bulanKey || '').match(/^(\d{4})-(\d{2})$/);
  return m ? TEGURAN_BULAN[parseInt(m[2], 10) - 1] + ' ' + m[1] : String(bulanKey || '-');
}

// Tabel ringkas "Status saat ini": siapa sedang kena teguran/SP apa, sampai kapan, dan SP otomatis
// dari telat (yang terbaru dalam 6 bulan). Data sama dengan daftar kartu di bawahnya.
function teguranTabelStatus(orang) {
  var baris = orang.map(function (o) {
    var top = teguranAktifTertinggi(o.riwayat);
    var oto = (o.spOtomatis || [])[0];
    var otoLain = Math.max(0, (o.spOtomatis || []).length - 1);
    return '<tr' + (top ? ' class="teguran-status-aktif"' : '') + '><td>' + teguranEsc(o.nama) + '</td>' +
      '<td>' + (top ? teguranBadge(top.tingkat, true) : '<span class="teguran-status-kosong">—</span>') + '</td>' +
      '<td>' + (top ? teguranEsc(teguranTanggal(top.berlakuSampai)) : '<span class="teguran-status-kosong">—</span>') + '</td>' +
      '<td>' + (oto ? teguranBadge(oto.tingkat, true) + ' ' + teguranEsc(teguranBulan(oto.bulan)) + (otoLain ? ' <span class="teguran-status-kosong">(+' + otoLain + ')</span>' : '') : '<span class="teguran-status-kosong">—</span>') + '</td></tr>';
  }).join('');
  return '<section class="teguran-status"><div class="teguran-status-judul">Status saat ini</div>' +
    '<table class="teguran-status-tabel"><thead><tr><th>Karyawan</th><th>Teguran aktif</th><th>Berakhir</th><th>SP otomatis (telat)</th></tr></thead>' +
    '<tbody>' + baris + '</tbody></table>' +
    '<div class="field-help">SP otomatis = dari keterlambatan, yang terbaru dalam 6 bulan; tidak dihitung dalam saran tingkat.</div></section>';
}

function teguranStatus(w) {
  if (w.dibatalkan) return 'Dibatalkan';
  return w.aktif ? 'Aktif s/d ' + teguranTanggal(w.berlakuSampai) : 'Selesai ' + teguranTanggal(w.berlakuSampai);
}

// --------------------------------------------------------------------------- Owner & Finance
function loadTeguran() {
  var list = document.getElementById('teguran-list');
  tutupFormTeguran();
  if (list) list.innerHTML = '<div class="empty-state">Memuat data teguran...</div>';
  gasCall('getTeguran', [], function (res) {
    if (!res || res.success === false) {
      if (list) list.innerHTML = '<div class="empty-state">Gagal memuat teguran: ' + teguranEsc(res && res.msg || 'tanpa keterangan') + '</div>';
      return;
    }
    _teguranData = res.data || { karyawan: [], pasal: [] };
    renderTeguranList();
  }, function (err) {
    if (list) list.innerHTML = '<div class="empty-state">Gagal memuat teguran: ' + teguranEsc(err && err.message || err) + '</div>';
  });
}

function renderTeguranList() {
  var list = document.getElementById('teguran-list');
  if (!list || !_teguranData) return;
  var orang = _teguranData.karyawan || [];
  if (!orang.length) { list.innerHTML = '<div class="empty-state">Belum ada karyawan aktif.</div>'; return; }
  var adaAktif = orang.filter(function (o) { return teguranAktifTertinggi(o.riwayat); }).length;
  var html = teguranTabelStatus(orang) +
    '<div class="teguran-ringkasan"><span>' + adaAktif + ' dari ' + orang.length + ' karyawan punya teguran aktif</span></div>';
  orang.forEach(function (o) {
    var top = teguranAktifTertinggi(o.riwayat);
    var riwayat = o.riwayat || [];
    var otomatis = o.spOtomatis || [];
    html += '<div class="teguran-row' + (top ? ' teguran-row-aktif' : '') + '">' +
      '<div class="teguran-row-head"><div class="teguran-info"><strong>' + teguranEsc(o.nama) + '</strong>' +
      '<span>' + teguranEsc([o.jabatan, o.bagian].filter(Boolean).join(' · ')) + '</span></div>' +
      (top ? teguranBadge(top.tingkat) : '<span class="teguran-bersih">Tidak ada teguran aktif</span>') + '</div>' +
      '<div class="teguran-detail">' +
      (top ? 'Aktif s/d ' + teguranEsc(teguranTanggal(top.berlakuSampai)) + ' · ' : '') +
      'Saran berikutnya: <b>' + teguranEsc(TEGURAN_LABEL[o.saranBerikut] || o.saranBerikut) + '</b>' +
      (otomatis.length ? ' · SP otomatis (telat) 6 bln: ' + otomatis.map(function (s) { return teguranEsc(s.tingkat + ' ' + s.bulan); }).join(', ') : '') +
      '</div>' +
      '<div class="teguran-aksi">' +
      '<button type="button" class="btn btn-sm btn-primary" onclick="bukaFormTeguran(\'' + teguranEsc(o.userId) + '\')">Beri teguran</button>' +
      (riwayat.length ? '<button type="button" class="btn btn-sm btn-secondary" onclick="toggleRiwayatTeguran(this)">Riwayat (' + riwayat.length + ')</button>' : '') +
      '</div>' +
      (riwayat.length ? '<div class="teguran-riwayat" hidden>' + riwayat.map(function (w) {
        return '<div class="teguran-riwayat-row' + (w.dibatalkan ? ' teguran-batal' : '') + '">' +
          '<div class="teguran-riwayat-head">' + teguranBadge(w.tingkat, true) + ' <span>' + teguranEsc(teguranTanggal(w.tanggal)) + ' · ' + teguranEsc(teguranStatus(w)) + '</span></div>' +
          '<div>' + teguranEsc(w.alasan) + '</div>' +
          (w.pasal ? '<div class="field-help">' + teguranEsc(w.pasal) + '</div>' : '') +
          '<div class="field-help">Oleh ' + teguranEsc(w.oleh || '-') + (w.sumber === 'AGEN' && !/agen/i.test(w.oleh || '') ? ' (Agen HRD)' : '') +
          (w.dibatalkan ? ' · dibatalkan ' + teguranEsc(w.dibatalkanOleh || '') + ': ' + teguranEsc(w.alasanBatal || '') : '') + '</div>' +
          '<div class="teguran-riwayat-aksi">' +
          (/^https:\/\//i.test(w.link || '') ? '<a href="' + teguranEsc(w.link) + '" target="_blank" rel="noopener noreferrer">Buka surat</a>' : '') +
          (!w.dibatalkan ? '<button type="button" class="btn-link-danger" onclick="batalkanTeguran(\'' + teguranEsc(w.id) + '\')">Batalkan</button>' : '') +
          '</div></div>';
      }).join('') + '</div>' : '') +
      '</div>';
  });
  list.innerHTML = html;
}

function toggleRiwayatTeguran(btn) {
  var row = btn && btn.closest ? btn.closest('.teguran-row') : null;
  var box = row && row.querySelector('.teguran-riwayat');
  if (box) box.hidden = !box.hidden;
}

function teguranCariOrang(userId) {
  var orang = (_teguranData && _teguranData.karyawan) || [];
  for (var i = 0; i < orang.length; i++) if (String(orang[i].userId) === String(userId)) return orang[i];
  return null;
}

function teguranIsiPilihan(userId) {
  var selOrang = document.getElementById('teguran-karyawan');
  var selPasal = document.getElementById('teguran-pasal');
  var orang = (_teguranData && _teguranData.karyawan) || [];
  selOrang.innerHTML = '<option value="">Pilih karyawan</option>' + orang.map(function (o) {
    return '<option value="' + teguranEsc(o.userId) + '"' + (String(o.userId) === String(userId) ? ' selected' : '') + '>' + teguranEsc(o.nama) + '</option>';
  }).join('');
  var pasal = (_teguranData && _teguranData.pasal) || [];
  selPasal.innerHTML = '<option value="">Tanpa pasal</option>' + pasal.map(function (p) {
    return '<option value="' + teguranEsc(p.id) + '">Pasal ' + teguranEsc(p.no) + ' · ' + teguranEsc(p.kategori || '') + ' · ' + teguranEsc(p.ringkas || '') + '</option>';
  }).join('');
}

// Saran tingkat mengikuti karyawan yang dipilih; Owner/Finance tetap bisa memilih tingkat lain.
function teguranGantiKaryawan() {
  var o = teguranCariOrang(document.getElementById('teguran-karyawan').value);
  var saran = document.getElementById('teguran-saran');
  if (!o) { saran.textContent = ''; return; }
  var top = teguranAktifTertinggi(o.riwayat);
  document.getElementById('teguran-tingkat').value = o.saranBerikut || 'LISAN';
  saran.textContent = 'Saran sistem: ' + (TEGURAN_LABEL[o.saranBerikut] || o.saranBerikut) +
    (top ? ' (masih ada ' + (TEGURAN_LABEL[top.tingkat] || top.tingkat) + ' aktif s/d ' + teguranTanggal(top.berlakuSampai) + ')' : ' (tidak ada teguran aktif)');
}

function bukaFormTeguran(userId) {
  var form = document.getElementById('teguran-form');
  if (!form || !_teguranData) return;
  teguranIsiPilihan(userId || '');
  document.getElementById('teguran-tanggal').value = teguranHariIni();
  document.getElementById('teguran-alasan').value = '';
  document.getElementById('teguran-link').value = '';
  document.getElementById('teguran-form-error').textContent = '';
  teguranGantiKaryawan();
  form.hidden = false;
  if (form.scrollIntoView) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function tutupFormTeguran() {
  var form = document.getElementById('teguran-form');
  if (form) form.hidden = true;
}

function teguranValidasiForm(v, hariIni) {
  if (!v.userId) return 'Pilih karyawan dulu.';
  if (TEGURAN_URUT[v.tingkat] === undefined) return 'Pilih tingkat teguran.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.tanggal)) return 'Tanggal teguran wajib diisi.';
  if (v.tanggal > (hariIni || teguranHariIni())) return 'Tanggal teguran tidak boleh di masa depan.';
  if (v.alasan.length < 5) return 'Alasan wajib diisi (minimal 5 huruf).';
  if (v.link && !/^https:\/\//i.test(v.link)) return 'Tautan surat harus diawali https:// (salin dari Google Drive).';
  return '';
}

function simpanFormTeguran() {
  var v = {
    userId: document.getElementById('teguran-karyawan').value,
    tingkat: document.getElementById('teguran-tingkat').value,
    tanggal: document.getElementById('teguran-tanggal').value,
    alasan: document.getElementById('teguran-alasan').value.trim(),
    ruleId: document.getElementById('teguran-pasal').value,
    link: document.getElementById('teguran-link').value.trim(),
  };
  var errEl = document.getElementById('teguran-form-error');
  var err = teguranValidasiForm(v);
  if (err) { errEl.textContent = err; return; }
  var btn = document.getElementById('teguran-simpan-btn');
  btn.disabled = true;
  errEl.textContent = '';
  gasCall('beriTeguran', [v.userId, v.tingkat, v.tanggal, v.alasan, v.ruleId || null, v.link || null], function (res) {
    btn.disabled = false;
    if (!res || res.success !== true) { errEl.textContent = 'Gagal menyimpan: ' + (res && res.msg || 'tanpa keterangan'); return; }
    showToast((TEGURAN_LABEL[res.tingkat] || res.tingkat) + ' untuk ' + (res.nama || '') + ' tersimpan');
    // Kabari Owner lewat Telegram; kalau gagal, tampilkan sebab aslinya (teguran tetap tersimpan).
    gasCall('notifyTeguranTelegram', [res.id], function (n) {
      if (!n || n.success !== true) showToast('Teguran tersimpan, tapi notifikasi Telegram gagal: ' + (n && n.msg || 'tanpa keterangan'));
    }, function (e) { showToast('Teguran tersimpan, tapi notifikasi Telegram gagal: ' + (e && e.message || e)); });
    loadTeguran();
  }, function (e) {
    btn.disabled = false;
    errEl.textContent = 'Gagal menyimpan: ' + (e && e.message || e);
  });
}

function batalkanTeguran(id) {
  var alasan = window.prompt('Alasan membatalkan teguran ini (riwayat tetap tersimpan):', '');
  if (alasan === null) return;
  alasan = String(alasan).trim();
  if (alasan.length < 5) { showToast('Alasan pembatalan minimal 5 huruf'); return; }
  gasCall('batalTeguran', [id, alasan], function (res) {
    if (!res || res.success !== true) { showToast('Gagal membatalkan: ' + (res && res.msg || 'tanpa keterangan')); return; }
    showToast('Teguran dibatalkan (riwayat tetap tersimpan)');
    loadTeguran();
  }, function (e) { showToast('Gagal membatalkan: ' + (e && e.message || e)); });
}

// --------------------------------------------------------------------------- Karyawan: Teguran saya
function loadTeguranSaya() {
  var box = document.getElementById('teguran-saya');
  if (!box) return;
  if (!window.currentUser || currentUser.bagian === 'Owner' || currentUser.bagian === 'Finance') { box.innerHTML = ''; return; }
  gasCall('getTeguranSaya', [], function (res) {
    if (!res || res.success === false) {
      box.innerHTML = '<div class="teguran-saya"><b>Teguran saya</b><div class="field-help">Gagal memuat: ' + teguranEsc(res && res.msg || 'tanpa keterangan') + '</div></div>';
      return;
    }
    var data = res.data || [];
    if (!data.length) { box.innerHTML = '<div class="teguran-saya teguran-saya-kosong"><b>Teguran saya</b><span>Tidak ada teguran.</span></div>'; return; }
    box.innerHTML = '<div class="teguran-saya"><b>Teguran saya</b>' + data.map(function (w) {
      return '<div class="teguran-saya-row">' + teguranBadge(w.tingkat, true) +
        ' <span>' + teguranEsc(teguranTanggal(w.tanggal)) + ' · ' + (w.aktif ? 'aktif s/d ' + teguranEsc(teguranTanggal(w.berlakuSampai)) : 'sudah selesai') + '</span>' +
        '<div>' + teguranEsc(w.alasan) + '</div>' +
        (w.pasal ? '<div class="field-help">' + teguranEsc(w.pasal) + '</div>' : '') +
        (/^https:\/\//i.test(w.link || '') ? '<a href="' + teguranEsc(w.link) + '" target="_blank" rel="noopener noreferrer">Buka surat</a>' : '') +
        '</div>';
    }).join('') + '</div>';
  }, function (e) {
    box.innerHTML = '<div class="teguran-saya"><b>Teguran saya</b><div class="field-help">Gagal memuat: ' + teguranEsc(e && e.message || e) + '</div></div>';
  });
}
