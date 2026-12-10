# Instruksi Project — Hosela Hub

> Instruksi umum (global): `C:\Users\WINDOW-MASTER\.dsh\AGENTS.md`. File ini aturan khusus project ini.
> Catatan: file `AGENTS.md.txt` di folder ini **tidak** dibaca otomatis oleh agent — yang dibaca adalah file ini (`AGENTS.md`).

## Bahasa
- Selalu jawab **Bahasa Indonesia** (pemilik project tidak menguasai coding).

## Bentuk project
- Web app statis: `index.html`, `css/`, `js/`, `assets/` — **bukan** project Node/Vite.
- Integrasi **Google Apps Script** di folder `gas/` (deploy terpisah sebagai web app).
- `gas-backup/` dan `gas-paste/` = arsip versi Apps Script — jangan dihapus.
- `debug.html` = alat bantu debugging, bukan halaman produksi.

## Aturan kerja
- **Jangan menambahkan build tool/framework** (React, Vite, webpack) tanpa izin.
- Aplikasi dipakai di HP → **mobile-first**, ringan, jangan tambah library besar.
- Perubahan Apps Script butuh **deploy manual** oleh saya — pisahkan dan beri tahu saya.
- Jangan menyentuh data produksi (Spreadsheet/Supabase karyawan) tanpa izin.
- Sebelum perubahan besar: simpan versi lama dengan pola folder backup yang sudah ada.

## Workflow
- Uji dengan membuka `index.html` + cek tampilan di ukuran layar HP.
- Laporkan file yang diubah dan apakah butuh deploy Apps Script terpisah.
