// ============================================================================
// Notifikasi HP (web push PWA) — 26 Des 2026, permintaan Ko nomor 2.
// - Banner di Beranda muncul setiap aplikasi dibuka sampai notifikasi diizinkan,
//   berisi cara singkat untuk Android dan iPhone.
// - Langganan HP disimpan lewat RPC simpan_push_subscription (tanpa kunci rahasia).
// - Pesan dikirim server (Edge Function kirim-push); service worker (sw.js)
//   menampilkan notifikasi dan membuka layar yang dituju saat ditekan.
// ============================================================================

// Kunci PUBLIK VAPID (boleh terlihat). Pasangan privatnya hanya di Supabase Secrets.
var PUSH_VAPID_PUBLIC = 'BPpSJq0WD02AwDoDb6d4Dth61g1FVlpHNZx1YKtGCxeahUDRsXJJViKEsyDXgOoYsJ6CGQeq4aZTUoYu10cf-GQ';
var _pushBannerDisembunyikan = false; // "Nanti" hanya berlaku sampai aplikasi dibuka lagi
var _pushSedangProses = false;

// Info perangkat dari data browser. Murni (tanpa DOM) supaya bisa dites.
// env = { ua, maxTouchPoints, standalone, adaSW, adaPush, adaNotif, izin }
function pushInfoPerangkat(env) {
  var ua = String((env && env.ua) || '');
  var ipadBaru = /Macintosh/.test(ua) && Number(env && env.maxTouchPoints) > 1;
  var ios = /iPhone|iPad|iPod/i.test(ua) || ipadBaru;
  var m = ua.match(/OS (\d+)[_.](\d+)/);
  var iosVersi = ios && m ? Number(m[1]) + Number(m[2]) / 100 : null;
  var iosTeks = ios && m ? m[1] + '.' + m[2] : '';
  var perangkat = ios ? 'iphone' : /Android/i.test(ua) ? 'android' : /Windows|Macintosh|Linux|CrOS/i.test(ua) ? 'pc' : 'lain';
  var didukung = !!(env && env.adaSW && env.adaPush && env.adaNotif);
  var izin = didukung ? String(env.izin || 'default') : 'unsupported';
  var keadaan;
  if (ios && iosVersi !== null && iosVersi < 16.04) keadaan = 'UPDATE_IOS';
  else if (ios && !env.standalone) keadaan = 'PASANG_DULU';
  else if (!didukung) keadaan = ios ? 'UPDATE_IOS' : 'TIDAK_DIDUKUNG';
  else if (izin === 'granted') keadaan = 'AKTIF';
  else if (izin === 'denied') keadaan = 'DIBLOKIR';
  else keadaan = 'MINTA_IZIN';
  return { perangkat: perangkat, ios: ios, iosVersi: iosVersi, iosTeks: iosTeks, terpasang: !!(env && env.standalone), didukung: didukung, izin: izin, keadaan: keadaan };
}

// Isi banner per keadaan. null = banner tidak perlu tampil.
function pushIsiBanner(info) {
  var k = info && info.keadaan;
  if (k === 'MINTA_IZIN') return {
    judul: 'Nyalakan notifikasi HP',
    teks: 'Supaya diingatkan tap pulang dan tahu hasil pengajuan (lembur, koreksi) tanpa membuka aplikasi.',
    langkah: info.ios
      ? ['Tekan "Nyalakan" di bawah.', 'Pilih "Izinkan" saat iPhone bertanya.']
      : ['Tekan "Nyalakan" di bawah.', 'Pilih "Izinkan" saat Chrome bertanya.'],
    tombol: 'Nyalakan',
  };
  if (k === 'DIBLOKIR') return {
    judul: 'Notifikasi masih diblokir',
    teks: 'HP ini menolak notifikasi Hosela Hub, jadi pengingat tap pulang tidak bisa masuk.',
    langkah: info.ios
      ? ['Buka Pengaturan iPhone → Notifikasi → Hosela Hub.', 'Nyalakan "Izinkan Notifikasi", lalu buka ulang aplikasi.']
      : ['Tekan ikon di kiri alamat situs (atau ⋮ → Info aplikasi) → Izin → Notifikasi.', 'Pilih "Izinkan", lalu buka ulang aplikasi.'],
    tombol: 'Sudah, cek lagi',
  };
  if (k === 'PASANG_DULU') return {
    judul: 'Pasang Hosela Hub dulu agar notifikasi bisa masuk',
    teks: 'Di iPhone, notifikasi hanya bisa untuk aplikasi yang dipasang di layar utama.',
    langkah: ['Buka hosela-hub.vercel.app di Safari.', 'Tekan tombol Bagikan (kotak dengan panah ke atas) → "Tambahkan ke Layar Utama".', 'Buka Hosela Hub dari ikon di layar utama, lalu tekan "Nyalakan".'],
    tombol: null,
  };
  if (k === 'UPDATE_IOS') return {
    judul: 'iPhone perlu diperbarui',
    teks: 'Notifikasi aplikasi web butuh iOS 16.4 atau lebih baru' + (info.iosTeks ? ' (iPhone ini iOS ' + info.iosTeks + ').' : '.'),
    langkah: ['Buka Pengaturan → Umum → Pembaruan Perangkat Lunak.', 'Setelah update, buka Hosela Hub dari layar utama lalu tekan "Nyalakan".'],
    tombol: null,
  };
  if (k === 'TIDAK_DIDUKUNG') return {
    judul: 'Browser ini belum bisa menerima notifikasi',
    teks: 'Pakai Google Chrome di Android, atau Safari di iPhone (iOS 16.4+) dari layar utama.',
    langkah: ['Buka hosela-hub.vercel.app di Chrome/Safari.', 'Pasang ke layar utama, lalu tekan "Nyalakan".'],
    tombol: null,
  };
  return null;
}

function pushEnvSekarang() {
  var izin = 'default';
  try { izin = (typeof Notification !== 'undefined' && Notification.permission) || 'default'; } catch (e) {}
  var standalone = false;
  try { standalone = (typeof isPWAInstalled === 'function') ? isPWAInstalled() : false; } catch (e) {}
  return {
    ua: navigator.userAgent || '',
    maxTouchPoints: navigator.maxTouchPoints || 0,
    standalone: standalone,
    adaSW: 'serviceWorker' in navigator,
    adaPush: typeof window.PushManager !== 'undefined',
    adaNotif: typeof window.Notification !== 'undefined',
    izin: izin,
  };
}

function pushEsc(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}

function renderBannerNotifikasi(pesanError) {
  var el = document.getElementById('push-banner');
  if (!el) return;
  if (!currentUser) { el.hidden = true; return; }
  var info = pushInfoPerangkat(pushEnvSekarang());
  var isi = pushIsiBanner(info);
  if (!isi && pesanError) isi = { judul: 'Notifikasi belum tersambung', teks: pesanError, langkah: [], tombol: 'Coba lagi' };
  if (!isi || (_pushBannerDisembunyikan && !pesanError)) { el.hidden = true; el.innerHTML = ''; return; }
  el.innerHTML =
    '<div class="push-banner-icon" aria-hidden="true"></div>' +
    '<div class="push-banner-body">' +
      '<b>' + pushEsc(isi.judul) + '</b>' +
      '<p>' + pushEsc(isi.teks) + '</p>' +
      (isi.langkah.length ? '<ol>' + isi.langkah.map(function (l) { return '<li>' + pushEsc(l) + '</li>'; }).join('') + '</ol>' : '') +
      (pesanError && isi.tombol !== 'Coba lagi' ? '<p class="push-banner-error">' + pushEsc(pesanError) + '</p>' : '') +
      '<div class="push-banner-actions">' +
        (isi.tombol ? '<button type="button" class="btn btn-primary btn-sm" id="push-banner-btn" onclick="aktifkanNotifikasi()">' + pushEsc(isi.tombol) + '</button>' : '') +
        '<button type="button" class="btn btn-secondary btn-sm" onclick="sembunyikanBannerNotifikasi()">Nanti</button>' +
      '</div>' +
    '</div>';
  el.hidden = false;
}

function sembunyikanBannerNotifikasi() {
  _pushBannerDisembunyikan = true;
  var el = document.getElementById('push-banner');
  if (el) el.hidden = true;
}

function pushKunciKeBytes(b64) {
  var t = String(b64).replace(/-/g, '+').replace(/_/g, '/');
  while (t.length % 4) t += '=';
  var bin = atob(t), out = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function pushBytesSama(a, b) {
  if (!a || !b) return false;
  var x = new Uint8Array(a), y = new Uint8Array(b);
  if (x.length !== y.length) return false;
  for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

// Ambil langganan HP ini (buat baru bila belum ada / kunci server berganti).
function pushAmbilLangganan(reg) {
  var kunci = pushKunciKeBytes(PUSH_VAPID_PUBLIC);
  return reg.pushManager.getSubscription().then(function (sub) {
    if (sub && sub.options && sub.options.applicationServerKey && !pushBytesSama(sub.options.applicationServerKey, kunci)) {
      return sub.unsubscribe().then(function () { return null; });
    }
    return sub;
  }).then(function (sub) {
    return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kunci });
  });
}

function pushSimpanKeServer(sub) {
  var data = sub.toJSON ? sub.toJSON() : sub;
  var info = pushInfoPerangkat(pushEnvSekarang());
  return new Promise(function (resolve, reject) {
    gasCall('simpanPushSubscription', [data.endpoint, data.keys && data.keys.p256dh, data.keys && data.keys.auth, info.perangkat, navigator.userAgent || ''],
      function (r) {
        if (r && r.success) {
          try { localStorage.setItem('hh_push_tersimpan', currentUser.id + '|' + data.endpoint + '|' + new Date().toISOString().slice(0, 10)); } catch (e) {}
          resolve(r);
        } else reject(new Error((r && r.msg) || 'Server menolak menyimpan langganan notifikasi'));
      },
      function (err) { reject(err instanceof Error ? err : new Error(String((err && err.message) || err || 'Koneksi gagal'))); });
  });
}

function pushSiapkanSW() {
  if (!('serviceWorker' in navigator)) return Promise.reject(new Error('Service worker tidak tersedia di browser ini'));
  return navigator.serviceWorker.getRegistration('/').then(function (reg) {
    if (reg) return navigator.serviceWorker.ready;
    return navigator.serviceWorker.register('/sw.js?v=' + APP_VERSION, { scope: '/' }).then(function () { return navigator.serviceWorker.ready; });
  });
}

// Dipanggil dari tombol banner (wajib dari ketukan pengguna, terutama di iPhone).
function aktifkanNotifikasi() {
  if (_pushSedangProses) return;
  var info = pushInfoPerangkat(pushEnvSekarang());
  if (!info.didukung) { renderBannerNotifikasi(); return; }
  var btn = document.getElementById('push-banner-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Memproses...'; }
  _pushSedangProses = true;
  Promise.resolve(Notification.permission === 'granted' ? 'granted' : Notification.requestPermission()).then(function (izin) {
    if (izin !== 'granted') {
      _pushSedangProses = false;
      renderBannerNotifikasi();
      showToast(izin === 'denied' ? 'Notifikasi diblokir. Ikuti langkah di banner untuk mengizinkan.' : 'Notifikasi belum diizinkan.');
      return;
    }
    return pushSiapkanSW().then(pushAmbilLangganan).then(pushSimpanKeServer).then(function () {
      _pushSedangProses = false;
      renderBannerNotifikasi();
      showToast('Notifikasi HP aktif. Mengirim notifikasi uji...');
      ujiNotifikasiPush(true);
    });
  }).catch(function (err) {
    _pushSedangProses = false;
    var pesan = 'Gagal menyalakan notifikasi: ' + String((err && err.message) || err);
    renderBannerNotifikasi(pesan);
    showToast(pesan);
  });
}

// Saat aplikasi dibuka: kalau izin sudah ada, pastikan langganan tersimpan
// (browser kadang mengganti alamat langganan). Sekali sehari saja.
function pastikanLanggananPush() {
  if (!currentUser) return;
  var info = pushInfoPerangkat(pushEnvSekarang());
  renderBannerNotifikasi();
  if (info.keadaan !== 'AKTIF') return;
  pushSiapkanSW().then(pushAmbilLangganan).then(function (sub) {
    var data = sub.toJSON ? sub.toJSON() : sub;
    var kunci = currentUser.id + '|' + data.endpoint + '|' + new Date().toISOString().slice(0, 10);
    var tersimpan = '';
    try { tersimpan = localStorage.getItem('hh_push_tersimpan') || ''; } catch (e) {}
    if (tersimpan === kunci) return;
    return pushSimpanKeServer(sub);
  }).catch(function (err) {
    renderBannerNotifikasi('Notifikasi HP belum tersambung: ' + String((err && err.message) || err));
  });
}

// Uji kirim ke semua HP akun ini. Hasil (berhasil/gagal + sebab) ditampilkan.
function ujiNotifikasiPush(otomatis) {
  var status = document.getElementById('push-uji-status');
  if (status) { status.hidden = false; status.textContent = 'Mengirim notifikasi uji...'; }
  gasCall('ujiNotifikasiPush', [], function (r) {
    var pesan = (r && r.msg) || 'Tidak ada balasan dari server notifikasi';
    if (status) { status.hidden = false; status.textContent = pesan; }
    if (!otomatis || !(r && r.success)) showToast(pesan);
  }, function (err) {
    var pesan = 'Uji notifikasi gagal: ' + String((err && err.message) || err || 'koneksi');
    if (status) { status.hidden = false; status.textContent = pesan; }
    showToast(pesan);
  });
}

// Kartu status di layar Notifikasi: keadaan HP ini + tombol uji.
function renderKartuNotifikasiHp() {
  var el = document.getElementById('push-status-card');
  if (!el || !currentUser) return;
  var info = pushInfoPerangkat(pushEnvSekarang());
  var aktif = info.keadaan === 'AKTIF';
  el.innerHTML =
    '<div class="push-status-row"><div><b>Notifikasi HP</b><p>' +
      (aktif ? 'Aktif di perangkat ini.' : (pushIsiBanner(info) || { judul: 'Belum aktif' }).judul) +
    '</p></div>' +
    (aktif ? '<button type="button" class="btn btn-secondary btn-sm" onclick="ujiNotifikasiPush(false)">Kirim uji</button>'
           : (info.keadaan === 'MINTA_IZIN' ? '<button type="button" class="btn btn-primary btn-sm" onclick="aktifkanNotifikasi()">Nyalakan</button>' : '')) +
    '</div><p class="field-help" id="push-uji-status" hidden></p>';
  el.hidden = false;
}

// Saat keluar akun: lepas langganan supaya notifikasi akun ini berhenti di HP ini.
// selesai() dipanggil setelah server menghapus langganan (maks 4 detik).
function lepasLanggananPushSaatKeluar(selesai) {
  var sudah = false;
  function akhiri() { if (sudah) return; sudah = true; if (typeof selesai === 'function') selesai(); }
  setTimeout(akhiri, 4000);
  try { localStorage.removeItem('hh_push_tersimpan'); } catch (e) {}
  if (!('serviceWorker' in navigator)) { akhiri(); return; }
  navigator.serviceWorker.getRegistration('/').then(function (reg) {
    if (!reg || !reg.pushManager) return null;
    return reg.pushManager.getSubscription();
  }).then(function (sub) {
    if (!sub) { akhiri(); return; }
    var endpoint = sub.endpoint;
    gasCall('hapusPushSubscription', [endpoint], function () {
      sub.unsubscribe().catch(function () {});
      akhiri();
    }, function () { akhiri(); });
  }).catch(function () { akhiri(); });
}

// Notifikasi ditekan saat aplikasi sudah terbuka: sw.js mengirim pesan ke sini.
if (typeof navigator !== 'undefined' && navigator.serviceWorker && navigator.serviceWorker.addEventListener) {
  navigator.serviceWorker.addEventListener('message', function (e) {
    var d = e && e.data;
    if (!d || d.type !== 'hh-buka' || !d.url) return;
    try {
      var u = new URL(d.url, location.origin);
      if (typeof bukaTautanAplikasi === 'function') bukaTautanAplikasi(u.searchParams);
    } catch (err) {}
  });
}
