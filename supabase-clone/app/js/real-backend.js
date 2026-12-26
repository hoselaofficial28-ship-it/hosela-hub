// ============================================================================
// REAL BACKEND — aksi yang tersambung ke Supabase asli.
// ============================================================================
(function () {
  'use strict';

  function profileRow(p) { return Array.isArray(p) ? p[0] : p; }

  function workChecklistErrorMessage(error) {
    if (error && (error.code === 'PGRST202' ||
        /could not find the function public\.(get_owner_work_checklist|get_my_work_checklist|submit_absensi_camera_checked)/i.test(error.message || ''))) {
      return 'Fitur Checklist Kerja belum terpasang di Supabase yang terhubung. Migrasi database checklist perlu dijalankan terlebih dahulu.';
    }
    return (error && error.message) || 'Koneksi Supabase gagal.';
  }

  async function edgeFunctionErrorMessage(error, fallback) {
    try {
      if (error && error.context && typeof error.context.json === 'function') {
        var body = await error.context.json();
        if (body && body.msg) return String(body.msg);
        if (body && body.message) return String(body.message);
        if (body && body.error) return String(body.error);
      }
    } catch (e) {}
    return (error && error.message) ? String(error.message) : fallback;
  }

  var MONTH_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function fmtTanggalId(isoDate) {
    if (!isoDate) return '';
    var d = new Date(String(isoDate).substring(0, 10) + 'T12:00:00');
    return d.getDate() + ' ' + MONTH_ID[d.getMonth()] + ' ' + d.getFullYear();
  }
  function fmtTanggalJamId(isoDatetime) {
    if (!isoDatetime) return '';
    var d = new Date(isoDatetime);
    var jam = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return d.getDate() + ' ' + MONTH_ID[d.getMonth()] + ' ' + d.getFullYear() + ' ' + jam;
  }
  // Bulan berjalan dengan format key yang dipakai seluruh aplikasi: YYYY-MM
  function bulanKeySekarang() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  // Baris kehadiran bisa tercatat ganda di database (rekap + review Owner).
// Rapikan daftar denda/potongan supaya tidak tampil dan tidak dijumlah dua kali.
  // Buang baris kembar DI DALAM array yang sama. Antar-array tidak dikurangi
  // karena isinya bisa sama (detailTelat vs mingguList.detail.telat).
  function rapikanDendaRekap(b) {
    if (!b || typeof b !== 'object') return b;
    ['detailPotonganIzin', 'detailTelat', 'detailDendaSP', 'detailDendaManual', 'detailPotonganAbsen'].forEach(function (k) {
      if (!Array.isArray(b[k])) return;
      var seen = Object.create(null);
      var baru = [];
      b[k].forEach(function (d) {
        var kunci = (d.tanggal || '') + '|' + (d.jam || d.waktu || '') + '|' + (d.keterangan || '') + '|' + (d.nilai || '');
        if (seen[kunci]) return;
        seen[kunci] = 1;
        baru.push(d);
      });
      b[k] = baru;
    });
    return b;
  }

  var handlers = {
    validateLogin: async function (args) {
      var identifier = String(args[0] || '').trim(), password = args[1];
      if (!identifier) return { success: false, msg: 'Isi email atau nama pengguna' };
      var email = identifier;
      if (identifier.indexOf('@') === -1) {
        var resolved = await window.sb.rpc('resolve_login_email', { p_nama: identifier });
        if (resolved.error || !resolved.data) return { success: false, msg: 'Nama atau sandi salah' };
        email = resolved.data;
      }
      var signIn = await window.sb.auth.signInWithPassword({ email: email, password: password });
      if (signIn.error || !signIn.data.session) {
        var authMsg = (signIn.error && signIn.error.message) ? signIn.error.message : '';
        if (/email not confirmed/i.test(authMsg)) {
          return { success: false, msg: 'Akun sudah terdaftar, tetapi konfirmasi email Supabase masih aktif. Hubungi Owner untuk mengaktifkan akun.' };
        }
        return { success: false, msg: 'Nama atau sandi salah' };
      }
      var prof = await window.sb.rpc('get_my_profile');
      var p = profileRow(prof.data);
      if (prof.error || !p) { await window.sb.auth.signOut(); return { success: false, msg: 'Profil tidak ditemukan' }; }
      if (p.status !== 'AKTIF') {
        await window.sb.auth.signOut();
        var msg = 'Nama atau sandi salah';
        if (p.status === 'PENDING') msg = 'Akun kamu masih menunggu persetujuan Owner.';
        else if (p.status === 'DITOLAK') msg = 'Pendaftaran kamu ditolak. Hubungi Owner.';
        else if (p.status === 'NONAKTIF') msg = 'Akun kamu nonaktif. Hubungi Owner.';
        return { success: false, msg: msg };
      }
      return { success: true, isDefaultPassword: false, user: { id: p.id, nama: p.nama, bagian: p.bagian, jabatan: p.jabatan, legacyId: p.legacy_id || '', boleh_pilih_shift: !!p.boleh_pilih_shift } };
    },

    getDaftarOptions: async function () {
      var r = await window.sb.rpc('get_daftar_options');
      if (r.error) return { success: false, msg: r.error.message };
      return { success: true, data: r.data || {} };
    },

    daftarAkun: async function (args) {
      var nama = args[0], bagian = args[1], jabatan = args[2], sandi = args[3], email = args[4];
      if (!email) return { success: false, msg: 'Email wajib diisi (sistem baru butuh email untuk login).' };
      var r = await window.sb.auth.signUp({
        email: email, password: sandi,
        options: { data: { nama: nama, bagian: bagian, jabatan: jabatan } }
      });
      if (r.error) {
        var msg = r.error.message || 'Pendaftaran gagal';
        if (/already registered|already exists/i.test(msg)) msg = 'Email ini sudah terdaftar.';
        return { success: false, msg: msg };
      }
      // Jangan biarkan user "setengah login" sebelum di-approve Owner.
      try { await window.sb.auth.signOut(); } catch (e) {}
      return { success: true, msg: 'Pendaftaran berhasil! Akun langsung aktif dan bisa dipakai untuk login.' };
    },

    getRegistrasiPending: async function () {
      var r = await window.sb.rpc('get_registrasi_pending');
      if (r.error) return { data: [] };
      return { data: (r.data || []).map(function (row) {
        return { id: row.id, nama: row.nama, bagian: row.bagian, jabatan: row.jabatan, tglDaftar: new Date(row.tgl_daftar).toLocaleDateString('id-ID') };
      }) };
    },

    approveRegistrasi: async function (args) {
      var r = await window.sb.rpc('approve_registrasi', { p_user_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    tolakRegistrasi: async function (args) {
      var r = await window.sb.rpc('tolak_registrasi', { p_user_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args lama: [userId, nama, tipe, photoData, lat, lng, accuracy, clientTime]
    // photoData TIDAK dikirim ke sini (base64 besar tidak boleh masuk database).
    // Alurnya: tap disimpan dulu -> foto diunggah ke Supabase Storage privat
    // (js/photo-storage.js) -> metadata + tautan disimpan lewat
    // attachAbsensiPhoto di bawah.
    submitAbsensiCamera: async function (args) {
     var tipe = args[2], lat = args[4], lng = args[5], accuracy = args[6];
     // Absen memakai jalur biasa; checklist diisi SETELAH absen pulang (tidak memblokir).
     var r = await window.sb.rpc('submit_absensi_camera', {
      p_tipe: tipe, p_lat: lat, p_lng: lng, p_akurasi: Math.round(accuracy || 0),
     });
     if (r.error) return { success: false, msg: workChecklistErrorMessage(r.error) };
     return r.data;
    },

    // Simpan jawaban checklist setelah absen pulang (opsional, tidak memblokir).
    saveWorkChecklistAnswers: async function (args) {
     var r = await window.sb.rpc('save_my_work_checklist_answers', { p_answers: args[0] || [] });
     if (r.error) return { success: false, msg: workChecklistErrorMessage(r.error) };
     return r.data;
    },

  // Cek apakah hari ini sudah absen pulang tetapi checklist belum diisi.
    checkMyChecklistPending: async function () {
    var r = await window.sb.rpc('check_my_checklist_pending');
    if (r.error) return { success: false, pending: false, msg: workChecklistErrorMessage(r.error) };
    return r.data || { pending: false };
    },

    // Pengiriman dilakukan server-side supaya token bot tidak pernah masuk
    // bundle browser. Edge Function memverifikasi bahwa event milik user yang
    // sedang login, berasal dari kamera, dan berstatus DITERIMA.
    notifyAttendanceTelegram: async function (args) {
      var eventId = String(args[0] || '').trim();
      if (!eventId) return { success: false, msg: 'ID absensi tidak tersedia' };
      var r = await window.sb.functions.invoke('notify-attendance-telegram', {
        body: { eventId: eventId }
      });
      if (r.error) return { success: false, msg: await edgeFunctionErrorMessage(r.error, 'Notifikasi Telegram gagal dikirim') };
      return r.data || { success: false, msg: 'Tidak ada balasan dari layanan Telegram' };
    },

    testAttendanceTelegram: async function () {
      var r = await window.sb.functions.invoke('notify-attendance-telegram', {
        body: { test: true }
      });
      if (r.error) return { success: false, msg: await edgeFunctionErrorMessage(r.error, 'Uji Telegram gagal') };
      return r.data || { success: false, msg: 'Tidak ada balasan dari layanan Telegram' };
    },

    testEmployeeAttendanceTelegram: async function (args) {
      var r = await window.sb.functions.invoke('notify-attendance-telegram', {
        body: { test: true, testUserId: args[0], testType: args[1] || 'MASUK' }
      });
      if (r.error) return { success: false, msg: await edgeFunctionErrorMessage(r.error, 'Uji laporan absensi gagal') };
      return r.data || { success: false, msg: 'Tidak ada balasan dari layanan Telegram' };
    },

    // args: [eventId, path, url, mime, size, sha256, provider, capturedAt]
    attachAbsensiPhoto: async function (args) {
      var r = await window.sb.rpc('attach_absensi_photo', {
        p_event_id: args[0],
        p_path: args[1],
        p_url: args[2],
        p_mime: args[3] || 'image/jpeg',
        p_size: (args[4] === undefined || args[4] === null) ? null : args[4],
        p_sha256: args[5] || null,
        p_provider: args[6] || 'SUPABASE',
        p_captured_at: args[7] || null
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args: [eventId, errorText]
    markAbsensiPhotoFailed: async function (args) {
      var r = await window.sb.rpc('mark_absensi_photo_failed', {
        p_event_id: args[0], p_error: args[1] || 'Penyebab tidak diketahui'
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getAbsensiCameraToday: async function (args) {
      var userId = args[0];
      var today = new Date();
      var tgl = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
      var r = await window.sb.from('attendance_events')
        .select('id,tanggal,jam,tipe,status,jarak_kantor_meter,catatan,photo_url,photo_path,upload_status,upload_error,photo_provider')
        .eq('user_id', userId).eq('tanggal', tgl)
        .order('created_at', { ascending: false });
      if (r.error) return { success: false, data: [] };
      return { success: true, data: (r.data || []).map(function (row) {
        return { id: row.id, tanggal: row.tanggal, jam: row.jam, tipe: row.tipe, status: row.status, distance: row.jarak_kantor_meter, jarak: row.jarak_kantor_meter, catatan: row.catatan, fotoUrl: row.photo_url, photoPath: row.photo_path, uploadStatus: row.upload_status, uploadError: row.upload_error, provider: row.photo_provider };
      }) };
    },

    getIzinTelatReview: async function (args) {
      var r = await window.sb.rpc('get_late_reviews', {
        p_status: args[0] || 'MENUNGGU',
        p_bulan: args[1] || 'ALL'
      });
      if (r.error) throw r.error;
      var requests = await window.sb.rpc('get_pending_late_leave_requests', { p_bulan: args[1] || 'ALL' });
      if (requests.error) throw requests.error;
      var pending = Array.isArray(requests.data) ? requests.data : [];
      pending = pending.map(function(q) { return Object.assign({},(r.data || []).find(function(d) {return d.userId===q.userId && d.tanggal===q.tanggal;}) || {},q); });
      var rows = (r.data || []).filter(function(row) { return !pending.some(function(q) { return q.userId===row.userId && q.tanggal===row.tanggal; }); });
      return (args[0]==='ALL' || !args[0] || args[0]==='MENUNGGU' ? pending : []).concat(rows);
    },

    submitLateLeaveRequest: async function(args) {
      var r=await window.sb.rpc('submit_late_leave_request',{p_tanggal:args[0],p_alasan:args[1]});
      if(r.error) throw r.error; return r.data;
    },
    decideLateLeaveRequest: async function(args) {
      var r=await window.sb.rpc('decide_late_leave_request',{p_id:args[0],p_approve:args[1]});
      if(r.error) throw r.error; return r.data;
    },
    reviewIzinTelat: async function (args) {
      var r = await window.sb.rpc('review_late_attendance', {
        p_attendance_detail_id: args[0],
        p_jenis: args[1],
        p_durasi: Number(args[2] || 0),
        p_alasan: args[3] || '',
        p_catatan: args[4] || '',
        p_reviewer_name: args[5] || ''
      });
      if (r.error) throw r.error;
      return r.data || { success: false, msg: 'Tidak ada balasan dari database' };
    },

    processAbsensiAppToRekap: async function (args) {
      // Sejak 14 Okt 2026 (keputusan Ko): proses ini sekaligus menghitung SP +
      // denda SP, supaya aturan "telat 5x sebulan -> SP2 + denda Rp50.000"
      // benar-benar berjalan. Urutan di dalamnya: rekap absensi dulu, baru SP.
      var bulanKey = args[0];
      var r = await window.sb.rpc('process_absensi_lengkap', { p_bulan_key: bulanKey });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Kalender kehadiran dibangun dari tabel Supabase yang sudah dilindungi RLS.
    // Owner/Finance mendapat semua profil; karyawan otomatis hanya melihat dirinya.
    getAbsensiMatrix: async function (args) {
      return buildAttendanceMatrix(args[0], null);
    },

    getAbsensiMatrixUser: async function (args) {
      return buildAttendanceMatrix(args[1], args[0]);
    },

    updateAbsensiMatrixDay: async function (args) {
      var r = await window.sb.rpc('update_absensi_matrix_day', {
        p_user_id: args[0], p_tanggal: args[1], p_jam_masuk: args[2] || null,
        p_jam_pulang: args[3] || null, p_catatan: args[4] || ''
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    importAbsensiUploadToApp: async function (args) {
      var r = await window.sb.rpc('import_attendance_legacy_to_events', { p_bulan_key: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },


    // Pengajuan lembur pulang yang menunggu keputusan Owner.
    getOvertimeRequests: async function (args) {
      var r = await window.sb.rpc('get_pending_overtime_requests', { p_bulan: args[0] || 'ALL' });
      if (r.error) return { success: false, msg: r.error.message, data: [] };
      return { success: true, data: r.data || [] };
    },

    decideOvertimeRequest: async function (args) {
      var r = await window.sb.rpc('decide_overtime_request', { p_id: args[0], p_approve: !!args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // ===== Notifikasi HP (web push) — 26 Des 2026 =====
    // args: [endpoint, p256dh, auth, perangkat, userAgent]
    simpanPushSubscription: async function (args) {
      var r = await window.sb.rpc('simpan_push_subscription', {
        p_endpoint: args[0], p_p256dh: args[1], p_auth: args[2], p_perangkat: args[3] || 'lain', p_user_agent: args[4] || null
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    hapusPushSubscription: async function (args) {
      var r = await window.sb.rpc('hapus_push_subscription', { p_endpoint: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    ujiNotifikasiPush: async function () {
      var r = await window.sb.functions.invoke('kirim-push', { body: { uji: true } });
      if (r.error) return { success: false, msg: await edgeFunctionErrorMessage(r.error, 'Uji notifikasi gagal') };
      return r.data || { success: false, msg: 'Tidak ada balasan dari server notifikasi' };
    },

    // ===== Absensi Saya: konfirmasi pulang, koreksi, lembur — 26 Des 2026 =====
    getAbsensiSaya: async function (args) {
      var r = await window.sb.rpc('get_absensi_saya', { p_bulan: args[0] || bulanKeySekarang() });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    // args: [jam, alasanKode, alasan, lat, lng, akurasi, lokasiError]
    ajukanKonfirmasiPulang: async function (args) {
      var r = await window.sb.rpc('ajukan_konfirmasi_pulang', {
        p_jam: args[0], p_alasan_kode: args[1], p_alasan: args[2] || null,
        p_lat: args[3] == null ? null : args[3], p_lng: args[4] == null ? null : args[4],
        p_akurasi: args[5] == null ? null : Math.round(args[5]), p_lokasi_error: args[6] || null
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    // args: [tanggal, jamMasuk, jamPulang, alasanKode, alasan, buktiFoto, saksiId]
    ajukanKoreksiAbsensi: async function (args) {
      var r = await window.sb.rpc('ajukan_koreksi_absensi', {
        p_tanggal: args[0], p_jam_masuk: args[1] || null, p_jam_pulang: args[2] || null,
        p_alasan_kode: args[3], p_alasan: args[4] || null, p_bukti_foto: args[5] || null, p_saksi_id: args[6] || null
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    batalkanPengajuanAbsensi: async function (args) {
      var r = await window.sb.rpc('batalkan_pengajuan_absensi', { p_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    // args: [tanggal, jamSelesai, alasan]
    ajukanLembur: async function (args) {
      var r = await window.sb.rpc('ajukan_lembur', { p_tanggal: args[0] || null, p_jam_selesai: args[1], p_alasan: args[2] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    batalkanLemburPengajuan: async function (args) {
      var r = await window.sb.rpc('batalkan_lembur_pengajuan', { p_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    // args: [id, terima, alasan]
    jawabLemburAtasan: async function (args) {
      var r = await window.sb.rpc('jawab_lembur_atasan', { p_id: args[0], p_terima: !!args[1], p_alasan: args[2] || null });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    getPersetujuanAbsensi: async function () {
      var r = await window.sb.rpc('get_persetujuan_absensi');
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    // args: [id, setuju, catatan]
    putuskanPengajuanAbsensi: async function (args) {
      var r = await window.sb.rpc('putuskan_pengajuan_absensi', { p_id: args[0], p_setuju: !!args[1], p_catatan: args[2] || null });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    // args: [id, setuju, jamSelesai, catatan]
    putuskanLemburPengajuan: async function (args) {
      var r = await window.sb.rpc('putuskan_lembur_pengajuan', {
        p_id: args[0], p_setuju: !!args[1], p_jam_selesai: args[2] || null, p_catatan: args[3] || null
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    // args: [userId, tanggal, jamSelesai, alasan]
    buatLemburAtasan: async function (args) {
      var r = await window.sb.rpc('buat_lembur_atasan', { p_user_id: args[0], p_tanggal: args[1], p_jam_selesai: args[2], p_alasan: args[3] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },
    getCatatanAbsensiGaji: async function (args) {
      var r = await window.sb.rpc('get_catatan_absensi_gaji', { p_bulan: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return { success: true, data: r.data || {} };
    },

    getAbsensiRekap: async function (args) {
      var r = await window.sb.rpc('get_absensi_rekap', { p_user_id: args[0] });
      if (r.error) return { bulanIni: '', liburBulanIni: [], data: [], success: false, msg: r.error.message };
      if (r.data && Array.isArray(r.data.data)) r.data.data = r.data.data.map(rapikanDendaRekap);
      else if (Array.isArray(r.data)) r.data = r.data.map(rapikanDendaRekap);
      return r.data;
    },

    getAllAbsensiRekap: async function () {
      var r = await window.sb.rpc('get_all_absensi_rekap');
      if (r.error) return { minggu: '', data: [] };
      if (r.data && Array.isArray(r.data.data)) r.data.data = r.data.data.map(rapikanDendaRekap);
      else if (Array.isArray(r.data)) r.data = r.data.map(rapikanDendaRekap);
      return r.data;
    },

    // args lama: [userId, tgl, jenis, keterangan, linkFoto]
    submitIzin: async function (args) {
      var tgl = args[1], jenis = args[2], ket = args[3], foto = args[4];
      var r = await window.sb.rpc('submit_izin', { p_tanggal: tgl, p_jenis: jenis, p_keterangan: ket, p_link_foto: foto || null });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Return ARRAY langsung (bukan {success,data}) -- sesuai ekspektasi UI lama.
    getIzinKaryawan: async function (args) {
      var userId = args[0];
      var r = await window.sb.from('leave_requests')
        .select('id,tanggal,jenis,keterangan,status,link_foto')
        .eq('user_id', userId).order('submitted_at', { ascending: false }).limit(10);
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, tanggal: fmtTanggalId(row.tanggal), jenis: row.jenis, keterangan: row.keterangan, status: row.status, hasPhoto: !!row.link_foto };
      });
    },

    getIzinPending: async function () {
      var r = await window.sb.rpc('get_izin_pending');
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, userId: row.user_id, nama: row.nama, tanggal: fmtTanggalId(row.tanggal), jenis: row.jenis, keterangan: row.keterangan, linkFoto: row.link_foto || '' };
      });
    },

    // Riwayat keputusan tetap berada di leave_requests; ambil bertahap untuk Owner/Finance.
    getIzinHistory: async function (args) {
      var offset = Math.max(0, Number(args[0]) || 0);
      var r = await window.sb.from('leave_requests')
        .select('id,user_id,tanggal,jenis,keterangan,status,link_foto,reviewed_at,profiles!leave_requests_user_id_fkey(nama)')
        .in('status', ['DISETUJUI', 'DITOLAK'])
        .order('reviewed_at', { ascending: false })
        .range(offset, offset + 49);
      if (r.error) return { success: false, msg: r.error.message, rows: [] };
      return { success: true, rows: (r.data || []).map(function (row) {
        var profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
        return { id: row.id, userId: row.user_id, nama: profile && profile.nama || 'Karyawan',
          tanggal: fmtTanggalId(row.tanggal), jenis: row.jenis, keterangan: row.keterangan,
          status: row.status, linkFoto: row.link_foto || '' };
      }) };
    },

    // args lama: [izinId, status, actorNama] -- actorNama diabaikan, pakai auth.uid()
    approveIzin: async function (args) {
      var r = await window.sb.rpc('approve_izin', { p_izin_id: args[0], p_status: args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args: [kodeShift] -> PAGI / SIANG. Karyawan memilih shift sendiri (berlaku terus).
    pilihShiftSaya: async function (args) {
      var r = await window.sb.rpc('pilih_shift_saya', { p_kode: String(args[0] || '') });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Shift efektif hari ini + boleh ganti atau tidak (terkunci setelah absen masuk).
    // Simpan shift untuk tanggal-tanggal tertentu (kalender).
    simpanShiftHarian: async function (args) {
      var r = await window.sb.rpc('simpan_shift_harian', {
        p_user_id: args[0], p_items: args[1] || [],
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Jadwal efektif sebulan (dipakai pratinjau pada panel "Atur shift beberapa tanggal").
    getJadwalKaryawanBulan: async function (args) {
      var r = await window.sb.rpc('get_employee_schedule_month', {
        p_bulan: String(args[0] || ''), p_user_id: args[1] || null,
      });
      if (r.error) return { success: false, msg: r.error.message, data: [] };
      return { success: true, data: r.data || [] };
    },

    // Atur shift untuk rentang tanggal (termasuk tanggal yang sudah lewat),
    // dipakai untuk memperbaiki pembacaan absensi lama.
    simpanShiftRentang: async function (args) {
      var r = await window.sb.rpc('simpan_shift_rentang', {
        p_user_id: args[0], p_mulai: args[1], p_selesai: args[2],
        p_shift_kode: args[3], p_catatan: args[4] || null,
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Verifikasi kode OTP dari email reset (tidak membuka aplikasi otomatis).
    verifikasiKodeReset: async function (args) {
      var email = String(args[0] || '').trim();
      var kode = String(args[1] || '').replace(/\s+/g, '');
      if (!email || !kode) return { success: false, msg: 'Email dan kode wajib diisi.' };
      var r = await window.sb.auth.verifyOtp({ email: email, token: kode, type: 'recovery' });
      if (r.error) return { success: false, msg: r.error.message };
      var sesi = r.data && r.data.session;
      return { success: !!sesi || !!(r.data && r.data.user), email: email };
    },

    // Simpan sandi baru setelah kode terverifikasi, lalu keluar agar login ulang.
    simpanSandiBaruReset: async function (args) {
      var sandi = String(args[0] || '');
      if (sandi.length < 6) return { success: false, msg: 'Sandi minimal 6 karakter.' };
      var r = await window.sb.auth.updateUser({ password: sandi });
      if (r.error) return { success: false, msg: r.error.message };
      try { await window.sb.auth.signOut(); } catch (e) {}
      return { success: true };
    },

    // Izin memilih shift sendiri (dipakai untuk menampilkan menu "Shift Saya").
    getBolehPilihShift: async function () {
      var r = await window.sb.rpc('get_my_profile');
      if (r.error || !r.data) return { success: false, boleh: false };
      var p = Array.isArray(r.data) ? r.data[0] : r.data;
      return { success: true, boleh: !!(p && p.boleh_pilih_shift) };
    },

    // Simpan alasan/izin karyawan pada absen masuk hari itu.
    catatKeteranganAbsen: async function (args) {
      var r = await window.sb.rpc('catat_keterangan_absen', { p_tanggal: args[0], p_catatan: args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Shift Saya: jadwal efektif milik sendiri untuk beberapa tanggal.
    getShiftSayaRentang: async function (args) {
      var r = await window.sb.rpc('get_shift_saya_rentang', { p_dari: args[0], p_sampai: args[1] });
      if (r.error) return { success: false, msg: r.error.message, data: [] };
      return { success: true, data: r.data || [] };
    },

    // Shift Saya: pilih shift untuk satu tanggal (kemarin/hari ini/besok).
    pilihShiftTanggal: async function (args) {
      var r = await window.sb.rpc('pilih_shift_tanggal', { p_tanggal: args[0], p_kode: args[1] || null });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Kirim tautan reset kata sandi. HANYA ke email yang benar-benar terdaftar
    // pada profil karyawan AKTIF; email sembarang ditolak.
    resetPasswordEmail: async function (args) {
      var nilai = String(args[0] || '').trim();
      if (!nilai) return { success: false, msg: 'Isi email atau nama pengguna dulu.' };

      var email = '';
      if (nilai.indexOf('@') === -1) {
        // input nama pengguna -> cari email resmi milik akun itu
        var rNama = await window.sb.rpc('resolve_login_email', { p_nama: nilai });
        if (rNama.error || !rNama.data) {
          return { success: false, msg: 'Nama pengguna tidak ditemukan atau akun tidak aktif.' };
        }
        email = String(rNama.data);
      } else {
        // input email -> wajib cocok dengan email yang terdaftar
        var rCek = await window.sb.rpc('email_terdaftar', { p_email: nilai });
        if (rCek.error) {
          // fungsi verifikasi belum ada (migrasi 059 belum dijalankan)
          if (/does not exist|schema cache|PGRST202/i.test(String(rCek.error.message || ''))) {
            return { success: false, msg: 'Verifikasi email belum aktif. Untuk sementara masukkan NAMA PENGGUNA (bukan email).' };
          }
          return { success: false, msg: rCek.error.message };
        }
        if (rCek.data !== true) {
          return { success: false, msg: 'Email ini tidak terdaftar sebagai akun karyawan. Periksa kembali atau gunakan nama pengguna.' };
        }
        email = nilai;
      }

      var rKirim = await window.sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' });
      if (rKirim.error) return { success: false, msg: rKirim.error.message };
      return { success: true, email: email };
    },

    // Konfirmasi karyawan sudah membaca seluruh peraturan (dicatat di server).
    catatBacaPeraturan: async function (args) {
      var r = await window.sb.rpc('catat_baca_peraturan', { p_total_pasal: parseInt(args[0], 10) || 0 });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Status konfirmasi baca milik sendiri + ringkasan kepatuhan tim (Owner/Finance).
    getStatusBacaPeraturan: async function () {
      var r = await window.sb.rpc('get_status_baca_peraturan');
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Owner/Finance: daftar karyawan + status izin "pilih shift sendiri".
    getKaryawanPilihShift: async function () {
      var r = await window.sb.rpc('get_karyawan_pilih_shift');
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args: [userId, boleh] -> nyalakan/matikan izin pilih shift karyawan.
    setBolehPilihShift: async function (args) {
      var r = await window.sb.rpc('set_boleh_pilih_shift', { p_user_id: args[0], p_boleh: !!args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getShiftSaya: async function () {
      var r = await window.sb.rpc('get_shift_saya');
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getPayrollPreview: async function (args) {
      var r = await window.sb.rpc('get_payroll_preview', { p_bulan_key: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args lama: [bulanKey, actorNama] -- actorNama diabaikan, pakai auth.uid()
    createPayrollDraft: async function (args) {
      var r = await window.sb.rpc('create_payroll_draft', { p_bulan_key: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    syncPayrollAttendance: async function (args) {
      var r = await window.sb.rpc('refresh_payroll_from_attendance', { p_payroll_run_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    confirmPayroll: async function (args) {
      var r = await window.sb.rpc('confirm_payroll', { p_payroll_run_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    publishPayroll: async function (args) {
      var r = await window.sb.rpc('publish_payroll', { p_payroll_run_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    cancelPayroll: async function (args) {
      var r = await window.sb.rpc('cancel_published_payroll', { p_payroll_run_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getPayrollDetail: async function (args) {
      var r = await window.sb.rpc('get_payroll_detail', { p_payroll_detail_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    updatePayrollAdjustment: async function (args) {
      var r = await window.sb.rpc('update_payroll_adjustment', {
        p_payroll_detail_id: args[0], p_adjustment_plus: parseInt(args[1], 10) || 0,
        p_adjustment_minus: parseInt(args[2], 10) || 0, p_catatan: args[3] || ''
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Hapus SATU baris penyesuaian Finance (keputusan Ko 2026-10-17: penyesuaian menumpuk).
    hapusPayrollAdjustment: async function (args) {
      var r = await window.sb.rpc('hapus_payroll_adjustment', { p_item_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getPayrollEmployeeSlip: async function (args) {
      var r = await window.sb.rpc('get_payroll_employee_slip', { p_user_id: args[0] || null });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getPublishedPayrollSlips: async function () {
      var r = await window.sb.rpc('get_published_payroll_slips');
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args lama: [userId, payrollRunId]
    getPayrollEmployeeSlipDetail: async function (args) {
      var r = await window.sb.rpc('get_payroll_employee_slip_detail', { p_user_id: args[0], p_payroll_run_id: args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getRekapBulananSemua: async function (args) {
      var r = await window.sb.rpc('get_rekap_bulanan_semua', { p_bulan_key: args[0] });
      if (r.error) return { success: false, msg: r.error.message, data: [] };
      var hariKerja = await window.sb.rpc('calc_hari_kerja_efektif', { p_bulan_key: args[0] });
      return {
        success: true, bulan: args[0], hariKerja: (hariKerja.data) || 0,
        data: (r.data || []).map(function (row) {
          return {
            userId: row.user_id, nama: row.nama, bagian: row.bagian, jabatan: row.jabatan,
            hadir: row.hadir, telat: row.telat, absen: row.absen,
            lemburMinggu: row.lembur_minggu, lemburLibur: row.lembur_libur,
            bintang: row.bintang, skor: row.skor,
            totalDenda: row.total_denda, totalReward: row.total_reward, bonusKerajinan: row.bonus_kerajinan,
            gajiPokok: row.gaji_pokok, gajiHarian: row.gaji_harian
          };
        })
      };
    },

    // Query langsung (bukan RPC) -- RLS kpi_templates sudah izinkan baca semua.
    getKPITemplate: async function (args) {
      var jabatan = args[0];
      var r = await window.sb.from('kpi_templates').select('id,no_urut,indikator,keterangan').eq('jabatan', jabatan).order('no_urut');
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, no: row.no_urut, indikator: row.indikator, keterangan: row.keterangan };
      });
    },

    // Query langsung + grouping di JS -- RLS kpi_reports sudah izinkan baca sendiri.
    getKPILaporan: async function (args) {
      var userId = args[0];
      var r = await window.sb.from('kpi_reports')
        .select('minggu,kpi_template_id,indikator,selesai,catatan')
        .eq('user_id', userId).order('minggu', { ascending: false });
      if (r.error) return [];
      var weeks = {};
      var order = [];
      (r.data || []).forEach(function (row) {
        if (!weeks[row.minggu]) { weeks[row.minggu] = { minggu: row.minggu, items: [], selesai: 0, total: 0 }; order.push(row.minggu); }
        var w = weeks[row.minggu];
        w.items.push({ kpiId: row.kpi_template_id, indikator: row.indikator, selesai: row.selesai, catatan: row.catatan });
        w.total++;
        if (row.selesai) w.selesai++;
      });
      return order.slice(0, 4).map(function (k) { return weeks[k]; });
    },

    submitKPILaporan: async function (args) {
      var minggu = args[1], items = args[2];
      var r = await window.sb.rpc('submit_kpi_laporan', { p_minggu: minggu, p_items: items || [] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getPapanPeringkat: async function () {
      var r = await window.sb.rpc('get_papan_peringkat');
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return {
          id: row.id, nama: row.nama, jabatan: row.jabatan, bagian: row.bagian,
          bintang: row.bintang, skor: row.skor, finalScore: row.final_score,
          ranking: row.ranking, isRanking1: row.is_ranking1, apresiasi: row.apresiasi
        };
      });
    },

    // args lama: [nama, bagian, jabatan, email]. Lewat Edge Function (bukan
    // RPC) -- satu-satunya cara aman buat akun+password dari server.
    addKaryawanBaru: async function (args) {
      var nama = args[0], bagian = args[1], jabatan = args[2], email = args[3];
      var r = await window.sb.functions.invoke('add-karyawan', { body: { nama: nama, bagian: bagian, jabatan: jabatan, email: email } });
      if (r.error) {
        var msg = 'Gagal mendaftarkan karyawan';
        try { var body = await r.error.context.json(); if (body && body.msg) msg = body.msg; } catch (e) {}
        return { success: false, msg: msg };
      }
      return r.data;
    },

    // args lama: [actorId, bulanKey] -- actorId diabaikan, pakai auth.uid()
    getSalaryUsers: async function (args) {
      var r = await window.sb.rpc('get_salary_users', { p_bulan_key: args[1] || null });
      if (r.error) return { success: false, msg: r.error.message };
      return {
        success: true, bulan: args[1],
        data: (r.data || []).map(function (row) {
          return {
            id: row.id, nama: row.nama, bagian: row.bagian, jabatan: row.jabatan, status: row.status,
            gajiBulanan: row.gaji_bulanan, gajiBulanBerlaku: row.gaji_bulan_berlaku, bonusKerajinan: row.bonus_kerajinan,
            bulanBerlaku: row.bulan_berlaku, bulanSetting: row.bulan_setting, catatanSetting: row.catatan_setting
          };
        })
      };
    },

    // args lama: [actorId, userId, salary, bulanKey, note, bonusKerajinan]
    updateUserSalary: async function (args) {
      var r = await window.sb.rpc('update_user_salary', {
        p_user_id: args[1], p_salary: parseInt(args[2], 10) || 0, p_bulan_key: args[3] || null,
        p_note: args[4] || '', p_bonus_kerajinan: parseInt(args[5], 10) || 150000
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args lama: [actorId, bulanKey, items]
    updateSalaryUsersBatch: async function (args) {
      var r = await window.sb.rpc('update_salary_users_batch', { p_bulan_key: args[1] || null, p_items: args[2] || [] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args lama: [actorId, userId]
    deactivateSalaryUser: async function (args) {
      var r = await window.sb.rpc('deactivate_salary_user', { p_user_id: args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getAllUsers: async function () {
      var r = await window.sb.rpc('get_all_users');
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, nama: row.nama, bagian: row.bagian, jabatan: row.jabatan, status: row.status };
      });
    },

    // Tanggal mulai kerja milik sendiri (dipakai popup pertama kali masuk).
    getMyStartDate: async function () {
      var r = await window.sb.rpc('get_my_profile');
      if (r.error) return { success: false, tglMasuk: '' };
      var p = Array.isArray(r.data) ? r.data[0] : r.data;
      return { success: true, tglMasuk: (p && p.tgl_masuk) || '', harusIsi: !!(p && p.perlu_isi_tgl_masuk) };
    },

    setMyStartDate: async function (args) {
      var r = await window.sb.rpc('set_my_start_date', { p_tanggal: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    setUserStartDate: async function (args) {
      var r = await window.sb.rpc('set_user_start_date', { p_user_id: args[0], p_tanggal: args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Edge Function membersihkan foto Storage bila perlu, lalu menghapus akun permanen.
    hapusAkunKaryawan: async function (args) {
      var r = await window.sb.functions.invoke('delete-karyawan', { body: { userId: args[0] } });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getOwnerAccounts: async function () {
      var r = await window.sb.rpc('get_owner_accounts');
      if (r.error) throw r.error;
      return (r.data || []).map(function (row) {
        return {
          id: row.id, nama: row.nama, bagian: row.bagian, jabatan: row.jabatan,
          email: row.email, status: row.status,
          createdAt: fmtTanggalJamId(row.created_at), nonaktifAt: fmtTanggalJamId(row.nonaktif_at),
          tglMasuk: row.tgl_masuk || ''
        };
      });
    },

    setUserAccess: async function (args) {
      var r = await window.sb.rpc('set_user_access', { p_user_id: args[0], p_active: !!args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args lama: [userId] -- sama persis deactivate_salary_user, cuma beda jumlah argumen
    nonaktifkanUser: async function (args) {
      var r = await window.sb.rpc('deactivate_salary_user', { p_user_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getMyJobdesk: async function () {
      var r = await window.sb.rpc('get_my_jobdesk');
      if (r.error) return { success: false, msg: r.error.message };
      var row = profileRow(r.data);
      return row ? { success: true, data: row } : { success: true, data: null };
    },

    getOwnerJobdesks: async function () {
      var r = await window.sb.rpc('get_owner_jobdesks');
      if (r.error) return { success: false, data: [], msg: r.error.message };
      return { success: true, data: r.data || [] };
    },

    // Teguran & SP manual (migrasi 080). Owner/Finance; karyawan hanya getTeguranSaya.
    getTeguran: async function () {
      var r = await window.sb.rpc('get_teguran');
      if (r.error) return { success: false, msg: r.error.message };
      return { success: true, data: r.data || { karyawan: [], pasal: [] } };
    },

    // args: [userId, tingkat, tanggal, alasan, ruleId|null, link|null]
    beriTeguran: async function (args) {
      var r = await window.sb.rpc('beri_teguran', {
        p_user_id: args[0], p_tingkat: args[1], p_tanggal: args[2], p_alasan: args[3],
        p_rule_id: args[4] || null, p_link: args[5] || null
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    batalTeguran: async function (args) {
      var r = await window.sb.rpc('batal_teguran', { p_id: args[0], p_alasan: args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getTeguranSaya: async function () {
      var r = await window.sb.rpc('get_teguran_saya');
      if (r.error) return { success: false, msg: r.error.message };
      return { success: true, data: r.data || [] };
    },

    notifyTeguranTelegram: async function (args) {
      var r = await window.sb.functions.invoke('notify-teguran', { body: { id: args[0] } });
      if (r.error) return { success: false, msg: await edgeFunctionErrorMessage(r.error, 'Notifikasi Telegram teguran gagal dikirim') };
      return r.data || { success: false, msg: 'Tidak ada balasan dari layanan Telegram' };
    },

    // Kontrak & masa training (migrasi 079). RPC menolak selain Owner/Finance.
    getKontrakKaryawan: async function () {
      var r = await window.sb.rpc('get_kontrak_karyawan');
      if (r.error) return { success: false, msg: r.error.message, data: [] };
      return { success: true, data: r.data || [] };
    },

    // args: [idPeriode|null, userId, status, mulai, selesai, link, catatan]
    simpanKontrak: async function (args) {
      var r = await window.sb.rpc('simpan_kontrak', {
        p_id: args[0] || null, p_user_id: args[1], p_status: args[2], p_mulai: args[3], p_selesai: args[4],
        p_link: args[5] || null, p_catatan: args[6] || null
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args: [userId, mulaiKontrak, selesaiKontrak, link, catatan] — Training ditutup, Kontrak baru dibuat (satu langkah di database).
    loloskanTraining: async function (args) {
      var r = await window.sb.rpc('loloskan_training', {
        p_user_id: args[0], p_mulai: args[1], p_selesai: args[2], p_link: args[3] || null, p_catatan: args[4] || null
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    saveOwnerJobdesk: async function (args) {
      var r = await window.sb.rpc('upsert_jobdesk_link', {
        p_bagian: args[0], p_jabatan: args[1], p_link: args[2]
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getMyWorkChecklist: async function () {
      var r = await window.sb.rpc('get_my_work_checklist');
      if (r.error) return { success: false, msg: workChecklistErrorMessage(r.error), tasks: [] };
      return r.data;
    },

    getOwnerWorkChecklist: async function () {
      var r = await window.sb.rpc('get_owner_work_checklist');
      if (r.error) return { success: false, msg: workChecklistErrorMessage(r.error), tasks: [], people: [], roles: [] };
      return r.data;
    },

    saveWorkChecklistTask: async function (args) {
      var r = await window.sb.rpc('save_work_checklist_task', { p_payload: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    addWorkChecklistRole: async function (args) {
      var r = await window.sb.rpc('add_work_checklist_role', { p_bagian: args[0], p_jabatan: args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    setWorkChecklistUserRole: async function (args) {
      var r = await window.sb.rpc('set_work_checklist_user_role', {
        p_user_id: args[0], p_bagian: args[1], p_jabatan: args[2]
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getOwnerWorkChecklistReport: async function (args) {
      var r = await window.sb.rpc('get_owner_work_checklist_report', { p_from: args[0], p_to: args[1] });
      if (r.error) return { success: false, msg: r.error.message, rows: [] };
      return r.data;
    },

    getOfficeSettings: async function () {
      var r = await window.sb.rpc('get_office_settings');
      if (r.error) return { success: false, msg: r.error.message };
      return { success: true, data: r.data || {} };
    },

    setOfficeSettings: async function (args) {
      var r = await window.sb.rpc('set_office_settings', {
        p_lat: args[0], p_lng: args[1], p_radius: args[2]
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Query langsung -- RLS announcements sudah filter bagian sendiri/ALL otomatis.
    getPengumuman: async function (args) {
      var bagian = args[0];
      var r = await window.sb.from('announcements')
        .select('id,judul,isi,kategori,target_bagian,dibuat_oleh,created_at')
        .eq('status', 'AKTIF').order('created_at', { ascending: false });
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, judul: row.judul, isi: row.isi, kategori: row.kategori, targetBagian: row.target_bagian, dibuat: row.dibuat_oleh, tgl: fmtTanggalId(row.created_at) };
      });
    },

    // args lama: [userId, bagian]
    // Sebelumnya aksi ini belum ada di sini sehingga halaman utama memakai DATA
    // CONTOH (mock): nama "Bintang Bulan Ini" dan pengumuman bukan data asli.
    // Sekarang semua diambil dari Supabase (RLS otomatis membatasi ke data sendiri).
    getHomeData: async function (args) {
      var userId = args[0];
      var hasil = { success: true, pengumuman: [], rewards: [], notifCountByMenu: {}, profile: {}, anomaliPending: [] };
      var adaLibur = null;
      var r = await Promise.all([
        window.sb.from('announcements').select('id,judul,isi,kategori,created_at')
          .eq('status', 'AKTIF').order('created_at', { ascending: false }).limit(5),
        window.sb.from('notifications').select('menu').eq('user_id', userId).eq('status', 'BELUM'),
        window.sb.from('profiles').select('bintang,skor,final_score').eq('id', userId).maybeSingle(),
        window.sb.from('attendance_anomalies').select('id,tanggal,tipe,deadline')
          .eq('user_id', userId).eq('status', 'MENUNGGU').order('deadline', { ascending: true }),
        // Papan peringkat (RPC, wajib login) dipakai untuk "Bintang Bulan Ini".
        window.sb.rpc('get_papan_peringkat')
      ]);
      adaLibur = r.find(function (x) { return x && x.error; });

      // 1) Pengumuman terbaru
      (r[0].data || []).forEach(function (row) {
        hasil.pengumuman.push({ id: row.id, judul: row.judul, isi: row.isi, kategori: row.kategori, tgl: fmtTanggalId(row.created_at) });
      });

      // 2) Jumlah notifikasi belum dibaca per menu (dipakai badge di menu)
      (r[1].data || []).forEach(function (row) {
        var menu = row.menu || 's-notifikasi';
        hasil.notifCountByMenu[menu] = (hasil.notifCountByMenu[menu] || 0) + 1;
        hasil.notifCountByMenu['s-notifikasi'] = (hasil.notifCountByMenu['s-notifikasi'] || 0) + 1;
      });

      // 3) Profil sendiri (bintang & skor)
      if (r[2].data) hasil.profile = { bintang: r[2].data.bintang || 0, skor: r[2].data.skor || 0 };

      // 4) Anomali tap yang menunggu konfirmasi (milik sendiri)
      (r[3].data || []).forEach(function (row) {
        hasil.anomaliPending.push({
          id: row.id, tanggal: fmtTanggalId(row.tanggal), tipe: row.tipe,
          deadline: row.deadline ? fmtTanggalJamId(row.deadline) : '-'
        });
      });

      // 5) Bintang bulan ini = peringkat 1 papan peringkat (data ASLI, bukan contoh).
      //    Kalau belum ada yang punya nilai (final_score 0 semua), pakai yang
      //    bintang/skornya paling tinggi; kalau semua kosong juga, kartunya
      //    disembunyikan (memang belum ada penilaian).
      var papan = (r[4] && r[4].data) || [];
      var juara = papan[0];
      if (juara && Number(juara.final_score || 0) <= 0) {
        var adaNilai = papan.some(function (x) { return Number(x.bintang || 0) > 0 || Number(x.skor || 0) > 0; });
        juara = adaNilai ? papan.slice().sort(function (a, b) {
          return (Number(b.bintang || 0) - Number(a.bintang || 0)) || (Number(b.skor || 0) - Number(a.skor || 0));
        })[0] : null;
      }
      if (juara) {
        hasil.rewards = [{
          bulan: bulanKeySekarang(),
          nama: juara.nama,
          bagian: juara.bagian,
          alasan: juara.apresiasi || 'Peringkat teratas bulan ini',
          pesan: 'Skor ' + (juara.skor || 0) + '/100 · ' + (juara.bintang || 0) + ' bintang'
        }];
      }

      if (adaLibur) hasil.pesanGagal = adaLibur.error.message;
      return hasil;
    },

    // Badge jumlah pengajuan izin yang masih menunggu (Owner/Finance melihat semua,
    // karyawan otomatis hanya miliknya karena RLS).
    // Semua yang menunggu keputusan Owner: lembur, izin kedatangan, izin/sakit.
    getPersetujuanPendingCount: async function () {
      var hasil = { overtime: 0, lateLeave: 0, izin: 0, absensi: 0, total: 0 };
      try {
        var ov = await window.sb.rpc('get_pending_overtime_requests', { p_bulan: 'ALL' });
        if (!ov.error && Array.isArray(ov.data)) hasil.overtime = ov.data.length;
      } catch (e) {}
      try {
        var ll = await window.sb.rpc('get_pending_late_leave_requests', { p_bulan: 'ALL' });
        if (!ll.error && Array.isArray(ll.data)) hasil.lateLeave = ll.data.length;
      } catch (e) {}
      var iz = await window.sb.from('leave_requests').select('id', { count: 'exact', head: true }).eq('status', 'MENUNGGU');
      if (!iz.error) hasil.izin = iz.count || 0;
      // Konfirmasi pulang, koreksi, dan lembur dari aplikasi (26 Des). Gagal = 0 (fitur belum terpasang).
      try {
        var ko = await window.sb.from('attendance_corrections').select('id', { count: 'exact', head: true }).eq('status', 'MENUNGGU');
        var lb = await window.sb.from('lembur_pengajuan').select('id', { count: 'exact', head: true }).eq('status', 'MENUNGGU');
        hasil.absensi = (ko.error ? 0 : (ko.count || 0)) + (lb.error ? 0 : (lb.count || 0));
      } catch (e) {}
      hasil.total = hasil.overtime + hasil.lateLeave + hasil.izin + hasil.absensi;
      return hasil;
    },

    getIzinPendingCount: async function () {
      var r = await window.sb.from('leave_requests').select('id', { count: 'exact', head: true }).eq('status', 'MENUNGGU');
      if (r.error) return { count: 0 };
      return { count: r.count || 0 };
    },

    // args lama: [judul, isi, kategori, target, actorNama]
    addPengumuman: async function (args) {
      var r = await window.sb.rpc('add_pengumuman', { p_judul: args[0], p_isi: args[1], p_kategori: args[2], p_target_bagian: args[3] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getIde: async function () {
      var r = await window.sb.rpc('get_ide');
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, judul: row.judul, deskripsi: row.deskripsi, tgl: fmtTanggalId(row.tgl), status: row.status, feedback: row.feedback, nama: row.nama, bagian: row.bagian };
      });
    },

    // args lama: [userId, nama, judul, deskripsi] -- userId/nama diabaikan, pakai auth.uid()
    addIde: async function (args) {
      var judul = args[2], deskripsi = args[3];
      var r = await window.sb.from('team_ideas').insert({ user_id: (await window.sb.auth.getUser()).data.user.id, judul: judul, deskripsi: deskripsi });
      if (r.error) return { success: false, msg: r.error.message };
      return { success: true };
    },

    // Query langsung -- RLS holidays "semua baca".
    getKalenderLibur: async function () {
      var r = await window.sb.from('holidays').select('id,tanggal,nama,difasilitasi').order('tanggal', { ascending: false });
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, tanggal: fmtTanggalId(row.tanggal), nama: row.nama, difasilitasi: row.difasilitasi ? 'YA' : 'TIDAK' };
      });
    },

    // args lama: [tanggal, nama, actorNama]
    addLibur: async function (args) {
      var r = await window.sb.rpc('add_libur', { p_tanggal: args[0], p_nama: args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args lama: [id, actorNama]
    hapusLibur: async function (args) {
      var r = await window.sb.rpc('hapus_libur', { p_holiday_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Query langsung -- RLS rules "semua baca".
    getPeraturan: async function () {
      var r = await window.sb.from('rules').select('id,no_urut,kategori,isi').order('no_urut');
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, no: row.no_urut, kategori: row.kategori, isi: row.isi };
      });
    },

    savePeraturan: async function (args) {
      var r = await window.sb.rpc('save_rule', {
        p_id: args[0] || null, p_kategori: args[1], p_isi: args[2]
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args lama: [userId] -- query langsung, RLS notifications "baca sendiri".
    // ===== Aksi yang sebelumnya belum tersambung (masih pakai data contoh) =====

    // Panggilan "apakah server hidup" — cukup dijawab lokal, tidak perlu jaringan.
    ping: async function () {
      return { success: true };
    },

    // Pengaturan aplikasi (mis. LINK_PANDUAN). RLS app_settings: semua boleh baca.
    getPengaturan: async function () {
      var r = await window.sb.from('app_settings').select('key,value');
      if (r.error) return {};
      var cfg = {};
      (r.data || []).forEach(function (row) { cfg[row.key] = row.value; });
      return cfg;
    },

    // Daftar anggota satu bagian. RLS profiles: karyawan hanya melihat dirinya,
    // Owner/Finance melihat semua — jadi daftar ini otomatis terbatas.
    getStaffByBagian: async function (args) {
      var bagian = args[0];
      var r = await window.sb.from('profiles')
        .select('id,nama,jabatan,bagian').eq('bagian', bagian).eq('status', 'AKTIF').order('nama');
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, nama: row.nama, jabatan: row.jabatan, bagian: row.bagian };
      });
    },

    // Jobdesk (tautan dokumen) untuk satu jabatan. Kode lama mengembalikan SATU
    // objek { link }, bukan daftar.
    getJobdeskByJabatan: async function (args) {
      var jabatan = args[0];
      var r = await window.sb.from('jobdesks').select('id,jabatan,link').eq('jabatan', jabatan).limit(1);
      if (r.error || !r.data || !r.data.length) return {};
      return { id: r.data[0].id, jabatan: r.data[0].jabatan, link: r.data[0].link || '' };
    },

    // Ganti sandi: memakai Supabase Auth langsung. Sandi lama DIVERIFIKASI dengan
    // mencoba login ulang (sandi tidak pernah disimpan/dikirim ke server kita).
    // args lama: [userId, sandiLama, sandiBaru]
    gantiPIN: async function (args) {
      var sandiLama = String(args[1] || '');
      var sandiBaru = String(args[2] || '');
      if (sandiBaru.length < 6) return { success: false, msg: 'Sandi baru minimal 6 karakter' };
      var sesi = await window.sb.auth.getSession();
      var email = (sesi && sesi.data && sesi.data.session && sesi.data.session.user) ? sesi.data.session.user.email : '';
      if (!email) return { success: false, msg: 'Sesi login tidak ditemukan, coba login ulang' };
      var cek = await window.sb.auth.signInWithPassword({ email: email, password: sandiLama });
      if (cek.error) return { success: false, msg: 'Sandi lama tidak cocok' };
      var up = await window.sb.auth.updateUser({ password: sandiBaru });
      if (up.error) return { success: false, msg: up.error.message };
      return { success: true };
    },

    // Ubah email: Supabase mengirim tautan konfirmasi ke email BARU, jadi email
    // baru belum aktif sebelum dikonfirmasi — pesannya disampaikan apa adanya.
    // args lama: [userId, email]
    updateEmail: async function (args) {
      var email = String(args[1] || '').trim();
      if (!email || email.indexOf('@') === -1) return { success: false, msg: 'Email tidak valid' };
      var up = await window.sb.auth.updateUser({ email: email });
      if (up.error) return { success: false, msg: up.error.message };
      return { success: true, msg: 'Cek email baru untuk konfirmasi' };
    },

    // Tap anomali yang menunggu konfirmasi (Owner/Finance).
    getAnomaliPending: async function () {
      var r = await window.sb.rpc('get_anomali_pending');
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, userId: row.user_id, nama: row.nama, tanggal: row.tanggal, jam: row.jam, tipe: row.tipe, deadline: row.deadline };
      });
    },

    // args lama: [anomId, status] — status NORMAL atau DENDA
    konfirmasiAnomali: async function (args) {
      var r = await window.sb.rpc('konfirmasi_anomali', { p_anom_id: args[0], p_status: args[1] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Penghargaan & denda manual (Owner/Finance).
    getSanksiManual: async function () {
      var r = await window.sb.rpc('get_sanksi_manual');
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, userId: row.user_id, nama: row.nama, tipe: row.tipe, keterangan: row.keterangan, nominal: row.nominal, tgl: row.tgl };
      });
    },

    // args lama: [actorNama, userId, tipe, nominal, keterangan, bulanKey]
    addSanksiManual: async function (args) {
      var r = await window.sb.rpc('add_sanksi_manual', {
        p_target_user_id: args[1], p_tipe: args[2],
        p_nominal: parseInt(args[3], 10) || 0, p_keterangan: args[4] || ''
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // args lama: [detailId]
    batalSanksiManual: async function (args) {
      var r = await window.sb.rpc('batal_sanksi_manual', { p_detail_id: args[0] });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    // Impor data absensi lama (fingerprint) untuk satu bulan.
    processAbsensiUpload: async function (args) {
      var bulan = args && args[0] ? args[0] : bulanKeySekarang();
      var r = await window.sb.rpc('import_attendance_legacy_to_events', { p_bulan_key: bulan });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    getNotifikasi: async function (args) {
      var userId = args[0];
      var r = await window.sb.from('notifications')
        .select('id,judul,isi,tipe,status,created_at,menu')
        .eq('user_id', userId).order('created_at', { ascending: false }).limit(30);
      if (r.error) return [];
      return (r.data || []).map(function (row) {
        return { id: row.id, judul: row.judul, isi: row.isi, tipe: row.tipe, dibaca: row.status === 'SUDAH', tgl: fmtTanggalJamId(row.created_at), menu: row.menu };
      });
    },

    // args lama: [notifId]
    hapusNotifikasi: async function (args) {
      var r = await window.sb.rpc('hapus_notifikasi', { p_notif_id: args[0] });
      if (r.error) return { success: false };
      return r.data;
    },

    // args lama: [userId]
    hapusSemuaNotifikasi: async function () {
      var r = await window.sb.rpc('hapus_semua_notifikasi');
      if (r.error) return { success: false };
      return r.data;
    },

    // args lama: [keterangan]
    triggerNotifPeraturan: async function (args) {
      var r = await window.sb.rpc('trigger_notif_peraturan', { p_keterangan: args[0] || '' });
      if (r.error) return { success: false };
      return r.data;
    },

    // args lama: [notifId]
    tandaiDibaca: async function (args) {
      var r = await window.sb.rpc('tandai_dibaca', { p_notif_id: args[0] });
      if (r.error) return { success: false };
      return r.data;
    },

    // args lama: [userId, menu] -- userId diabaikan, RPC pakai auth.uid() sendiri.
    tandaiMenuDibaca: async function (args) {
      var r = await window.sb.rpc('tandai_menu_dibaca', { p_menu: args[1] });
      if (r.error) return { success: false };
      return r.data;
    },

    getShiftManagementData: async function (args) {
      var r = await window.sb.rpc('get_shift_management_data', { p_tanggal: args[0] || null });
      if (r.error) return { success: false, msg: r.error.message };
      return Object.assign({ success: true }, r.data || {});
    },

    bulkAssignEmployeeShift: async function (args) {
      var r = await window.sb.rpc('bulk_assign_employee_shift', {
        p_user_ids: args[0] || [],
        p_shift_id: args[1],
        p_berlaku_mulai: args[2],
        p_catatan: args[3] || ''
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    saveShiftTemplate: async function (args) {
      var r = await window.sb.rpc('save_shift_template', {
        p_shift_id: args[0],
        p_nama: args[1],
        p_jam_masuk: args[2],
        p_jam_pulang: args[3]
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    },

    saveEmployeeShiftOverride: async function (args) {
      var r = await window.sb.rpc('save_employee_shift_override', {
        p_user_id: args[0],
        p_shift_id: args[1],
        p_tanggal: args[2],
        p_catatan: args[3] || ''
      });
      if (r.error) return { success: false, msg: r.error.message };
      return r.data;
    }
  };

  function attendanceDayCell(user, day) {
    if (!user.days[day]) user.days[day] = { masuk: '', pulang: '', absen: false, telat: false, lembur: false, anomali: false, rejected: false, rows: [] };
    return user.days[day];
  }

  function attendanceTime(value) {
    return value ? String(value).substring(0, 8) : '';
  }

  function attendanceMinutes(value) {
    var m = String(value || '').match(/^(\d{1,2}):(\d{2})/);
    return m ? (parseInt(m[1], 10) * 60 + parseInt(m[2], 10)) : null;
  }

  function attendanceScheduleForDate(schedules, dateKey) {
    var found = (schedules || []).find(function (s) { return dateKey >= s.dari && dateKey <= s.sampai; });
    return found || { jam_masuk: '08:00:00', jam_pulang: '18:00:00' };
  }

  // ===== Absen otomatis (25 Des 2026, permintaan Ko) =====
  // Hari kerja tanpa catatan apa pun langsung tampil "Absen" begitu jam pulang
  // jadwalnya lewat, tanpa menunggu "Proses ke Rekap Resmi". Hari kerja mengikuti
  // proses rekap gaji (process_absensi_app_to_rekap): bukan Minggu, bukan libur
  // difasilitasi, Owner/Finance tidak dihitung, tanggal sebelum tgl_masuk tidak
  // dihitung. Tambahan: tanggal sebelum akun dibuat tidak dianggap absen.
  // Hanya tampilan: database dan gaji tidak diubah dari sini.
  var WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

  // ----- Pengaturan aturan absensi (mudah diubah) -----
  // Akun tes = bukan karyawan sungguhan: tidak pernah dianggap Absen otomatis.
  // Tambah/hapus ID profil di sini. Daftar yang SAMA ada di
  // supabase/functions/hosela-hub-mcp/mcp.ts (AKUN_TES); tes memastikan keduanya sama.
  var AKUN_TES = {
    '7d1e3f88-1b10-4486-9361-e38211376330': 'Jaya (akun tes pemilik)'
  };
  // Hari kerja yang hanya punya tap DITOLAK tetap tampil "Ditolak" sampai batas
  // koreksi (H+1 jam 12:00 WIB). Lewat batas tanpa koreksi (Owner memperbaiki
  // lewat Kelola Kehadiran) = Absen. Hitungan gaji tidak berubah: rekap gaji
  // sudah menganggap hari tanpa tap masuk diterima sebagai absen.
  var BATAS_KOREKSI = { hariSesudah: 1, jam: '12:00' };

  function attendanceWibNow(nowMs) {
    var wib = new Date((typeof nowMs === 'number' ? nowMs : Date.now()) + WIB_OFFSET_MS);
    return { tanggal: wib.toISOString().slice(0, 10), menit: wib.getUTCHours() * 60 + wib.getUTCMinutes() };
  }

  function attendanceWibDate(value) {
    if (!value) return '';
    var t = new Date(value).getTime();
    return isFinite(t) ? new Date(t + WIB_OFFSET_MS).toISOString().slice(0, 10) : '';
  }

  // Sel kosong = kalender akan menulis "Belum ada data".
  function attendanceCellEmpty(cell) {
    if (!cell) return true;
    return !cell.masuk && !cell.pulang && !cell.absen && !cell.telat && !cell.lembur && !cell.anomali &&
      !cell.rejected && !cell.leaveApproved && !cell.izinTelat && !(cell.rows && cell.rows.length);
  }

  // Batas koreksi untuk tanggal dateKey, contoh "2026-12-25 12:00" (WIB).
  function attendanceBatasKoreksi(dateKey) {
    var p = dateKey.split('-');
    var hari = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + BATAS_KOREKSI.hariSesudah)).toISOString().slice(0, 10);
    return hari + ' ' + BATAS_KOREKSI.jam;
  }

  function attendanceLewatBatas(batas, now) {
    var tanggal = batas.slice(0, 10), menit = attendanceMinutes(batas.slice(11));
    if (tanggal !== now.tanggal) return tanggal < now.tanggal;
    return menit !== null && now.menit >= menit;
  }

  // Hanya ada tap DITOLAK (tanpa tap diterima, izin, atau anomali).
  function attendanceHanyaTapDitolak(cell) {
    return !!(cell && cell.rejected && !cell.masuk && !cell.pulang && !cell.leaveApproved && !cell.anomali && !cell.izinTelat);
  }

  function attendanceJamPulangLewat(dateKey, jadwalPulang, now) {
    if (dateKey < now.tanggal) return true;
    if (dateKey > now.tanggal) return false;
    var pulang = attendanceMinutes(jadwalPulang);
    return pulang !== null && now.menit >= pulang;
  }

  function attendanceAutoAbsen(user, bulanKey, totalDays, scheduleMap, holidaySet, now) {
    if (user.bagian === 'Owner' || user.bagian === 'Finance' || AKUN_TES[user.id]) return;
    var akunDibuat = attendanceWibDate(user.createdAt);
    for (var day = 1; day <= totalDays; day++) {
      var dateKey = bulanKey + '-' + String(day).padStart(2, '0');
      if (user.tglMasuk && dateKey < user.tglMasuk) continue;
      if (akunDibuat && dateKey < akunDibuat) continue;
      if (new Date(dateKey + 'T12:00:00').getDay() === 0 || holidaySet[dateKey]) continue;
      var ada = user.days[day];
      if (attendanceHanyaTapDitolak(ada)) {
        ada.batasKoreksi = attendanceBatasKoreksi(dateKey);
        if (attendanceLewatBatas(ada.batasKoreksi, now)) {
          ada.rejected = false; // kalender membaca "Ditolak" sebelum "Absen"
          ada.absen = true;
          ada.absenOtomatis = true;
          ada.absenSebab = 'TAP_DITOLAK';
        }
        continue;
      }
      if (!attendanceCellEmpty(ada)) continue;
      var schedule = scheduleMap[user.id + '|' + dateKey] || { jamPulang: '18:00' };
      var jadwalPulang = attendanceTime(schedule.jamPulang).substring(0, 5) || '18:00';
      if (!attendanceJamPulangLewat(dateKey, jadwalPulang, now)) continue;
      var cell = attendanceDayCell(user, day);
      cell.absen = true;
      cell.absenOtomatis = true;
      cell.absenSebab = 'TANPA_TAP';
    }
  }

  async function buildAttendanceMatrix(bulanKey, targetUserId) {
    bulanKey = String(bulanKey || '');
    if (!/^\d{4}-\d{2}$/.test(bulanKey)) return { success: false, msg: 'Bulan tidak valid' };
    var start = bulanKey + '-01';
    var parts = bulanKey.split('-');
    var end = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10), 0);
    var endKey = end.getFullYear() + '-' + String(end.getMonth() + 1).padStart(2, '0') + '-' + String(end.getDate()).padStart(2, '0');

    function profilesForMatrix(withStartDate) {
      var query = window.sb.from('profiles').select(withStartDate ? 'id,nama,bagian,jabatan,tgl_masuk,created_at' : 'id,nama,bagian,jabatan,created_at').eq('status', 'AKTIF').order('nama');
      return targetUserId ? query.eq('id', targetUserId) : query.not('bagian', 'in', '(Owner,Finance)');
    }
    var results = await Promise.all([
      profilesForMatrix(true),
      window.sb.from('attendance_events').select('id,user_id,tanggal,jam,tipe,status,source,catatan').gte('tanggal', start).lte('tanggal', endKey).order('created_at'),
      window.sb.from('attendance_details').select('id,user_id,tanggal,waktu,tipe,keterangan').gte('tanggal', start).lte('tanggal', endKey),
      window.sb.from('attendance_anomalies').select('id,user_id,tanggal,tipe,status').gte('tanggal', start).lte('tanggal', endKey).eq('status', 'MENUNGGU'),
      window.sb.rpc('get_employee_schedule_month', { p_bulan: bulanKey, p_user_id: targetUserId || null }),
      window.sb.rpc('get_late_leave_calendar', { p_bulan: bulanKey }),
      window.sb.from('leave_requests').select('user_id,tanggal,jenis,keterangan,status').eq('status', 'DISETUJUI').gte('tanggal', start).lte('tanggal', endKey),
      window.sb.from('holidays').select('tanggal,difasilitasi').gte('tanggal', start).lte('tanggal', endKey)
    ]);
    // Frontend bisa terbit beberapa menit sebelum migration tanggal masuk.
    // Selama kolom belum ada, kalender lama tetap dapat dibaca.
    if (results[0].error && /tgl_masuk/i.test(results[0].error.message || '')) {
      results[0] = await profilesForMatrix(false);
    }
    var failed = results.find(function (x) { return x.error; });
    if (failed) return { success: false, msg: failed.error.message };

    var users = (results[0].data || []).map(function (p) { return { id: p.id, nama: p.nama, bagian: p.bagian, jabatan: p.jabatan, tglMasuk: p.tgl_masuk || '', createdAt: p.created_at || '', days: {} }; });
    var userMap = {};
    users.forEach(function (u) { userMap[u.id] = u; });
    var totalMasuk = 0, totalPulang = 0;

    (Array.isArray(results[5].data) ? results[5].data : []).forEach(function(row) {
      var u=userMap[row.userId]; if(!u) return;
      attendanceDayCell(u,parseInt(String(row.tanggal).slice(8,10),10)).leaveNote=row;
    });

    (results[2].data || []).forEach(function (row) {
      var u = userMap[row.user_id]; if (!u) return;
      var day = parseInt(String(row.tanggal).substring(8, 10), 10), cell = attendanceDayCell(u, day);
      if (row.tipe === 'ABSEN') cell.absen = true;
      else if (row.tipe === 'TELAT') cell.telat = true;
      else if (row.tipe === 'IZIN_TELAT') cell.izinTelat = true;
      else if (row.tipe === 'LEMBUR_PULANG' || row.tipe === 'LEMBUR_MINGGU' || row.tipe === 'LEMBUR_LIBUR') cell.lembur = true;
    });
    (results[3].data || []).forEach(function (row) {
      var u = userMap[row.user_id]; if (!u) return;
      var cell = attendanceDayCell(u, parseInt(String(row.tanggal).substring(8, 10), 10));
      cell.anomali = true; cell.absen = false; cell.anomaliTipe = row.tipe || '';
    });
    (results[1].data || []).forEach(function (row) {
      var u = userMap[row.user_id]; if (!u) return;
      var day = parseInt(String(row.tanggal).substring(8, 10), 10), cell = attendanceDayCell(u, day);
      var jam = attendanceTime(row.jam), tipe = String(row.tipe || '').toUpperCase();
      cell.rows.push({ id: row.id, tipe: tipe, jam: jam, status: row.status, source: row.source, catatan: row.catatan || '' });
      if (row.status !== 'DITERIMA') { cell.rejected = true; return; }
      if (tipe === 'ABSEN') { cell.masuk = ''; cell.pulang = ''; cell.absen = new Date(row.tanggal + 'T12:00:00').getDay() !== 0; cell.rejected = false; return; }
      cell.absen = false;
      if (tipe === 'MASUK') { cell.masuk = jam; totalMasuk++; }
      if (tipe === 'PULANG') { cell.pulang = jam; totalPulang++; }
    });
    (results[6].data || []).forEach(function (row) {
      var u = userMap[row.user_id]; if (!u) return;
      var day = parseInt(String(row.tanggal).substring(8, 10), 10);
      var cell = attendanceDayCell(u, day);
      cell.leaveApproved = row.jenis;
      cell.leaveApprovedReason = row.keterangan || '';
    });
    var employeeSchedules = results[4].data || [];
    var employeeScheduleMap = {};
    employeeSchedules.forEach(function (row) {
      // RPC mengirim tanggal sebagai "2026-11-02T00:00:00+00:00"; kunci pencarian memakai
      // "2026-11-02". Tanpa normalisasi ini, jadwal shift tidak pernah terpakai dan semua
      // hari dihitung memakai jam bawaan 08:00-18:00 (penyebab Shift Siang selalu "telat").
      var kunciTanggal = String(row.tanggal || '').slice(0, 10);
      if (row.userId && kunciTanggal) employeeScheduleMap[String(row.userId) + '|' + kunciTanggal] = row;
    });
    // Libur yang difasilitasi bukan hari kerja (sama dengan proses rekap gaji).
    var holidaySet = {};
    (results[7].data || []).forEach(function (row) {
      if (row.difasilitasi !== false) holidaySet[String(row.tanggal || '').slice(0, 10)] = true;
    });
    var nowWib = attendanceWibNow();
    users.forEach(function (u) {
      if (u.tglMasuk) {
        Object.keys(u.days).forEach(function (day) {
          if (bulanKey + '-' + String(day).padStart(2, '0') < u.tglMasuk) delete u.days[day];
        });
      }
      attendanceAutoAbsen(u, bulanKey, end.getDate(), employeeScheduleMap, holidaySet, nowWib);
      Object.keys(u.days).forEach(function (day) {
        var cell = u.days[day], dateKey = bulanKey + '-' + String(day).padStart(2, '0');
        var schedule = employeeScheduleMap[u.id + '|' + dateKey] || { jamMasuk: '08:00', jamPulang: '18:00', shiftName: 'Shift Pagi' };
        cell.jadwalMasuk = attendanceTime(schedule.jamMasuk).substring(0, 5) || '08:00';
        cell.jadwalPulang = attendanceTime(schedule.jamPulang).substring(0, 5) || '18:00';
        cell.shiftName = schedule.shiftName || 'Shift Pagi';
        if (cell.masuk && cell.pulang) cell.anomali = false;
        if (cell.anomali || cell.masuk || cell.pulang) cell.absen = false;
        var actual = attendanceMinutes(cell.masuk), required = attendanceMinutes(cell.jadwalMasuk);
        if (!cell.izinTelat && actual !== null && required !== null && new Date(dateKey + 'T12:00:00').getDay() !== 0 && actual > required) cell.telat = true;
      });
    });
    return { success: true, version: 'attendance-matrix-supabase-20261012', sources: ['attendance_details','attendance_events'], bulan: bulanKey, days: end.getDate(), users: users, totalMasuk: totalMasuk, totalPulang: totalPulang };
  }

  window.realBackendHandles = function (action) { return Object.prototype.hasOwnProperty.call(handlers, action); };
  window.realBackend = function (action, args) { return handlers[action](args || []); };
})();
