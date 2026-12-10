-- Jalankan setelah frontend Checklist Kerja terpasang dan diuji.
-- Fungsi lama tanpa jawaban checklist tidak boleh dipanggil dari browser.
revoke execute on function public.submit_absensi_camera(text,numeric,numeric,integer)
  from public, anon, authenticated;
notify pgrst, 'reload schema';
