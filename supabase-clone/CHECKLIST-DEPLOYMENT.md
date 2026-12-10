# Checklist Kerja — pemasangan dan penggunaan

Fitur ini berada di `supabase-clone/app` dan memakai database Supabase. Tidak perlu deploy Google Apps Script.

Pratinjau tampilan Owner tanpa menulis ke Supabase tersedia saat server lokal hidup di `http://127.0.0.1:8787/__preview/checklist`. Halaman ini memakai data contoh. Perubahan di pratinjau hanya berlaku selama halaman terbuka dan tidak dikirim ke Supabase.

## Sebelum memasang

1. Pastikan project Supabase yang dibuka memang milik **Hosela Hub produksi** dan cocok dengan URL/Project ID di pengaturan deployment yang saat ini dipakai Vercel. Periksa juga migrasi terakhir yang sudah aktif. Riwayat migrasi lokal belum otomatis menjadi bukti bahwa semua migrasi sudah terpasang di produksi.
2. Buat backup database melalui menu **Database → Backups** di Supabase. Simpan juga versi frontend yang sedang aktif.
3. Coba tiga berkas migrasi dan frontend di project pengujian bila tersedia. Jangan memakai akun atau absensi karyawan produksi sebagai data uji.

## Urutan pemasangan

Urutan penting karena kode lama masih memanggil fungsi absensi lama.

1. Di **Supabase Dashboard → SQL Editor**, buka dan jalankan `supabase/migrations/20261130000071_work_checklists.sql`. Ini membuat tabel, hak akses, fungsi, serta pilihan jabatan **Admin Gudang 1** dan **Admin Gudang 2**. Berkas ini tidak mengubah jabatan karyawan yang sudah ada.
2. Terbitkan isi folder `app/` ke deployment Vercel Hosela Hub, sesuai alur deploy frontend yang biasa dipakai. Pastikan versi aplikasi di browser menjadi `20261130g`. Setelah deploy, muat ulang aplikasi pada HP karyawan; jika masih memakai versi lama, tutup aplikasi lalu buka lagi.
3. Di **Supabase Dashboard → SQL Editor**, jalankan `supabase/migrations/20261130000072_seed_gudang_checklists.sql`. Ini menambah **39 tugas awal**: 14 Kepala Gudang, 13 Admin Gudang 1, 12 Admin Gudang 2. Tugas Admin Marketplace dan Live Streaming ditambahkan Owner dari aplikasi setelah SOP masing-masing ditentukan.
4. Uji dengan akun pengujian: buka **Checklist Kerja**, pastikan tugas sesuai jabatan, lalu uji **Absen Pulang** dalam lingkungan pengujian. Periksa bahwa jawaban dan event absensi sama-sama tercatat. Uji hari/jam mingguan serta tanggal bulanan dengan jam server pengujian atau skenario tanggal yang disiapkan; jangan mengubah jam produksi.
5. Setelah semua perangkat memakai frontend baru, jalankan `supabase/migrations/20261130000073_enforce_work_checklist_checkout.sql` di **SQL Editor**. Ini menutup pemanggilan fungsi absensi lama tanpa checklist. Perangkat yang masih memakai versi lama harus memuat ulang aplikasi.

Ketiga migrasi belum dijalankan oleh Codex di database produksi. Pengujian SQL pada server Supabase masih diperlukan saat pemasangan.

## Cara Owner mengatur checklist

1. Masuk sebagai Owner, buka menu **Checklist Kerja**.
2. Pilih **Bagian**, lalu **Posisi / jabatan**. Halaman hanya menampilkan pekerjaan yang berlaku untuk posisi tersebut, terpisah dalam kelompok Harian, Mingguan, Bulanan, dan Saat ada kejadian.
3. Tekan **+ Tambah Tugas** untuk pekerjaan baru. Formulir muncul di atas daftar; posisi yang sedang dipilih langsung menjadi penerimanya. Isi nama, petunjuk, jadwal, jam bila perlu, serta **Tanggal mulai berlaku**, lalu tekan **Simpan Tugas**. Buka **Atur penerima lain** hanya jika tugas yang sama perlu diberikan ke posisi atau bagian lain.
4. Tekan nama pekerjaan untuk membuka formulir tepat di bawah barisnya. Tekan nama itu lagi untuk menutup tanpa menyimpan; tombol **Simpan Perubahan** akan menutupnya otomatis. Petunjuk tampil sebagai cuplikan singkat di baris. Ubah jadwal atau tanggal mulai berlaku pada formulir yang sama. Tekan **Hapus** untuk mengeluarkannya dari checklist aktif. Hapus tidak menghilangkan jawaban lama. Centang **Tampilkan tugas yang dihapus** untuk melihat dan memulihkannya.
5. Untuk menghapus beberapa tugas, centang kotak di kiri tugas yang diinginkan, lalu tekan **Hapus yang dipilih**. Tombol **Pilih semua** dan **Batal pilih** tersedia setelah ada satu pilihan. Periksa jumlah tugas pada konfirmasi sebelum melanjutkan. Tugas yang dihapus tetap bisa dipulihkan dan riwayat jawabannya tetap tersimpan.
6. Buka **Kelola jabatan dan karyawan** jika perlu menambah bagian/jabatan atau mengubah jabatan karyawan lama dari **Admin Gudang & Stok** menjadi **Admin Gudang 1** atau **Admin Gudang 2**.
7. Buka **Pantau jawaban karyawan** untuk melihat status hari ini dan laporan jawaban. Rentang laporan maksimal 93 hari per permintaan.

## Aturan karyawan dan penyimpanan

- Saat menekan **Absen Pulang**, aplikasi memuat tugas untuk tanggal dan jabatan karyawan. Semua tugas yang berlaku harus dijawab sebelum absensi diterima. Jawaban `Tidak terjadi` hanya ada pada tugas yang diizinkan Owner. Jawaban selain `Selesai` wajib diberi alasan singkat.
- Tugas mingguan hanya berlaku pada hari yang dipilih; tugas bulanan berlaku pada tanggal yang dipilih, atau pada hari terakhir bulan untuk **Akhir bulan**. Tugas dengan jam tampil di **Tugas Saya Hari Ini** setelah jam tersebut dalam zona WIB. Jika pulang lebih awal, karyawan tetap memberi penjelasan pada checklist Pulang.
- Supabase menyimpan satu baris ringkas per jawaban per karyawan, tugas, dan tanggal, terkait ke event absensi Pulang. Baris ini mencatat bagian/jabatan saat pengisian agar laporan lama tetap benar setelah karyawan pindah posisi. Tidak ada foto atau salinan seluruh formulir di tabel checklist. Foto absensi tetap mengikuti mekanisme Storage yang sudah ada. Definisi tugas disimpan sekali; versi baru hanya dibuat saat Owner mengubah tugas.
- Data jawaban tidak dihapus otomatis karena menjadi riwayat kerja. Jika nanti diperlukan masa retensi atau ekspor arsip, tetapkan kebijakannya bersama Owner sebelum membuat proses penghapusan.
