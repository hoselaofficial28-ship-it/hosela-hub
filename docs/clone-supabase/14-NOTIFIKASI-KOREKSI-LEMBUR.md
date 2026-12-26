# Notifikasi HP, Konfirmasi Pulang, Koreksi, dan Lembur

Dibuat 26 Desember 2026 untuk permintaan Ko tanggal 25 Desember: nomor 2–6 dan 8.
Nomor 1 dan 7 sudah terbit lebih dulu (commit 78fc80c).

## Isi fitur

| Nomor | Fitur | Di mana |
|---|---|---|
| 2 | Notifikasi HP (web push PWA). Banner "Nyalakan notifikasi" muncul setiap aplikasi dibuka sampai izin diberikan, dengan langkah singkat untuk Android dan iPhone. | `app/js/push.js`, `app/sw.js`, Edge Function `kirim-push`, migrasi 081 |
| 3 | Pengingat tap pulang: tepat di jam pulang, lalu 15 menit kemudian dengan tombol "Saya sudah pulang" / "Masih kerja / lembur". Lembur menunda pengingat sampai jam selesainya. | migrasi 083 (cron tiap menit) |
| 4 | Konfirmasi pulang (hanya hari itu s.d. 23:59): jam pulang maksimal jadwal atau lembur disetujui, alasan dari daftar, lokasi dan jam isi disimpan. Status "Pulang, menunggu verifikasi". | `app/js/absensi-saya.js`, migrasi 082 |
| 5 | Lembur: karyawan mengajukan (perkiraan selesai + alasan) atau atasan membuat lalu karyawan menekan Terima. Penyetuju bisa Setujui/Tolak/ubah jam. Dihitung dari tap pulang asli, maksimal jam disetujui. | `absensi-saya.js`, `persetujuan-absensi.js`, migrasi 082 |
| 6 | Menu Absensi Saya: hari bolong merah + "Ajukan koreksi". Batas H+1 12:00, maksimal 2x per bulan termasuk konfirmasi pulang, wajib foto atau saksi atasan, jam harus di dalam shift. Lewat batas hanya bisa disetujui Owner; tanpa persetujuan ditandai setengah hari (gaji tidak dipotong otomatis). Semua tercatat di rekap gaji. | `absensi-saya.js`, `payroll.js`, migrasi 082 |
| 8 | Tool MCP `masalah_absensi` (baca saja) untuk satu tanggal, akun Jaya diabaikan. | `supabase/functions/hosela-hub-mcp` v0.2.0 |

Penyetuju (keputusan Ko 26 Des): Owner + Finance saja. Lihat `DECISION-LOG.md`.

## Aturan yang bisa diubah tanpa ubah kode

Tabel `app_settings` (nilai teks):

| Kunci | Bawaan | Arti |
|---|---|---|
| `KOREKSI_MAKS_PER_BULAN` | `2` | jatah koreksi + konfirmasi pulang per bulan |
| `KOREKSI_BATAS_HARI` | `1` | batas koreksi H+n |
| `KOREKSI_BATAS_JAM` | `12:00` | jam batas koreksi (WIB) |
| `PENGINGAT_PULANG_MENIT_KEDUA` | `15` | jeda pengingat kedua |

Catatan: tampilan "Ditolak → Absen" di kalender dan MCP masih memakai konstanta
`BATAS_KOREKSI` (1 hari, 12:00). Bila batas diubah, ubah juga konstanta itu.

## Urutan pasang ke produksi (hanya setelah izin Ko)

1. Kunci dibuat sekali: `node supabase-clone/tools/buat-kunci-push.mjs`
   (hasil `supabase-clone/.env.push`, tidak masuk Git/Vercel).
2. Uji kering migrasi 081–083 di database live (satu transaksi yang dibatalkan).
3. Simpan `PUSH_CRON_SECRET` ke Vault dengan nama `push_cron_secret`.
4. Jalankan migrasi 081, 082, 083 (083 memasang cron `push-pengingat-pulang`).
5. Secrets Edge Function: `WEB_PUSH_VAPID_PUBLIC`, `WEB_PUSH_VAPID_PRIVATE`,
   `PUSH_CRON_SECRET` (dari `.env.push`).
6. Deploy Edge Function `kirim-push` dan `hosela-hub-mcp`.
7. Terbitkan frontend (versi aset `20261226d`) lewat folder bersih, lalu
   `node supabase-clone/tools/production-smoke.mjs`.
8. Uji di HP: buka aplikasi dari layar utama → Nyalakan → Notifikasi → Kirim uji.

## Batasan yang perlu diketahui

- iPhone: notifikasi hanya untuk aplikasi yang dipasang di layar utama (iOS 16.4+),
  dan tombol di notifikasi tidak tampil; menekan notifikasi membuka pilihan di aplikasi.
- Pengingat hanya untuk karyawan yang sudah tap masuk hari itu.
- Foto bukti koreksi ikut dihapus otomatis bersama foto absensi (retensi 3 hari);
  catatan pengajuannya tetap tersimpan.
