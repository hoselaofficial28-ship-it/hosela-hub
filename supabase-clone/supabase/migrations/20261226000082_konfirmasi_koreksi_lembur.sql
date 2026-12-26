-- ============================================================================
-- Konfirmasi pulang, koreksi absensi, dan pengajuan lembur dari aplikasi
-- 26 Des 2026 — permintaan Ko nomor 3, 4, 5 (daftar 25 Des: nomor 4, 5, 6).
--
-- Keputusan Ko 26 Des:
--   * Penyetuju konfirmasi pulang, koreksi, dan lembur = Owner + Finance
--     (Ko + Desi). Kepala Gudang TIDAK ikut menyetujui.
--   * Pengajuan yang lewat batas (lewat H+1 12:00 atau jatah habis) hanya bisa
--     disetujui Owner. Tanpa persetujuan, hari itu DITANDAI "setengah hari"
--     di Absensi Saya dan rekap gaji. Gaji TIDAK dipotong otomatis: potongan
--     diputuskan Ko manual lewat Penghargaan & Denda.
--   * Jatah 2x per bulan (konfirmasi pulang + koreksi) termasuk pengajuan yang
--     DITOLAK; hanya yang dibatalkan karyawan sebelum diputuskan yang tidak dihitung.
--
-- Isi:
--   A. aturan_absensi()             : aturan yang mudah diubah (tabel app_settings)
--   B. attendance_corrections       : konfirmasi pulang + koreksi (satu tabel, satu jatah)
--   C. lembur_pengajuan             : lembur yang diajukan karyawan / dibuat atasan
--   D. _sinkron_ledger_hari()       : rekap satu hari setelah tap ditambah (salinan
--                                     langkah sinkron di update_absensi_matrix_day)
--   E. _lembur_perlu_persetujuan()  : lembur dihitung dari tap pulang asli, maks
--                                     jam yang disetujui
--   F. RPC karyawan & penyetuju
--   G. decide_overtime_request      : Finance boleh memutuskan lembur (keputusan Ko)
-- Aman dijalankan berulang.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- A. Aturan (ubah lewat app_settings, contoh:
--    update app_settings set value='3' where key='KOREKSI_MAKS_PER_BULAN';)
--    Nilai bawaan HARUS sama dengan BATAS_KOREKSI di app/js/real-backend.js dan
--    supabase/functions/hosela-hub-mcp/mcp.ts (dicek tests/absensi-saya.test.mjs).
-- ----------------------------------------------------------------------------
insert into public.app_settings(key, value) values
  ('KOREKSI_MAKS_PER_BULAN', '2'),
  ('KOREKSI_BATAS_HARI', '1'),
  ('KOREKSI_BATAS_JAM', '12:00'),
  ('PENGINGAT_PULANG_MENIT_KEDUA', '15')
on conflict (key) do nothing;

create or replace function public.aturan_absensi()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_maks text; v_hari text; v_jam text; v_menit text;
begin
  select value into v_maks from public.app_settings where key = 'KOREKSI_MAKS_PER_BULAN';
  select value into v_hari from public.app_settings where key = 'KOREKSI_BATAS_HARI';
  select value into v_jam from public.app_settings where key = 'KOREKSI_BATAS_JAM';
  select value into v_menit from public.app_settings where key = 'PENGINGAT_PULANG_MENIT_KEDUA';
  return jsonb_build_object(
    'maksPerBulan', case when v_maks ~ '^\d{1,2}$' then v_maks::integer else 2 end,
    'batasHari', case when v_hari ~ '^\d{1,2}$' then v_hari::integer else 1 end,
    'batasJam', case when v_jam ~ '^([01]\d|2[0-3]):[0-5]\d$' then v_jam else '12:00' end,
    'menitPengingatKedua', case when v_menit ~ '^\d{1,3}$' then v_menit::integer else 15 end,
    'alasan', jsonb_build_array(
      jsonb_build_object('kode', 'LUPA_TAP', 'label', 'Lupa tap'),
      jsonb_build_object('kode', 'HP_MATI', 'label', 'HP mati / baterai habis'),
      jsonb_build_object('kode', 'SINYAL_GPS', 'label', 'Sinyal atau GPS bermasalah'),
      jsonb_build_object('kode', 'APLIKASI_ERROR', 'label', 'Aplikasi error'),
      jsonb_build_object('kode', 'TUGAS_LUAR', 'label', 'Tugas di luar kantor'),
      jsonb_build_object('kode', 'LAINNYA', 'label', 'Lainnya (tulis alasannya)')
    )
  );
end;
$$;

-- Batas koreksi untuk satu tanggal kerja: (tanggal + batasHari) jam batasJam WIB.
create or replace function public._batas_koreksi(p_tanggal date)
returns timestamptz
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select ((p_tanggal + ((public.aturan_absensi()->>'batasHari')::integer))::text || ' ' ||
          (public.aturan_absensi()->>'batasJam'))::timestamp at time zone 'Asia/Jakarta';
$$;

create or replace function public._menit_dari_jam(p_jam time)
returns integer
language sql
immutable
as $$
  select case when p_jam is null then null
              else extract(hour from p_jam)::integer * 60 + extract(minute from p_jam)::integer end;
$$;

-- ----------------------------------------------------------------------------
-- B. Konfirmasi pulang + koreksi absensi
-- ----------------------------------------------------------------------------
create table if not exists public.attendance_corrections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tanggal date not null,
  jenis text not null check (jenis in ('KONFIRMASI_PULANG','KOREKSI')),
  jam_masuk time,
  jam_pulang time,
  alasan_kode text not null,
  alasan text,
  bukti_foto text,
  saksi_id uuid references public.profiles(id) on delete set null,
  lat numeric,
  lng numeric,
  akurasi_meter integer,
  jarak_kantor_meter integer,
  lokasi_error text,
  jadwal_masuk time,
  jadwal_pulang time,
  shift_nama text,
  lewat_batas boolean not null default false,
  lewat_batas_sebab text check (lewat_batas_sebab in ('BATAS_WAKTU','JATAH_HABIS')),
  status text not null default 'MENUNGGU' check (status in ('MENUNGGU','DISETUJUI','DITOLAK','DIBATALKAN')),
  diputuskan_oleh uuid references public.profiles(id) on delete set null,
  diputuskan_oleh_agen uuid references public.agent_accounts(id) on delete set null,
  diputuskan_at timestamptz,
  catatan_keputusan text,
  created_at timestamptz not null default now(),
  check (jam_masuk is not null or jam_pulang is not null)
);
-- Satu pengajuan aktif per hari (menunggu/disetujui).
create unique index if not exists attendance_corrections_aktif_uq
  on public.attendance_corrections(user_id, tanggal) where status in ('MENUNGGU','DISETUJUI');
create index if not exists attendance_corrections_status_idx on public.attendance_corrections(status, created_at);

alter table public.attendance_corrections enable row level security;
revoke all on public.attendance_corrections from public, anon, authenticated;
grant select on public.attendance_corrections to service_role;
drop policy if exists attendance_corrections_baca on public.attendance_corrections;
create policy attendance_corrections_baca on public.attendance_corrections
  for select to authenticated using (user_id = auth.uid() or public.is_payroll_admin());
grant select on public.attendance_corrections to authenticated;

-- ----------------------------------------------------------------------------
-- C. Pengajuan lembur dari aplikasi (karyawan) atau dibuat atasan.
--    Satu tanggal boleh punya beberapa baris (perpanjangan); yang dipakai untuk
--    gaji = jam selesai TERBESAR dari baris DISETUJUI.
-- ----------------------------------------------------------------------------
create table if not exists public.lembur_pengajuan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tanggal date not null,
  jam_selesai_rencana time not null,
  alasan text not null,
  sumber text not null check (sumber in ('KARYAWAN','ATASAN')),
  dibuat_oleh uuid references public.profiles(id) on delete set null,
  status text not null default 'MENUNGGU'
    check (status in ('MENUNGGU','MENUNGGU_KARYAWAN','DISETUJUI','DITOLAK','DIBATALKAN')),
  jam_selesai_disetujui time,
  diputuskan_oleh uuid references public.profiles(id) on delete set null,
  diputuskan_oleh_agen uuid references public.agent_accounts(id) on delete set null,
  diputuskan_at timestamptz,
  catatan_keputusan text,
  diterima_karyawan_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists lembur_pengajuan_menunggu_uq
  on public.lembur_pengajuan(user_id, tanggal) where status in ('MENUNGGU','MENUNGGU_KARYAWAN');
create index if not exists lembur_pengajuan_tanggal_idx on public.lembur_pengajuan(tanggal, status);

alter table public.lembur_pengajuan enable row level security;
revoke all on public.lembur_pengajuan from public, anon, authenticated;
grant select on public.lembur_pengajuan to service_role;
drop policy if exists lembur_pengajuan_baca on public.lembur_pengajuan;
create policy lembur_pengajuan_baca on public.lembur_pengajuan
  for select to authenticated using (user_id = auth.uid() or public.is_payroll_admin());
grant select on public.lembur_pengajuan to authenticated;

-- ----------------------------------------------------------------------------
-- D. Rekap ulang SATU hari dari tap yang diterima (dipakai setelah koreksi,
--    konfirmasi pulang, atau lembur disetujui). Langkahnya disalin dari bagian
--    sinkron update_absensi_matrix_day (Edit Kehadiran Owner) supaya hasilnya
--    sama dengan koreksi manual; tidak menyentuh denda/reward manual.
-- ----------------------------------------------------------------------------
create or replace function public._sinkron_ledger_hari(p_user_id uuid, p_tanggal date)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_masuk time;
  v_pulang time;
  v_minggu text := to_char(p_tanggal, 'IYYY-"W"IW');
  v_is_sunday boolean := extract(dow from p_tanggal) = 0;
  v_is_holiday boolean := exists(select 1 from public.holidays where tanggal = p_tanggal and difasilitasi = true);
  v_jadwal record;
  v_gaji integer;
  v_gaji_harian integer;
  v_menit_telat integer;
  v_selisih integer;
  v_lembur record;
  v_detail integer := 0;
  v_hadir integer; v_telat integer; v_absen integer; v_lm integer; v_ll integer; v_denda integer;
begin
  select min(jam) filter (where tipe = 'MASUK'), max(jam) filter (where tipe = 'PULANG')
    into v_masuk, v_pulang
    from public.attendance_events
   where user_id = p_user_id and tanggal = p_tanggal and status = 'DITERIMA';

  delete from public.attendance_details
   where user_id = p_user_id and tanggal = p_tanggal and is_generated = true
     and tipe in ('HADIR','TELAT','ABSEN','LEMBUR_PULANG','LEMBUR_MINGGU','LEMBUR_LIBUR','ANOMALI_PENDING');

  select gaji_bulanan into v_gaji from public.profiles where id = p_user_id;
  v_gaji_harian := public.calc_gaji_harian(coalesce(v_gaji, 0), public.calc_hari_kerja_efektif(to_char(p_tanggal, 'YYYY-MM')));
  select * into v_jadwal from public.get_jadwal_karyawan(p_user_id, p_tanggal);

  if v_masuk is null and v_pulang is null then
    if not v_is_sunday and not v_is_holiday then
      insert into public.attendance_details(user_id, minggu, tanggal, tipe, keterangan, nilai, is_generated)
      values (p_user_id, v_minggu, p_tanggal, 'ABSEN', '[SYNC_KOREKSI] Tidak ada jam masuk/pulang', 0, true);
      v_detail := v_detail + 1;
    end if;
  elsif v_is_sunday or v_is_holiday then
    insert into public.attendance_details(user_id, minggu, tanggal, waktu, tipe, keterangan, nilai, is_generated)
    values (p_user_id, v_minggu, p_tanggal, coalesce(v_masuk, v_pulang),
            case when v_is_sunday then 'LEMBUR_MINGGU' else 'LEMBUR_LIBUR' end,
            '[SYNC_KOREKSI] Masuk hari ' || case when v_is_sunday then 'Minggu' else 'libur' end,
            v_gaji_harian, true);
    v_detail := v_detail + 1;
  elsif v_masuk is not null then
    insert into public.attendance_details(user_id, minggu, tanggal, waktu, tipe, keterangan, nilai, is_generated)
    values (p_user_id, v_minggu, p_tanggal, v_masuk, 'HADIR', '[SYNC_KOREKSI] Hadir', 0, true);
    v_detail := v_detail + 1;

    v_menit_telat := public._menit_dari_jam(v_masuk) - public._menit_dari_jam(v_jadwal.jam_masuk);
    if v_menit_telat > 0 then
      insert into public.attendance_details(user_id, minggu, tanggal, waktu, tipe, keterangan, nilai, is_generated)
      values (p_user_id, v_minggu, p_tanggal, v_masuk, 'TELAT',
              '[SYNC_KOREKSI] Masuk ' || to_char(v_masuk, 'HH24:MI') || ', telat ' || v_menit_telat || ' menit',
              public.calc_denda_telat(v_menit_telat), true);
      v_detail := v_detail + 1;
    end if;
    if v_pulang is not null then
      v_selisih := public._menit_dari_jam(v_pulang) - public._menit_dari_jam(v_jadwal.jam_pulang);
      select * into v_lembur from public.calc_lembur_pulang(v_selisih);
      if v_lembur.reward > 0 then
        -- Trigger _lembur_perlu_persetujuan menahan / membatasi baris ini.
        insert into public.attendance_details(user_id, minggu, tanggal, waktu, tipe, keterangan, nilai, is_generated)
        values (p_user_id, v_minggu, p_tanggal, v_pulang, 'LEMBUR_PULANG',
                '[SYNC_KOREKSI] Pulang ' || to_char(v_pulang, 'HH24:MI') || ', lembur ' || v_lembur.lembur_menit || ' menit',
                v_lembur.reward, true);
        v_detail := v_detail + 1;
      end if;
    end if;
  else
    insert into public.attendance_details(user_id, minggu, tanggal, waktu, tipe, keterangan, nilai, is_generated)
    values (p_user_id, v_minggu, p_tanggal, v_pulang, 'ANOMALI_PENDING', '[SYNC_KOREKSI] Ada jam pulang tanpa jam masuk', 0, true);
    v_detail := v_detail + 1;
  end if;

  select count(*) filter (where tipe = 'HADIR'), count(*) filter (where tipe = 'TELAT'),
         count(*) filter (where tipe = 'ABSEN'), count(*) filter (where tipe = 'LEMBUR_MINGGU'),
         count(*) filter (where tipe = 'LEMBUR_LIBUR'),
         coalesce(sum(nilai) filter (where tipe in ('TELAT','DENDA_SP','DENDA_ANOMALI','DENDA_MANUAL')), 0)
    into v_hadir, v_telat, v_absen, v_lm, v_ll, v_denda
    from public.attendance_details where user_id = p_user_id and minggu = v_minggu;

  insert into public.attendance_weekly(user_id, minggu, hadir, telat, absen, lembur_minggu, lembur_libur, status, total_denda)
  values (p_user_id, v_minggu, v_hadir, v_telat, v_absen, v_lm, v_ll, public.calc_status_mingguan(v_absen, v_telat), v_denda)
  on conflict (user_id, minggu) do update set
    hadir = excluded.hadir, telat = excluded.telat, absen = excluded.absen,
    lembur_minggu = excluded.lembur_minggu, lembur_libur = excluded.lembur_libur,
    status = excluded.status, total_denda = excluded.total_denda, updated_at = now();

  return v_detail;
end;
$$;

-- ----------------------------------------------------------------------------
-- E. Lembur pulang: dihitung dari tap pulang ASLI, maksimal jam yang disetujui.
--    Urutan pengecekan:
--      1) ada pengajuan lembur DISETUJUI -> nilai dihitung ulang dengan batas
--         jam disetujui, baris boleh masuk (tanpa persetujuan kedua);
--      2) ada pengajuan yang masih menunggu / ditolak -> tidak ada reward dan
--         tidak dibuat pengajuan kedua (keputusan cukup sekali);
--      3) tanpa pengajuan -> perilaku lama (overtime_requests MENUNGGU), kini
--         dikabarkan ke Owner + Finance.
-- ----------------------------------------------------------------------------
create or replace function public._lembur_perlu_persetujuan()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nama text;
  v_menit integer;
  v_ket text;
  v_batas time;
  v_jadwal record;
  v_pulang_efektif time;
  v_lembur record;
begin
  if new.tipe <> 'LEMBUR_PULANG' then
    return new;
  end if;
  if coalesce(current_setting('app.lembur_disetujui', true), '0') = '1' then
    return new;
  end if;

  -- 1) Lembur yang sudah disetujui lewat aplikasi.
  select max(l.jam_selesai_disetujui) into v_batas
    from public.lembur_pengajuan l
   where l.user_id = new.user_id and l.tanggal = new.tanggal and l.status = 'DISETUJUI';
  if v_batas is not null then
    -- Sudah pernah dibayar lewat jalur lama (baris non-generated)? Jangan dobel.
    if exists (select 1 from public.attendance_details d
                where d.user_id = new.user_id and d.tanggal = new.tanggal
                  and d.tipe = 'LEMBUR_PULANG' and d.is_generated = false) then
      return null;
    end if;
    select * into v_jadwal from public.get_jadwal_karyawan(new.user_id, new.tanggal);
    v_pulang_efektif := least(coalesce(new.waktu, v_batas), v_batas);
    select * into v_lembur from public.calc_lembur_pulang(
      public._menit_dari_jam(v_pulang_efektif) - public._menit_dari_jam(coalesce(v_jadwal.jam_pulang, '18:00'::time)));
    if coalesce(v_lembur.reward, 0) <= 0 then
      return null;
    end if;
    new.nilai := v_lembur.reward;
    new.keterangan := 'Pulang ' || to_char(coalesce(new.waktu, v_batas), 'HH24:MI') || ', lembur ' ||
                      v_lembur.lembur_menit || ' menit (disetujui s.d. ' || to_char(v_batas, 'HH24:MI') || ')';
    return new;
  end if;

  -- 2) Pengajuan masih menunggu atau ditolak: keputusan cukup sekali.
  if exists (select 1 from public.lembur_pengajuan l
              where l.user_id = new.user_id and l.tanggal = new.tanggal
                and l.status in ('MENUNGGU','MENUNGGU_KARYAWAN','DITOLAK')) then
    return null;
  end if;

  -- 3) Perilaku lama (migrasi 069/070), penerima kabar kini Owner + Finance.
  v_menit := greatest(0, (coalesce(new.nilai, 0) / 10000) * 30);
  v_ket := 'Pulang ' || to_char(coalesce(new.waktu, '18:00'::time), 'HH24:MI') ||
           ', lembur ' || v_menit || ' menit';

  insert into public.overtime_requests(user_id, tanggal, menit_lembur, reward, keterangan)
  values (new.user_id, new.tanggal, v_menit, coalesce(new.nilai, 0), v_ket)
  on conflict (user_id, tanggal) do update
    set menit_lembur = excluded.menit_lembur,
        reward = excluded.reward,
        keterangan = excluded.keterangan
    where public.overtime_requests.status = 'MENUNGGU';

  select p.nama into v_nama from public.profiles p where p.id = new.user_id;

  insert into public.notifications(user_id, judul, isi, tipe, menu)
  select id, 'Pengajuan lembur pulang',
         coalesce(v_nama, 'Karyawan') || ' · ' || new.tanggal || ': ' || v_ket ||
         ' (Rp ' || to_char(coalesce(new.nilai,0), 'FM999G999G999') || ')',
         'INFO', 's-review-telat'
    from public.profiles
   where bagian in ('Owner','Finance') and status = 'AKTIF';

  return null;
end;
$$;

-- ----------------------------------------------------------------------------
-- F. Fungsi bantu
-- ----------------------------------------------------------------------------
create or replace function public._wib_sekarang()
returns timestamp
language sql
stable
as $$ select now() at time zone 'Asia/Jakarta'; $$;

-- Karyawan aktif yang memakai absensi (bukan Owner/Finance).
create or replace function public._pemanggil_karyawan()
returns public.profiles
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid() and status = 'AKTIF';
  if p.id is null then
    raise exception 'Harus login dengan akun aktif' using errcode = '28000';
  end if;
  if p.bagian in ('Owner','Finance') then
    raise exception 'Akun Owner/Finance tidak memakai absensi' using errcode = '42501';
  end if;
  return p;
end;
$$;

create or replace function public._jam_dari_teks(p_teks text, p_nama text)
returns time
language plpgsql
immutable
as $$
declare v time;
begin
  if p_teks is null or btrim(p_teks) = '' then return null; end if;
  if btrim(p_teks) !~ '^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$' then
    raise exception '% tidak valid: "%" (format JJ:MM)', p_nama, p_teks using errcode = '22023';
  end if;
  v := btrim(p_teks)::time;
  return make_time(extract(hour from v)::integer, extract(minute from v)::integer, 0);
end;
$$;

-- Jatah koreksi terpakai di bulan tanggal kerja (semua kecuali DIBATALKAN).
create or replace function public._jatah_koreksi_terpakai(p_user_id uuid, p_tanggal date)
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select count(*)::integer from public.attendance_corrections
   where user_id = p_user_id and status <> 'DIBATALKAN'
     and tanggal >= date_trunc('month', p_tanggal)::date
     and tanggal < (date_trunc('month', p_tanggal) + interval '1 month')::date;
$$;

create or replace function public._slip_terbit(p_tanggal date)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.payroll_runs r
                  where r.bulan = to_char(p_tanggal, 'YYYY-MM') and r.status = 'PUBLISHED');
$$;

-- Batas jam pulang yang boleh diklaim: jadwal pulang, atau jam lembur disetujui.
create or replace function public._batas_jam_pulang(p_user_id uuid, p_tanggal date, p_jadwal_pulang time)
returns time
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select greatest(coalesce(p_jadwal_pulang, '18:00'::time),
                  coalesce((select max(jam_selesai_disetujui) from public.lembur_pengajuan
                             where user_id = p_user_id and tanggal = p_tanggal and status = 'DISETUJUI'),
                           '00:00'::time));
$$;

create or replace function public._label_alasan(p_kode text)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce((select x->>'label' from jsonb_array_elements(public.aturan_absensi()->'alasan') x
                    where x->>'kode' = p_kode limit 1), p_kode);
$$;

create or replace function public._cek_alasan(p_kode text, p_alasan text)
returns void
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from jsonb_array_elements(public.aturan_absensi()->'alasan') x where x->>'kode' = p_kode) then
    raise exception 'Pilih alasan dari daftar (diterima: "%")', coalesce(p_kode, '') using errcode = '22023';
  end if;
  if p_kode = 'LAINNYA' and char_length(btrim(coalesce(p_alasan, ''))) < 5 then
    raise exception 'Tulis alasannya minimal 5 huruf' using errcode = '22023';
  end if;
  if char_length(coalesce(p_alasan, '')) > 300 then
    raise exception 'Alasan maksimal 300 huruf (diterima % huruf)', char_length(p_alasan) using errcode = '22023';
  end if;
end;
$$;

-- Kabari penyetuju (Owner + Finance): notifikasi di aplikasi + HP.
create or replace function public._kabari_penyetuju_absensi(p_judul text, p_isi text, p_tag text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.notifications(user_id, judul, isi, tipe, menu)
  select id, p_judul, p_isi, 'INFO', 's-persetujuan-absensi'
    from public.profiles where bagian in ('Owner','Finance') and status = 'AKTIF';
  perform public._antre_push_penyetuju(p_judul, p_isi, '/?goto=persetujuan', p_tag);
end;
$$;

-- Kabari karyawan: notifikasi di aplikasi + HP.
create or replace function public._kabari_karyawan_absensi(p_user_id uuid, p_judul text, p_isi text, p_jenis text, p_url text, p_tag text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.notifications(user_id, judul, isi, tipe, menu)
  values (p_user_id, p_judul, p_isi, 'INFO', 's-absensi-saya');
  perform public._antre_push(p_user_id, p_jenis, p_judul, p_isi, coalesce(p_url, '/?goto=absensi-saya'), p_tag, '[]'::jsonb, 86400);
end;
$$;

-- ----------------------------------------------------------------------------
-- F1. Konfirmasi pulang (karyawan): hanya hari ini s.d. 23:59 WIB.
-- ----------------------------------------------------------------------------
create or replace function public.ajukan_konfirmasi_pulang(
  p_jam text, p_alasan_kode text, p_alasan text default null,
  p_lat numeric default null, p_lng numeric default null, p_akurasi integer default null,
  p_lokasi_error text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  p public.profiles;
  v_now timestamp := public._wib_sekarang();
  v_tanggal date := (public._wib_sekarang())::date;
  v_jam time := public._jam_dari_teks(p_jam, 'Jam pulang');
  v_masuk time;
  v_jadwal record;
  v_batas time;
  v_jarak integer;
  v_lat numeric; v_lng numeric;
  v_aturan jsonb := public.aturan_absensi();
  v_terpakai integer;
  v_lewat boolean := false;
  v_id uuid;
begin
  p := public._pemanggil_karyawan();
  perform public._cek_alasan(p_alasan_kode, p_alasan);
  if v_jam is null then
    raise exception 'Isi jam pulang' using errcode = '22023';
  end if;

  select min(jam) into v_masuk from public.attendance_events
   where user_id = p.id and tanggal = v_tanggal and tipe = 'MASUK' and status = 'DITERIMA';
  if v_masuk is null then
    return jsonb_build_object('success', false, 'code', 'TANPA_MASUK',
      'msg', 'Belum ada tap masuk yang diterima hari ini. Pakai "Ajukan koreksi" di Absensi Saya.');
  end if;
  if exists (select 1 from public.attendance_events where user_id = p.id and tanggal = v_tanggal and tipe = 'PULANG' and status = 'DITERIMA') then
    return jsonb_build_object('success', false, 'code', 'SUDAH_PULANG', 'msg', 'Tap pulang hari ini sudah tercatat.');
  end if;
  if exists (select 1 from public.attendance_corrections where user_id = p.id and tanggal = v_tanggal and status in ('MENUNGGU','DISETUJUI')) then
    return jsonb_build_object('success', false, 'code', 'SUDAH_ADA', 'msg', 'Sudah ada pengajuan untuk hari ini. Lihat di Absensi Saya.');
  end if;

  select * into v_jadwal from public.get_jadwal_karyawan(p.id, v_tanggal);
  v_batas := public._batas_jam_pulang(p.id, v_tanggal, v_jadwal.jam_pulang);
  if public._menit_dari_jam(v_jam) < public._menit_dari_jam(v_masuk) then
    raise exception 'Jam pulang % lebih awal dari tap masuk %', to_char(v_jam, 'HH24:MI'), to_char(v_masuk, 'HH24:MI') using errcode = '22023';
  end if;
  if v_jam > v_batas then
    raise exception 'Jam pulang maksimal % (jadwal pulang atau lembur yang disetujui). Diisi %',
      to_char(v_batas, 'HH24:MI'), to_char(v_jam, 'HH24:MI') using errcode = '22023';
  end if;
  if v_jam > v_now::time then
    raise exception 'Jam pulang % belum lewat (sekarang %)', to_char(v_jam, 'HH24:MI'), to_char(v_now, 'HH24:MI') using errcode = '22023';
  end if;

  -- Lokasi saat mengisi (boleh kosong bila HP gagal membaca; sebabnya dicatat).
  if p_lat is not null and p_lng is not null and p_lat between -90 and 90 and p_lng between -180 and 180 then
    select nullif(value, '')::numeric into v_lat from public.app_settings where key = 'OFFICE_LAT';
    select nullif(value, '')::numeric into v_lng from public.app_settings where key = 'OFFICE_LNG';
    if v_lat is not null and v_lng is not null then
      v_jarak := round(6371000 * 2 * asin(least(1, sqrt(
        power(sin(radians(p_lat - v_lat) / 2), 2) +
        cos(radians(v_lat)) * cos(radians(p_lat)) * power(sin(radians(p_lng - v_lng) / 2), 2)))))::integer;
    end if;
  end if;

  v_terpakai := public._jatah_koreksi_terpakai(p.id, v_tanggal);
  v_lewat := v_terpakai >= (v_aturan->>'maksPerBulan')::integer;

  insert into public.attendance_corrections(
    user_id, tanggal, jenis, jam_pulang, alasan_kode, alasan, lat, lng, akurasi_meter, jarak_kantor_meter,
    lokasi_error, jadwal_masuk, jadwal_pulang, shift_nama, lewat_batas, lewat_batas_sebab)
  values (p.id, v_tanggal, 'KONFIRMASI_PULANG', v_jam, p_alasan_kode, nullif(btrim(coalesce(p_alasan, '')), ''),
          case when p_lat between -90 and 90 then p_lat end,
          case when p_lng between -180 and 180 then p_lng end,
          p_akurasi, v_jarak,
          case when p_lat is null or p_lng is null then left(coalesce(nullif(btrim(p_lokasi_error), ''), 'Lokasi tidak dikirim'), 200) end,
          v_jadwal.jam_masuk, v_jadwal.jam_pulang, v_jadwal.shift_name,
          v_lewat, case when v_lewat then 'JATAH_HABIS' end)
  returning id into v_id;

  perform public._kabari_penyetuju_absensi(
    'Konfirmasi pulang: ' || p.nama,
    p.nama || ' pulang ' || to_char(v_jam, 'HH24:MI') || ' tanpa tap (' || public._label_alasan(p_alasan_kode) || ')' ||
      case when v_jarak is not null then ', lokasi ' || v_jarak || ' m dari kantor' else ', lokasi tidak terbaca' end ||
      case when v_lewat then '. Jatah bulan ini habis: perlu persetujuan Owner.' else '.' end,
    'koreksi-' || replace(v_id::text, '-', ''));

  insert into public.audit_logs(actor, action, target, after_data, catatan)
  values (p.id, 'AJUKAN_KONFIRMASI_PULANG', v_id::text,
          jsonb_build_object('tanggal', v_tanggal, 'jam', to_char(v_jam, 'HH24:MI'), 'jarak', v_jarak, 'lewatBatas', v_lewat),
          'Konfirmasi pulang ' || p.nama);

  return jsonb_build_object('success', true, 'id', v_id, 'status', 'MENUNGGU', 'lewatBatas', v_lewat,
    'jatahTerpakai', v_terpakai + 1, 'jatahMaks', (v_aturan->>'maksPerBulan')::integer,
    'msg', 'Pulang ' || to_char(v_jam, 'HH24:MI') || ' tercatat, menunggu verifikasi' ||
           case when v_lewat then ' Owner (jatah koreksi bulan ini sudah habis).' else '.' end);
end;
$$;

-- ----------------------------------------------------------------------------
-- F2. Koreksi absensi (karyawan): hari yang punya salah satu tap (diterima atau
--     ditolak). Batas H+1 12:00; lewat batas / jatah habis = perlu Owner.
--     Wajib bukti foto ATAU saksi atasan. Jam tidak boleh di luar shift.
-- ----------------------------------------------------------------------------
create or replace function public.ajukan_koreksi_absensi(
  p_tanggal date, p_jam_masuk text, p_jam_pulang text, p_alasan_kode text,
  p_alasan text default null, p_bukti_foto text default null, p_saksi_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  p public.profiles;
  v_now timestamp := public._wib_sekarang();
  v_hari_ini date := (public._wib_sekarang())::date;
  v_masuk_baru time := public._jam_dari_teks(p_jam_masuk, 'Jam masuk');
  v_pulang_baru time := public._jam_dari_teks(p_jam_pulang, 'Jam pulang');
  v_masuk time; v_pulang time; v_ada_tap boolean;
  v_jadwal record;
  v_batas_pulang time;
  v_aturan jsonb := public.aturan_absensi();
  v_terpakai integer;
  v_lewat boolean := false;
  v_sebab text;
  v_foto text := nullif(btrim(coalesce(p_bukti_foto, '')), '');
  v_saksi public.profiles;
  v_id uuid;
begin
  p := public._pemanggil_karyawan();
  perform public._cek_alasan(p_alasan_kode, p_alasan);
  if p_tanggal is null or p_tanggal > v_hari_ini then
    raise exception 'Tanggal koreksi tidak valid (hanya hari ini atau sebelumnya)' using errcode = '22023';
  end if;
  if p_tanggal < v_hari_ini - 62 then
    raise exception 'Tanggal % terlalu lama untuk dikoreksi', p_tanggal using errcode = '22023';
  end if;
  if exists (select 1 from public.leave_requests where user_id = p.id and tanggal = p_tanggal and status = 'DISETUJUI') then
    return jsonb_build_object('success', false, 'code', 'ADA_IZIN', 'msg', 'Tanggal ini sudah tercatat izin/sakit yang disetujui.');
  end if;
  if exists (select 1 from public.attendance_corrections where user_id = p.id and tanggal = p_tanggal and status in ('MENUNGGU','DISETUJUI')) then
    return jsonb_build_object('success', false, 'code', 'SUDAH_ADA', 'msg', 'Tanggal ini sudah punya pengajuan koreksi/konfirmasi.');
  end if;

  select min(jam) filter (where tipe = 'MASUK' and status = 'DITERIMA'),
         max(jam) filter (where tipe = 'PULANG' and status = 'DITERIMA'),
         count(*) filter (where tipe in ('MASUK','PULANG')) > 0
    into v_masuk, v_pulang, v_ada_tap
    from public.attendance_events where user_id = p.id and tanggal = p_tanggal;
  if not coalesce(v_ada_tap, false) then
    return jsonb_build_object('success', false, 'code', 'TANPA_TAP',
      'msg', 'Koreksi hanya untuk hari yang punya salah satu tap. Hari tanpa tap sama sekali dihitung absen.');
  end if;
  if v_masuk is not null and v_pulang is not null then
    return jsonb_build_object('success', false, 'code', 'SUDAH_LENGKAP', 'msg', 'Tap masuk dan pulang tanggal ini sudah lengkap.');
  end if;

  -- Isian harus tepat untuk tap yang hilang saja.
  if v_masuk is null and v_masuk_baru is null then
    raise exception 'Isi jam masuk (tap masuk tanggal ini tidak ada)' using errcode = '22023';
  end if;
  if v_masuk is not null then v_masuk_baru := null; end if;
  if p_tanggal = v_hari_ini then
    v_pulang_baru := null; -- pulang hari ini: tap biasa atau Konfirmasi pulang
  elsif v_pulang is null and v_pulang_baru is null then
    raise exception 'Isi jam pulang (tap pulang tanggal ini tidak ada)' using errcode = '22023';
  end if;
  if v_pulang is not null then v_pulang_baru := null; end if;
  if v_masuk_baru is null and v_pulang_baru is null then
    return jsonb_build_object('success', false, 'code', 'TIDAK_ADA_ISIAN',
      'msg', 'Tidak ada tap yang perlu dikoreksi. Untuk pulang hari ini pakai Konfirmasi pulang.');
  end if;

  -- Tidak boleh di luar shift.
  select * into v_jadwal from public.get_jadwal_karyawan(p.id, p_tanggal);
  v_batas_pulang := public._batas_jam_pulang(p.id, p_tanggal, v_jadwal.jam_pulang);
  if v_masuk_baru is not null and (v_masuk_baru < v_jadwal.jam_masuk or v_masuk_baru > v_jadwal.jam_pulang) then
    raise exception 'Jam masuk harus di dalam shift % (% - %). Diisi %', v_jadwal.shift_name,
      to_char(v_jadwal.jam_masuk, 'HH24:MI'), to_char(v_jadwal.jam_pulang, 'HH24:MI'), to_char(v_masuk_baru, 'HH24:MI')
      using errcode = '22023';
  end if;
  if v_pulang_baru is not null and (v_pulang_baru < greatest(v_jadwal.jam_masuk, coalesce(v_masuk_baru, v_masuk, v_jadwal.jam_masuk))
                                     or v_pulang_baru > v_batas_pulang) then
    raise exception 'Jam pulang harus antara % dan % (jadwal/lembur disetujui). Diisi %',
      to_char(greatest(v_jadwal.jam_masuk, coalesce(v_masuk_baru, v_masuk, v_jadwal.jam_masuk)), 'HH24:MI'),
      to_char(v_batas_pulang, 'HH24:MI'), to_char(v_pulang_baru, 'HH24:MI') using errcode = '22023';
  end if;

  -- Bukti: foto milik sendiri di bucket absensi, atau saksi atasan.
  if v_foto is not null and v_foto not like 'supabase://attendance-photos/' || p.id::text || '/%' then
    raise exception 'Lokasi foto bukti tidak sah' using errcode = '22023';
  end if;
  if p_saksi_id is not null then
    select * into v_saksi from public.profiles where id = p_saksi_id and status = 'AKTIF';
    if v_saksi.id is null or v_saksi.id = p.id
       or not (v_saksi.bagian in ('Owner','Finance') or coalesce(v_saksi.jabatan, '') ilike 'Kepala%') then
      raise exception 'Saksi harus atasan aktif (Owner, Finance, atau Kepala)' using errcode = '22023';
    end if;
  end if;
  if v_foto is null and p_saksi_id is null then
    raise exception 'Wajib lampirkan foto bukti atau pilih saksi atasan' using errcode = '22023';
  end if;

  v_terpakai := public._jatah_koreksi_terpakai(p.id, p_tanggal);
  if now() > public._batas_koreksi(p_tanggal) then
    v_lewat := true; v_sebab := 'BATAS_WAKTU';
  elsif v_terpakai >= (v_aturan->>'maksPerBulan')::integer then
    v_lewat := true; v_sebab := 'JATAH_HABIS';
  end if;

  insert into public.attendance_corrections(
    user_id, tanggal, jenis, jam_masuk, jam_pulang, alasan_kode, alasan, bukti_foto, saksi_id,
    jadwal_masuk, jadwal_pulang, shift_nama, lewat_batas, lewat_batas_sebab)
  values (p.id, p_tanggal, 'KOREKSI', v_masuk_baru, v_pulang_baru, p_alasan_kode,
          nullif(btrim(coalesce(p_alasan, '')), ''), v_foto, p_saksi_id,
          v_jadwal.jam_masuk, v_jadwal.jam_pulang, v_jadwal.shift_name, v_lewat, v_sebab)
  returning id into v_id;

  perform public._kabari_penyetuju_absensi(
    'Koreksi absensi: ' || p.nama,
    p.nama || ' · ' || to_char(p_tanggal, 'DD-MM-YYYY') || ': ' ||
      concat_ws(', ', case when v_masuk_baru is not null then 'masuk ' || to_char(v_masuk_baru, 'HH24:MI') end,
                      case when v_pulang_baru is not null then 'pulang ' || to_char(v_pulang_baru, 'HH24:MI') end) ||
      ' (' || public._label_alasan(p_alasan_kode) || ', ' ||
      case when v_foto is not null then 'ada foto' else 'saksi ' || coalesce(v_saksi.nama, '-') end || ')' ||
      case when v_lewat then '. Lewat batas: hanya Owner yang bisa menyetujui.' else '.' end,
    'koreksi-' || replace(v_id::text, '-', ''));

  insert into public.audit_logs(actor, action, target, after_data, catatan)
  values (p.id, 'AJUKAN_KOREKSI_ABSENSI', v_id::text,
          jsonb_build_object('tanggal', p_tanggal, 'masuk', to_char(v_masuk_baru, 'HH24:MI'), 'pulang', to_char(v_pulang_baru, 'HH24:MI'),
                             'foto', v_foto is not null, 'saksi', p_saksi_id, 'lewatBatas', v_lewat, 'sebab', v_sebab),
          'Koreksi absensi ' || p.nama);

  return jsonb_build_object('success', true, 'id', v_id, 'status', 'MENUNGGU', 'lewatBatas', v_lewat, 'sebab', v_sebab,
    'jatahTerpakai', v_terpakai + 1, 'jatahMaks', (v_aturan->>'maksPerBulan')::integer,
    'msg', case when v_lewat
                then 'Koreksi terkirim. Karena ' || case v_sebab when 'BATAS_WAKTU' then 'lewat batas waktu' else 'jatah bulan ini habis' end ||
                     ', hanya Owner yang bisa menyetujui; tanpa persetujuan hari itu dihitung setengah hari.'
                else 'Koreksi terkirim, menunggu persetujuan.' end);
end;
$$;

-- Karyawan membatalkan pengajuannya sendiri selama masih menunggu (tidak memakai jatah).
create or replace function public.batalkan_pengajuan_absensi(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_n integer;
begin
  if auth.uid() is null then raise exception 'Harus login' using errcode = '28000'; end if;
  update public.attendance_corrections set status = 'DIBATALKAN', diputuskan_at = now(), catatan_keputusan = 'Dibatalkan karyawan'
   where id = p_id and user_id = auth.uid() and status = 'MENUNGGU';
  get diagnostics v_n = row_count;
  if v_n = 0 then
    return jsonb_build_object('success', false, 'msg', 'Pengajuan tidak bisa dibatalkan (sudah diputuskan atau bukan milikmu).');
  end if;
  return jsonb_build_object('success', true, 'msg', 'Pengajuan dibatalkan. Jatah koreksi tidak terpakai.');
end;
$$;

-- ----------------------------------------------------------------------------
-- F3. Keputusan koreksi / konfirmasi pulang (Owner + Finance; lewat batas = Owner).
--     Disetujui -> tap dibuat (source MANUAL, catatan "Koreksi disetujui ...")
--     lalu rekap hari itu diperbarui.
-- ----------------------------------------------------------------------------
create or replace function public._terapkan_pengajuan_absensi(
  c public.attendance_corrections, p_setuju boolean, p_catatan text, p_oleh uuid, p_oleh_agen uuid, p_nama_pemutus text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nama text;
  v_jenis text := case when c.jenis = 'KONFIRMASI_PULANG' then 'Konfirmasi pulang' else 'Koreksi absensi' end;
  v_note text;
  v_rinci text;
begin
  select nama into v_nama from public.profiles where id = c.user_id;
  v_rinci := concat_ws(', ', case when c.jam_masuk is not null then 'masuk ' || to_char(c.jam_masuk, 'HH24:MI') end,
                             case when c.jam_pulang is not null then 'pulang ' || to_char(c.jam_pulang, 'HH24:MI') end);
  if p_setuju then
    v_note := v_jenis || ' disetujui ' || p_nama_pemutus || ' (' || public._label_alasan(c.alasan_kode) || ')';
    if c.jam_masuk is not null and not exists (select 1 from public.attendance_events
        where user_id = c.user_id and tanggal = c.tanggal and tipe = 'MASUK' and status = 'DITERIMA') then
      insert into public.attendance_events(user_id, tanggal, jam, tipe, status, source, catatan)
      values (c.user_id, c.tanggal, c.jam_masuk, 'MASUK', 'DITERIMA', 'MANUAL', v_note);
    end if;
    if c.jam_pulang is not null and not exists (select 1 from public.attendance_events
        where user_id = c.user_id and tanggal = c.tanggal and tipe = 'PULANG' and status = 'DITERIMA') then
      insert into public.attendance_events(user_id, tanggal, jam, tipe, status, source, catatan)
      values (c.user_id, c.tanggal, c.jam_pulang, 'PULANG', 'DITERIMA', 'MANUAL', v_note);
    end if;
    update public.attendance_anomalies set status = 'NORMAL'
     where user_id = c.user_id and tanggal = c.tanggal and status = 'MENUNGGU';
    perform public._sinkron_ledger_hari(c.user_id, c.tanggal);
  end if;

  update public.attendance_corrections
     set status = case when p_setuju then 'DISETUJUI' else 'DITOLAK' end,
         diputuskan_oleh = p_oleh, diputuskan_oleh_agen = p_oleh_agen, diputuskan_at = now(),
         catatan_keputusan = nullif(btrim(coalesce(p_catatan, '')), '')
   where id = c.id;

  perform public._kabari_karyawan_absensi(c.user_id,
    v_jenis || case when p_setuju then ' disetujui' else ' ditolak' end,
    to_char(c.tanggal, 'DD-MM-YYYY') || ' (' || v_rinci || ') ' ||
      case when p_setuju then 'disetujui ' || p_nama_pemutus || '.'
           else 'ditolak ' || p_nama_pemutus || '. Alasan: ' || coalesce(nullif(btrim(p_catatan), ''), '-') ||
                case when c.jenis = 'KONFIRMASI_PULANG' or c.tanggal < (public._wib_sekarang())::date
                     then ' Tanpa koreksi lain, hari itu ditandai setengah hari.' else '' end end,
    'KEPUTUSAN', '/?goto=absensi-saya', 'keputusan-' || replace(c.id::text, '-', ''));

  insert into public.audit_logs(actor, action, target, after_data, catatan)
  values (p_oleh, 'PUTUSKAN_PENGAJUAN_ABSENSI', c.id::text,
          jsonb_build_object('jenis', c.jenis, 'user_id', c.user_id, 'tanggal', c.tanggal, 'masuk', to_char(c.jam_masuk, 'HH24:MI'),
                             'pulang', to_char(c.jam_pulang, 'HH24:MI'), 'setuju', p_setuju, 'catatan', p_catatan,
                             'lewatBatas', c.lewat_batas, 'agen', p_oleh_agen),
          p_nama_pemutus || ' memutuskan ' || lower(v_jenis) || ' ' || coalesce(v_nama, '') || ' tanggal ' || c.tanggal);

  return jsonb_build_object('success', true, 'status', case when p_setuju then 'DISETUJUI' else 'DITOLAK' end,
    'nama', v_nama, 'tanggal', c.tanggal, 'jenis', c.jenis,
    'msg', v_jenis || ' ' || coalesce(v_nama, '') || case when p_setuju then ' disetujui.' else ' ditolak.' end);
end;
$$;

create or replace function public.putuskan_pengajuan_absensi(p_id uuid, p_setuju boolean, p_catatan text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  c public.attendance_corrections;
  v_pemutus public.profiles;
begin
  select * into v_pemutus from public.profiles where id = auth.uid() and status = 'AKTIF';
  if v_pemutus.id is null or v_pemutus.bagian not in ('Owner','Finance') then
    raise exception 'Hanya Owner/Finance yang boleh memutuskan koreksi absensi' using errcode = '42501';
  end if;
  if p_setuju is null then raise exception 'Pilih keputusan: setujui atau tolak' using errcode = '22023'; end if;
  select * into c from public.attendance_corrections where id = p_id for update;
  if c.id is null then raise exception 'Pengajuan tidak ditemukan' using errcode = 'P0002'; end if;
  if c.status <> 'MENUNGGU' then
    return jsonb_build_object('success', false, 'status', c.status, 'msg', 'Pengajuan sudah diputuskan: ' || c.status || '.');
  end if;
  if c.user_id = v_pemutus.id then
    raise exception 'Tidak boleh memutuskan pengajuan sendiri' using errcode = '42501';
  end if;
  if c.lewat_batas and p_setuju and v_pemutus.bagian <> 'Owner' then
    raise exception 'Pengajuan ini lewat batas (%). Hanya Owner yang boleh menyetujui.',
      case c.lewat_batas_sebab when 'BATAS_WAKTU' then 'lewat H+1 jam 12:00' else 'jatah bulan ini habis' end using errcode = '42501';
  end if;
  if not p_setuju and char_length(btrim(coalesce(p_catatan, ''))) < 5 then
    raise exception 'Tulis alasan penolakan minimal 5 huruf' using errcode = '22023';
  end if;
  if public._slip_terbit(c.tanggal) then
    raise exception 'Slip gaji bulan % sudah terbit. Batalkan penerbitan dulu.', to_char(c.tanggal, 'YYYY-MM') using errcode = '42501';
  end if;
  return public._terapkan_pengajuan_absensi(c, p_setuju, p_catatan, v_pemutus.id, null, v_pemutus.nama);
end;
$$;

-- ----------------------------------------------------------------------------
-- F4. Lembur dari aplikasi
-- ----------------------------------------------------------------------------
-- Karyawan mengajukan (perkiraan selesai + alasan). Hari ini s.d. 7 hari ke depan,
-- sebelum tap pulang. Pengajuan yang masih menunggu diperbarui; kalau sudah
-- disetujui dan jam baru lebih lama = pengajuan perpanjangan.
create or replace function public.ajukan_lembur(p_tanggal date, p_jam_selesai text, p_alasan text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  p public.profiles;
  v_hari_ini date := (public._wib_sekarang())::date;
  v_tanggal date := coalesce(p_tanggal, (public._wib_sekarang())::date);
  v_jam time := public._jam_dari_teks(p_jam_selesai, 'Perkiraan selesai');
  v_alasan text := btrim(coalesce(p_alasan, ''));
  v_jadwal record;
  v_disetujui time;
  v_id uuid;
  v_baru boolean := true;
begin
  p := public._pemanggil_karyawan();
  if v_tanggal < v_hari_ini or v_tanggal > v_hari_ini + 7 then
    raise exception 'Tanggal lembur harus hari ini sampai 7 hari ke depan' using errcode = '22023';
  end if;
  if v_jam is null then raise exception 'Isi perkiraan jam selesai' using errcode = '22023'; end if;
  if char_length(v_alasan) < 5 or char_length(v_alasan) > 300 then
    raise exception 'Alasan lembur wajib 5-300 huruf (diterima % huruf)', char_length(v_alasan) using errcode = '22023';
  end if;
  if exists (select 1 from public.attendance_events where user_id = p.id and tanggal = v_tanggal and tipe = 'PULANG' and status = 'DITERIMA') then
    return jsonb_build_object('success', false, 'code', 'SUDAH_PULANG',
      'msg', 'Kamu sudah tap pulang. Lembur hari ini dihitung dari tap pulang dan diperiksa Owner/Finance.');
  end if;
  select * into v_jadwal from public.get_jadwal_karyawan(p.id, v_tanggal);
  if v_jam <= coalesce(v_jadwal.jam_pulang, '18:00'::time) then
    raise exception 'Perkiraan selesai harus setelah jadwal pulang (%)', to_char(v_jadwal.jam_pulang, 'HH24:MI') using errcode = '22023';
  end if;
  select max(jam_selesai_disetujui) into v_disetujui from public.lembur_pengajuan
   where user_id = p.id and tanggal = v_tanggal and status = 'DISETUJUI';
  if v_disetujui is not null and v_jam <= v_disetujui then
    return jsonb_build_object('success', false, 'code', 'SUDAH_DISETUJUI',
      'msg', 'Lembur sudah disetujui sampai ' || to_char(v_disetujui, 'HH24:MI') || '.');
  end if;

  update public.lembur_pengajuan
     set jam_selesai_rencana = v_jam, alasan = v_alasan, updated_at = now()
   where user_id = p.id and tanggal = v_tanggal and status = 'MENUNGGU' and sumber = 'KARYAWAN'
  returning id into v_id;
  if v_id is not null then
    v_baru := false;
  else
    if exists (select 1 from public.lembur_pengajuan where user_id = p.id and tanggal = v_tanggal and status = 'MENUNGGU_KARYAWAN') then
      return jsonb_build_object('success', false, 'code', 'ADA_DARI_ATASAN',
        'msg', 'Ada lembur dari atasan yang menunggu jawabanmu. Terima atau tolak dulu di Absensi Saya.');
    end if;
    insert into public.lembur_pengajuan(user_id, tanggal, jam_selesai_rencana, alasan, sumber, dibuat_oleh)
    values (p.id, v_tanggal, v_jam, v_alasan, 'KARYAWAN', p.id)
    returning id into v_id;
  end if;

  perform public._kabari_penyetuju_absensi(
    'Pengajuan lembur: ' || p.nama,
    p.nama || ' · ' || to_char(v_tanggal, 'DD-MM-YYYY') || ': lembur sampai ' || to_char(v_jam, 'HH24:MI') ||
      ' (jadwal pulang ' || to_char(v_jadwal.jam_pulang, 'HH24:MI') || '). Alasan: ' || v_alasan ||
      case when v_disetujui is not null then '. Perpanjangan dari ' || to_char(v_disetujui, 'HH24:MI') || '.' else '.' end,
    'lembur-' || replace(v_id::text, '-', ''));

  return jsonb_build_object('success', true, 'id', v_id, 'status', 'MENUNGGU', 'baru', v_baru,
    'msg', 'Pengajuan lembur sampai ' || to_char(v_jam, 'HH24:MI') || ' terkirim. Pengingat tap pulang dimundurkan ke jam itu.');
end;
$$;

-- Atasan (Owner/Finance) membuat lembur untuk karyawan; karyawan menekan Terima.
create or replace function public.buat_lembur_atasan(p_user_id uuid, p_tanggal date, p_jam_selesai text, p_alasan text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_atasan public.profiles;
  v_k public.profiles;
  v_hari_ini date := (public._wib_sekarang())::date;
  v_jam time := public._jam_dari_teks(p_jam_selesai, 'Jam selesai');
  v_alasan text := btrim(coalesce(p_alasan, ''));
  v_jadwal record;
  v_id uuid;
begin
  select * into v_atasan from public.profiles where id = auth.uid() and status = 'AKTIF';
  if v_atasan.id is null or v_atasan.bagian not in ('Owner','Finance') then
    raise exception 'Hanya Owner/Finance yang boleh membuat lembur untuk karyawan' using errcode = '42501';
  end if;
  select * into v_k from public.profiles where id = p_user_id and status = 'AKTIF';
  if v_k.id is null or v_k.bagian in ('Owner','Finance') then
    raise exception 'Karyawan tidak ditemukan / tidak memakai absensi' using errcode = '22023';
  end if;
  if p_tanggal is null or p_tanggal < v_hari_ini or p_tanggal > v_hari_ini + 7 then
    raise exception 'Tanggal lembur harus hari ini sampai 7 hari ke depan' using errcode = '22023';
  end if;
  if v_jam is null then raise exception 'Isi jam selesai lembur' using errcode = '22023'; end if;
  if char_length(v_alasan) < 5 or char_length(v_alasan) > 300 then
    raise exception 'Alasan lembur wajib 5-300 huruf' using errcode = '22023';
  end if;
  if exists (select 1 from public.attendance_events where user_id = v_k.id and tanggal = p_tanggal and tipe = 'PULANG' and status = 'DITERIMA') then
    return jsonb_build_object('success', false, 'code', 'SUDAH_PULANG', 'msg', v_k.nama || ' sudah tap pulang tanggal itu. Lembur diperiksa di Review Telat.');
  end if;
  select * into v_jadwal from public.get_jadwal_karyawan(v_k.id, p_tanggal);
  if v_jam <= coalesce(v_jadwal.jam_pulang, '18:00'::time) then
    raise exception 'Jam selesai harus setelah jadwal pulang % (%)', v_k.nama, to_char(v_jadwal.jam_pulang, 'HH24:MI') using errcode = '22023';
  end if;
  if exists (select 1 from public.lembur_pengajuan where user_id = v_k.id and tanggal = p_tanggal and status in ('MENUNGGU','MENUNGGU_KARYAWAN')) then
    return jsonb_build_object('success', false, 'code', 'SUDAH_ADA', 'msg', 'Sudah ada pengajuan lembur yang menunggu untuk tanggal itu.');
  end if;

  insert into public.lembur_pengajuan(user_id, tanggal, jam_selesai_rencana, alasan, sumber, dibuat_oleh, status)
  values (v_k.id, p_tanggal, v_jam, v_alasan, 'ATASAN', v_atasan.id, 'MENUNGGU_KARYAWAN')
  returning id into v_id;

  insert into public.notifications(user_id, judul, isi, tipe, menu)
  values (v_k.id, 'Ada lembur dari ' || v_atasan.nama,
          to_char(p_tanggal, 'DD-MM-YYYY') || ': lembur sampai ' || to_char(v_jam, 'HH24:MI') || '. ' || v_alasan || '. Tekan Terima di Absensi Saya.',
          'INFO', 's-absensi-saya');
  perform public._antre_push(v_k.id, 'LEMBUR_ATASAN', 'Ada lembur dari ' || v_atasan.nama,
          to_char(p_tanggal, 'DD-MM-YYYY') || ': sampai ' || to_char(v_jam, 'HH24:MI') || '. ' || v_alasan,
          '/?goto=absensi-saya', 'lembur-' || replace(v_id::text, '-', ''), '[]'::jsonb, 86400);

  insert into public.audit_logs(actor, action, target, after_data, catatan)
  values (v_atasan.id, 'BUAT_LEMBUR_ATASAN', v_id::text,
          jsonb_build_object('user_id', v_k.id, 'tanggal', p_tanggal, 'jam', to_char(v_jam, 'HH24:MI'), 'alasan', v_alasan),
          v_atasan.nama || ' membuat lembur ' || v_k.nama);

  return jsonb_build_object('success', true, 'id', v_id, 'status', 'MENUNGGU_KARYAWAN',
    'msg', 'Lembur untuk ' || v_k.nama || ' dibuat. Menunggu ' || v_k.nama || ' menekan Terima.');
end;
$$;

-- Karyawan menjawab lembur dari atasan.
create or replace function public.jawab_lembur_atasan(p_id uuid, p_terima boolean, p_alasan text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  l public.lembur_pengajuan;
  v_nama text;
begin
  if auth.uid() is null then raise exception 'Harus login' using errcode = '28000'; end if;
  if p_terima is null then raise exception 'Pilih Terima atau Tolak' using errcode = '22023'; end if;
  select * into l from public.lembur_pengajuan where id = p_id for update;
  if l.id is null or l.user_id <> auth.uid() then
    raise exception 'Lembur tidak ditemukan' using errcode = 'P0002';
  end if;
  if l.status <> 'MENUNGGU_KARYAWAN' then
    return jsonb_build_object('success', false, 'msg', 'Lembur ini sudah dijawab: ' || l.status || '.');
  end if;
  if not p_terima and char_length(btrim(coalesce(p_alasan, ''))) < 5 then
    raise exception 'Tulis alasan menolak minimal 5 huruf' using errcode = '22023';
  end if;
  select nama into v_nama from public.profiles where id = l.user_id;

  update public.lembur_pengajuan
     set status = case when p_terima then 'DISETUJUI' else 'DITOLAK' end,
         jam_selesai_disetujui = case when p_terima then l.jam_selesai_rencana end,
         diputuskan_oleh = l.dibuat_oleh, diputuskan_at = now(), diterima_karyawan_at = now(),
         catatan_keputusan = case when p_terima then 'Diterima karyawan' else 'Ditolak karyawan: ' || btrim(p_alasan) end,
         updated_at = now()
   where id = l.id;

  if l.dibuat_oleh is not null then
    insert into public.notifications(user_id, judul, isi, tipe, menu)
    values (l.dibuat_oleh, 'Lembur ' || case when p_terima then 'diterima ' else 'ditolak ' end || coalesce(v_nama, ''),
            to_char(l.tanggal, 'DD-MM-YYYY') || ' sampai ' || to_char(l.jam_selesai_rencana, 'HH24:MI') ||
            case when p_terima then '.' else '. Alasan: ' || btrim(p_alasan) end, 'INFO', 's-persetujuan-absensi');
    perform public._antre_push(l.dibuat_oleh, 'KEPUTUSAN',
            'Lembur ' || case when p_terima then 'diterima ' else 'ditolak ' end || coalesce(v_nama, ''),
            to_char(l.tanggal, 'DD-MM-YYYY') || ' sampai ' || to_char(l.jam_selesai_rencana, 'HH24:MI'),
            '/?goto=persetujuan', 'lembur-' || replace(l.id::text, '-', ''), '[]'::jsonb, 86400);
  end if;

  insert into public.audit_logs(actor, action, target, after_data, catatan)
  values (auth.uid(), 'JAWAB_LEMBUR_ATASAN', l.id::text,
          jsonb_build_object('terima', p_terima, 'tanggal', l.tanggal, 'jam', to_char(l.jam_selesai_rencana, 'HH24:MI')),
          coalesce(v_nama, '') || case when p_terima then ' menerima' else ' menolak' end || ' lembur');

  return jsonb_build_object('success', true, 'status', case when p_terima then 'DISETUJUI' else 'DITOLAK' end,
    'msg', case when p_terima then 'Lembur diterima, sampai ' || to_char(l.jam_selesai_rencana, 'HH24:MI') || '.' else 'Lembur ditolak.' end);
end;
$$;

-- Penyetuju (Owner/Finance): Setujui (boleh ubah jam selesai) atau Tolak.
create or replace function public._terapkan_keputusan_lembur(
  l public.lembur_pengajuan, p_setuju boolean, p_jam time, p_catatan text, p_oleh uuid, p_oleh_agen uuid, p_nama_pemutus text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nama text;
  v_jam time := coalesce(p_jam, l.jam_selesai_rencana);
  v_jadwal record;
  v_ada_pulang boolean;
begin
  select nama into v_nama from public.profiles where id = l.user_id;
  if p_setuju then
    select * into v_jadwal from public.get_jadwal_karyawan(l.user_id, l.tanggal);
    if v_jam <= coalesce(v_jadwal.jam_pulang, '18:00'::time) then
      raise exception 'Jam selesai lembur harus setelah jadwal pulang (%). Diisi %',
        to_char(v_jadwal.jam_pulang, 'HH24:MI'), to_char(v_jam, 'HH24:MI') using errcode = '22023';
    end if;
  end if;

  update public.lembur_pengajuan
     set status = case when p_setuju then 'DISETUJUI' else 'DITOLAK' end,
         jam_selesai_disetujui = case when p_setuju then v_jam end,
         diputuskan_oleh = p_oleh, diputuskan_oleh_agen = p_oleh_agen, diputuskan_at = now(),
         catatan_keputusan = nullif(btrim(coalesce(p_catatan, '')), ''), updated_at = now()
   where id = l.id;

  -- Kalau karyawan sudah tap pulang, hitung lembur hari itu sekarang juga.
  select exists (select 1 from public.attendance_events where user_id = l.user_id and tanggal = l.tanggal
                   and tipe = 'PULANG' and status = 'DITERIMA') into v_ada_pulang;
  if v_ada_pulang then
    perform public._sinkron_ledger_hari(l.user_id, l.tanggal);
  end if;

  perform public._kabari_karyawan_absensi(l.user_id,
    'Lembur ' || case when p_setuju then 'disetujui' else 'ditolak' end,
    to_char(l.tanggal, 'DD-MM-YYYY') || ': ' ||
      case when p_setuju then 'disetujui sampai ' || to_char(v_jam, 'HH24:MI') ||
                case when v_jam <> l.jam_selesai_rencana then ' (diubah dari ' || to_char(l.jam_selesai_rencana, 'HH24:MI') || ')' else '' end ||
                ' oleh ' || p_nama_pemutus || '. Tap pulang saat selesai; lembur dihitung dari tap pulang, maksimal jam ini.'
           else 'ditolak ' || p_nama_pemutus || '. Alasan: ' || coalesce(nullif(btrim(p_catatan), ''), '-') end,
    'KEPUTUSAN', '/?goto=absensi-saya', 'lembur-' || replace(l.id::text, '-', ''));

  insert into public.audit_logs(actor, action, target, after_data, catatan)
  values (p_oleh, 'PUTUSKAN_LEMBUR_PENGAJUAN', l.id::text,
          jsonb_build_object('user_id', l.user_id, 'tanggal', l.tanggal, 'rencana', to_char(l.jam_selesai_rencana, 'HH24:MI'),
                             'disetujui', case when p_setuju then to_char(v_jam, 'HH24:MI') end, 'setuju', p_setuju,
                             'catatan', p_catatan, 'agen', p_oleh_agen),
          p_nama_pemutus || ' memutuskan lembur ' || coalesce(v_nama, '') || ' tanggal ' || l.tanggal);

  return jsonb_build_object('success', true, 'status', case when p_setuju then 'DISETUJUI' else 'DITOLAK' end,
    'nama', v_nama, 'tanggal', l.tanggal, 'jamSelesai', case when p_setuju then to_char(v_jam, 'HH24:MI') end,
    'msg', 'Lembur ' || coalesce(v_nama, '') || case when p_setuju then ' disetujui sampai ' || to_char(v_jam, 'HH24:MI') || '.' else ' ditolak.' end);
end;
$$;

create or replace function public.putuskan_lembur_pengajuan(p_id uuid, p_setuju boolean, p_jam_selesai text default null, p_catatan text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  l public.lembur_pengajuan;
  v_pemutus public.profiles;
begin
  select * into v_pemutus from public.profiles where id = auth.uid() and status = 'AKTIF';
  if v_pemutus.id is null or v_pemutus.bagian not in ('Owner','Finance') then
    raise exception 'Hanya Owner/Finance yang boleh memutuskan lembur' using errcode = '42501';
  end if;
  if p_setuju is null then raise exception 'Pilih keputusan: setujui atau tolak' using errcode = '22023'; end if;
  select * into l from public.lembur_pengajuan where id = p_id for update;
  if l.id is null then raise exception 'Pengajuan lembur tidak ditemukan' using errcode = 'P0002'; end if;
  if l.status <> 'MENUNGGU' then
    return jsonb_build_object('success', false, 'status', l.status, 'msg', 'Pengajuan lembur sudah diputuskan: ' || l.status || '.');
  end if;
  if l.user_id = v_pemutus.id then raise exception 'Tidak boleh memutuskan pengajuan sendiri' using errcode = '42501'; end if;
  if not p_setuju and char_length(btrim(coalesce(p_catatan, ''))) < 5 then
    raise exception 'Tulis alasan penolakan minimal 5 huruf' using errcode = '22023';
  end if;
  if public._slip_terbit(l.tanggal) then
    raise exception 'Slip gaji bulan % sudah terbit. Batalkan penerbitan dulu.', to_char(l.tanggal, 'YYYY-MM') using errcode = '42501';
  end if;
  return public._terapkan_keputusan_lembur(l, p_setuju, public._jam_dari_teks(p_jam_selesai, 'Jam selesai'), p_catatan,
                                          v_pemutus.id, null, v_pemutus.nama);
end;
$$;

create or replace function public.batalkan_lembur_pengajuan(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_n integer;
begin
  if auth.uid() is null then raise exception 'Harus login' using errcode = '28000'; end if;
  update public.lembur_pengajuan set status = 'DIBATALKAN', updated_at = now(), catatan_keputusan = 'Dibatalkan karyawan'
   where id = p_id and user_id = auth.uid() and status = 'MENUNGGU';
  get diagnostics v_n = row_count;
  if v_n = 0 then
    return jsonb_build_object('success', false, 'msg', 'Pengajuan lembur tidak bisa dibatalkan (sudah diputuskan atau bukan milikmu).');
  end if;
  return jsonb_build_object('success', true, 'msg', 'Pengajuan lembur dibatalkan.');
end;
$$;

-- ----------------------------------------------------------------------------
-- F5. Data layar
-- ----------------------------------------------------------------------------
-- Absensi Saya (karyawan): aturan, jatah, pengajuan koreksi & lembur bulan itu,
-- jadwal hari ini. Status harian tetap dari kalender (getAbsensiMatrixUser).
create or replace function public.get_absensi_saya(p_bulan text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  p public.profiles;
  v_mulai date;
  v_akhir date;
  v_hari_ini date := (public._wib_sekarang())::date;
  v_jadwal record;
  v_aturan jsonb := public.aturan_absensi();
begin
  select * into p from public.profiles where id = auth.uid() and status = 'AKTIF';
  if p.id is null then raise exception 'Harus login' using errcode = '28000'; end if;
  if p_bulan !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'Bulan tidak valid: %', p_bulan using errcode = '22023'; end if;
  v_mulai := (p_bulan || '-01')::date;
  v_akhir := (v_mulai + interval '1 month - 1 day')::date;
  select * into v_jadwal from public.get_jadwal_karyawan(p.id, v_hari_ini);

  return jsonb_build_object(
    'success', true,
    'bulan', p_bulan,
    'hariIni', v_hari_ini,
    'sekarang', to_char(public._wib_sekarang(), 'YYYY-MM-DD HH24:MI'),
    'aturan', v_aturan,
    'jatah', jsonb_build_object('maks', (v_aturan->>'maksPerBulan')::integer,
                                'terpakai', public._jatah_koreksi_terpakai(p.id, v_mulai)),
    'jadwalHariIni', jsonb_build_object('shift', v_jadwal.shift_name,
                                        'masuk', to_char(v_jadwal.jam_masuk, 'HH24:MI'),
                                        'pulang', to_char(v_jadwal.jam_pulang, 'HH24:MI'),
                                        'batasPulang', to_char(public._batas_jam_pulang(p.id, v_hari_ini, v_jadwal.jam_pulang), 'HH24:MI')),
    'pengajuan', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'jenis', c.jenis, 'tanggal', c.tanggal,
               'jamMasuk', to_char(c.jam_masuk, 'HH24:MI'), 'jamPulang', to_char(c.jam_pulang, 'HH24:MI'),
               'alasan', public._label_alasan(c.alasan_kode), 'alasanTeks', c.alasan,
               'adaFoto', c.bukti_foto is not null, 'saksi', s.nama,
               'status', c.status, 'lewatBatas', c.lewat_batas, 'sebab', c.lewat_batas_sebab,
               'catatan', c.catatan_keputusan, 'diputuskanAt', c.diputuskan_at, 'dibuat', c.created_at)
             order by c.tanggal desc, c.created_at desc)
        from public.attendance_corrections c
        left join public.profiles s on s.id = c.saksi_id
       where c.user_id = p.id and c.tanggal between v_mulai and v_akhir), '[]'::jsonb),
    'lembur', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', l.id, 'tanggal', l.tanggal, 'sumber', l.sumber, 'dari', a.nama,
               'rencana', to_char(l.jam_selesai_rencana, 'HH24:MI'), 'disetujui', to_char(l.jam_selesai_disetujui, 'HH24:MI'),
               'alasan', l.alasan, 'status', l.status, 'catatan', l.catatan_keputusan, 'dibuat', l.created_at)
             order by l.tanggal desc, l.created_at desc)
        from public.lembur_pengajuan l
        left join public.profiles a on a.id = l.dibuat_oleh
       where l.user_id = p.id and (l.tanggal between v_mulai and v_akhir or l.tanggal >= v_hari_ini)), '[]'::jsonb),
    'saksi', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'nama', s.nama, 'jabatan', coalesce(nullif(s.jabatan, ''), s.bagian)) order by s.nama)
        from public.profiles s
       where s.status = 'AKTIF' and s.id <> p.id
         and (s.bagian in ('Owner','Finance') or coalesce(s.jabatan, '') ilike 'Kepala%')), '[]'::jsonb)
  );
end;
$$;

-- Persetujuan Absensi (Owner/Finance): semua yang menunggu + riwayat 14 hari.
create or replace function public.get_persetujuan_absensi()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare v_peran text := public.current_bagian();
begin
  if v_peran is null or v_peran not in ('Owner','Finance') then
    raise exception 'Akses ditolak: hanya Owner/Finance' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'success', true,
    'peran', v_peran,
    'pengajuan', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.id, 'userId', c.user_id, 'nama', k.nama, 'bagian', k.bagian, 'jabatan', k.jabatan,
               'jenis', c.jenis, 'tanggal', c.tanggal,
               'jamMasuk', to_char(c.jam_masuk, 'HH24:MI'), 'jamPulang', to_char(c.jam_pulang, 'HH24:MI'),
               'tapMasuk', (select to_char(min(e.jam), 'HH24:MI') from public.attendance_events e
                             where e.user_id = c.user_id and e.tanggal = c.tanggal and e.tipe = 'MASUK' and e.status = 'DITERIMA'),
               'tapPulang', (select to_char(max(e.jam), 'HH24:MI') from public.attendance_events e
                              where e.user_id = c.user_id and e.tanggal = c.tanggal and e.tipe = 'PULANG' and e.status = 'DITERIMA'),
               'tapDitolak', (select count(*) from public.attendance_events e
                               where e.user_id = c.user_id and e.tanggal = c.tanggal and e.status = 'DITOLAK'),
               'shift', c.shift_nama, 'jadwalMasuk', to_char(c.jadwal_masuk, 'HH24:MI'), 'jadwalPulang', to_char(c.jadwal_pulang, 'HH24:MI'),
               'alasan', public._label_alasan(c.alasan_kode), 'alasanTeks', c.alasan,
               'buktiFoto', c.bukti_foto, 'saksi', s.nama,
               'jarak', c.jarak_kantor_meter, 'akurasi', c.akurasi_meter, 'lokasiError', c.lokasi_error,
               'lewatBatas', c.lewat_batas, 'sebab', c.lewat_batas_sebab,
               'jatahTerpakai', public._jatah_koreksi_terpakai(c.user_id, c.tanggal),
               'terkunci', public._slip_terbit(c.tanggal), 'dibuat', c.created_at)
             order by c.created_at)
        from public.attendance_corrections c
        join public.profiles k on k.id = c.user_id
        left join public.profiles s on s.id = c.saksi_id
       where c.status = 'MENUNGGU'), '[]'::jsonb),
    'lembur', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', l.id, 'userId', l.user_id, 'nama', k.nama, 'bagian', k.bagian, 'tanggal', l.tanggal,
               'sumber', l.sumber, 'status', l.status, 'rencana', to_char(l.jam_selesai_rencana, 'HH24:MI'),
               'disetujuiSebelumnya', (select to_char(max(x.jam_selesai_disetujui), 'HH24:MI') from public.lembur_pengajuan x
                                        where x.user_id = l.user_id and x.tanggal = l.tanggal and x.status = 'DISETUJUI'),
               'jadwalPulang', (select to_char(j.jam_pulang, 'HH24:MI') from public.get_jadwal_karyawan(l.user_id, l.tanggal) j),
               'alasan', l.alasan, 'terkunci', public._slip_terbit(l.tanggal), 'dibuat', l.created_at)
             order by l.tanggal, l.created_at)
        from public.lembur_pengajuan l
        join public.profiles k on k.id = l.user_id
       where l.status in ('MENUNGGU','MENUNGGU_KARYAWAN')), '[]'::jsonb),
    'riwayat', coalesce((
      select jsonb_agg(x order by x->>'waktu' desc) from (
        select jsonb_build_object('jenis', c.jenis, 'nama', k.nama, 'tanggal', c.tanggal, 'status', c.status,
                                  'oleh', coalesce(d.nama, ag.nama), 'catatan', c.catatan_keputusan, 'waktu', c.diputuskan_at) x
          from public.attendance_corrections c
          join public.profiles k on k.id = c.user_id
          left join public.profiles d on d.id = c.diputuskan_oleh
          left join public.agent_accounts ag on ag.id = c.diputuskan_oleh_agen
         where c.status in ('DISETUJUI','DITOLAK') and c.diputuskan_at > now() - interval '14 days'
        union all
        select jsonb_build_object('jenis', 'LEMBUR', 'nama', k.nama, 'tanggal', l.tanggal, 'status', l.status,
                                  'oleh', coalesce(d.nama, ag.nama), 'catatan', l.catatan_keputusan, 'waktu', l.diputuskan_at,
                                  'jam', to_char(l.jam_selesai_disetujui, 'HH24:MI'))
          from public.lembur_pengajuan l
          join public.profiles k on k.id = l.user_id
          left join public.profiles d on d.id = l.diputuskan_oleh
          left join public.agent_accounts ag on ag.id = l.diputuskan_oleh_agen
         where l.status in ('DISETUJUI','DITOLAK') and l.diputuskan_at > now() - interval '14 days'
      ) r), '[]'::jsonb),
    'karyawan', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'nama', p.nama, 'bagian', p.bagian) order by p.nama)
        from public.profiles p where p.status = 'AKTIF' and p.bagian not in ('Owner','Finance')), '[]'::jsonb)
  );
end;
$$;

-- Catatan rekap gaji (Owner/Finance): koreksi, lembur dari aplikasi, dan hari
-- "setengah hari" (hanya ditandai; gaji tidak diubah — keputusan Ko 26 Des).
create or replace function public.get_catatan_absensi_gaji(p_bulan text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_mulai date;
  v_akhir date;
begin
  if not public.is_payroll_admin() then
    raise exception 'Akses ditolak: hanya Owner/Finance' using errcode = '42501';
  end if;
  if p_bulan !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'Bulan tidak valid: %', p_bulan using errcode = '22023'; end if;
  v_mulai := (p_bulan || '-01')::date;
  v_akhir := least((v_mulai + interval '1 month - 1 day')::date, (public._wib_sekarang())::date);

  return coalesce((
    select jsonb_object_agg(u.id::text, jsonb_build_object(
      'pengajuan', coalesce((
        select jsonb_agg(jsonb_build_object('jenis', c.jenis, 'tanggal', c.tanggal, 'status', c.status,
                                            'lewatBatas', c.lewat_batas,
                                            'jamMasuk', to_char(c.jam_masuk, 'HH24:MI'), 'jamPulang', to_char(c.jam_pulang, 'HH24:MI'))
                         order by c.tanggal)
          from public.attendance_corrections c
         where c.user_id = u.id and c.tanggal between v_mulai and (v_mulai + interval '1 month - 1 day')::date
           and c.status <> 'DIBATALKAN'), '[]'::jsonb),
      'lembur', coalesce((
        select jsonb_agg(jsonb_build_object('tanggal', l.tanggal, 'status', l.status, 'sumber', l.sumber,
                                            'disetujui', to_char(l.jam_selesai_disetujui, 'HH24:MI'))
                         order by l.tanggal)
          from public.lembur_pengajuan l
         where l.user_id = u.id and l.tanggal between v_mulai and (v_mulai + interval '1 month - 1 day')::date
           and l.status in ('DISETUJUI','DITOLAK')), '[]'::jsonb),
      'setengahHari', coalesce((
        select jsonb_agg(jsonb_build_object('tanggal', h.tanggal, 'ada', case when h.ada_masuk then 'MASUK' else 'PULANG' end)
                         order by h.tanggal)
          from (
            select e.tanggal,
                   bool_or(e.tipe = 'MASUK') as ada_masuk,
                   bool_or(e.tipe = 'PULANG') as ada_pulang
              from public.attendance_events e
             where e.user_id = u.id and e.status = 'DITERIMA' and e.tipe in ('MASUK','PULANG')
               and e.tanggal between v_mulai and v_akhir
             group by e.tanggal
          ) h
         where h.ada_masuk <> h.ada_pulang
           and extract(dow from h.tanggal) <> 0
           and not exists (select 1 from public.holidays x where x.tanggal = h.tanggal and x.difasilitasi)
           and not exists (select 1 from public.leave_requests r where r.user_id = u.id and r.tanggal = h.tanggal and r.status = 'DISETUJUI')
           and not exists (select 1 from public.attendance_corrections c
                            where c.user_id = u.id and c.tanggal = h.tanggal and c.status in ('MENUNGGU','DISETUJUI')
                              and not c.lewat_batas)
           and now() > public._batas_koreksi(h.tanggal)), '[]'::jsonb)
    ))
    from public.profiles u
   where u.status = 'AKTIF' and u.bagian not in ('Owner','Finance')), '{}'::jsonb);
end;
$$;

-- ----------------------------------------------------------------------------
-- G. Keputusan Ko 26 Des: Finance (Desi) juga boleh memutuskan lembur jalur lama
--    (Review Telat). Ditambal dari definisi live supaya isi lain tidak berubah.
-- ----------------------------------------------------------------------------
do $patch$
declare def text; baru text;
begin
  select pg_get_functiondef('public.decide_overtime_request(uuid,boolean)'::regprocedure) into def;
  if position($s$bagian in ('Owner','Finance') and status = 'AKTIF'$s$ in def) = 0 then
    baru := replace(def, $s$bagian = 'Owner' and status = 'AKTIF'$s$, $s$bagian in ('Owner','Finance') and status = 'AKTIF'$s$);
    baru := replace(baru, $s$'Hanya Owner dapat memutuskan lembur'$s$, $s$'Hanya Owner/Finance dapat memutuskan lembur'$s$);
    if baru = def then raise exception 'Pola cek Owner di decide_overtime_request tidak ditemukan; migrasi dibatalkan'; end if;
    execute baru;
  end if;
end;
$patch$;

-- ----------------------------------------------------------------------------
-- Hak akses fungsi
-- ----------------------------------------------------------------------------
revoke all on function public.aturan_absensi() from public, anon;
revoke all on function public._batas_koreksi(date) from public, anon, authenticated;
revoke all on function public._sinkron_ledger_hari(uuid,date) from public, anon, authenticated;
revoke all on function public._pemanggil_karyawan() from public, anon, authenticated;
revoke all on function public._jatah_koreksi_terpakai(uuid,date) from public, anon, authenticated;
revoke all on function public._slip_terbit(date) from public, anon, authenticated;
revoke all on function public._batas_jam_pulang(uuid,date,time) from public, anon, authenticated;
revoke all on function public._label_alasan(text) from public, anon, authenticated;
revoke all on function public._cek_alasan(text,text) from public, anon, authenticated;
revoke all on function public._kabari_penyetuju_absensi(text,text,text) from public, anon, authenticated;
revoke all on function public._kabari_karyawan_absensi(uuid,text,text,text,text,text) from public, anon, authenticated;
revoke all on function public._terapkan_pengajuan_absensi(public.attendance_corrections,boolean,text,uuid,uuid,text) from public, anon, authenticated;
revoke all on function public._terapkan_keputusan_lembur(public.lembur_pengajuan,boolean,time,text,uuid,uuid,text) from public, anon, authenticated;
revoke all on function public._lembur_perlu_persetujuan() from public, anon, authenticated;
revoke all on function public.ajukan_konfirmasi_pulang(text,text,text,numeric,numeric,integer,text) from public, anon;
revoke all on function public.ajukan_koreksi_absensi(date,text,text,text,text,text,uuid) from public, anon;
revoke all on function public.batalkan_pengajuan_absensi(uuid) from public, anon;
revoke all on function public.putuskan_pengajuan_absensi(uuid,boolean,text) from public, anon;
revoke all on function public.ajukan_lembur(date,text,text) from public, anon;
revoke all on function public.buat_lembur_atasan(uuid,date,text,text) from public, anon;
revoke all on function public.jawab_lembur_atasan(uuid,boolean,text) from public, anon;
revoke all on function public.putuskan_lembur_pengajuan(uuid,boolean,text,text) from public, anon;
revoke all on function public.batalkan_lembur_pengajuan(uuid) from public, anon;
revoke all on function public.get_absensi_saya(text) from public, anon;
revoke all on function public.get_persetujuan_absensi() from public, anon;
revoke all on function public.get_catatan_absensi_gaji(text) from public, anon;

grant execute on function public.aturan_absensi() to authenticated, service_role;
grant execute on function public._batas_koreksi(date) to service_role;
grant execute on function public._sinkron_ledger_hari(uuid,date) to service_role;
grant execute on function public._jatah_koreksi_terpakai(uuid,date) to service_role;
grant execute on function public._slip_terbit(date) to service_role;
grant execute on function public._terapkan_pengajuan_absensi(public.attendance_corrections,boolean,text,uuid,uuid,text) to service_role;
grant execute on function public._terapkan_keputusan_lembur(public.lembur_pengajuan,boolean,time,text,uuid,uuid,text) to service_role;
grant execute on function public.ajukan_konfirmasi_pulang(text,text,text,numeric,numeric,integer,text) to authenticated;
grant execute on function public.ajukan_koreksi_absensi(date,text,text,text,text,text,uuid) to authenticated;
grant execute on function public.batalkan_pengajuan_absensi(uuid) to authenticated;
grant execute on function public.putuskan_pengajuan_absensi(uuid,boolean,text) to authenticated;
grant execute on function public.ajukan_lembur(date,text,text) to authenticated;
grant execute on function public.buat_lembur_atasan(uuid,date,text,text) to authenticated;
grant execute on function public.jawab_lembur_atasan(uuid,boolean,text) to authenticated;
grant execute on function public.putuskan_lembur_pengajuan(uuid,boolean,text,text) to authenticated;
grant execute on function public.batalkan_lembur_pengajuan(uuid) to authenticated;
grant execute on function public.get_absensi_saya(text) to authenticated;
grant execute on function public.get_persetujuan_absensi() to authenticated;
grant execute on function public.get_catatan_absensi_gaji(text) to authenticated;

commit;

notify pgrst, 'reload schema';
