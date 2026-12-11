-- ============================================================================
-- Tanggal mulai kerja karyawan + hapus akun (10 Des 2026)
--
-- Tujuan:
--   1) profil punya kolom tgl_masuk (tanggal pertama bekerja),
--   2) tanggal SEBELUM tgl_masuk tidak dihitung alfa / denda,
--   3) karyawan mengisi tgl_masuk sendiri saat pertama masuk (popup),
--   4) Owner/Finance bisa mengatur & memperbaiki tgl_masuk,
--   5) bersihkan absen/denda lama yang terjadi sebelum tgl_masuk.
--
-- Aman dijalankan berulang.
-- ============================================================================

begin;

alter table public.profiles add column if not exists tgl_masuk date;
alter table public.profiles add column if not exists perlu_isi_tgl_masuk boolean not null default false;

comment on column public.profiles.tgl_masuk is
  'Tanggal pertama karyawan mulai bekerja. Tanggal sebelum ini tidak dihitung absen/denda.';

-- Hanya pendaftar baru yang diminta mengisi tanggal pada login pertama.
-- Karyawan lama tetap kosong sampai Owner mengisi secara manual.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.profiles (id, nama, bagian, jabatan, email, status, perlu_isi_tgl_masuk)
  values (new.id,
    coalesce(new.raw_user_meta_data->>'nama', split_part(new.email,'@',1)),
    coalesce(new.raw_user_meta_data->>'bagian', ''),
    coalesce(new.raw_user_meta_data->>'jabatan', ''),
    new.email, 'AKTIF', true)
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Pertahankan kolom lama pada urutan yang sama untuk klien yang sudah ada.
drop function if exists public.get_owner_accounts();
create function public.get_owner_accounts()
returns table(id uuid, nama text, bagian text, jabatan text, email text,
  status text, created_at timestamptz, nonaktif_at timestamptz, tgl_masuk date)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_owner() then
    raise exception 'Akses ditolak: hanya Owner yang boleh memantau akun' using errcode = '42501';
  end if;
  return query select p.id, p.nama, p.bagian, p.jabatan, p.email, p.status,
    p.created_at, p.nonaktif_at, p.tgl_masuk
    from public.profiles p order by p.created_at desc, p.nama asc;
end;
$$;
revoke all on function public.get_owner_accounts() from public, anon;
grant execute on function public.get_owner_accounts() to authenticated;

-- 1) Karyawan mengisi sendiri (hanya bila belum pernah diisi).
create or replace function public.set_my_start_date(p_tanggal date)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_lama date;
begin
  if v_uid is null then
    raise exception 'Silakan login dahulu' using errcode = '42501';
  end if;
  if p_tanggal is null then
    raise exception 'Tanggal mulai kerja wajib diisi' using errcode = '22023';
  end if;

  select tgl_masuk into v_lama from public.profiles where id = v_uid and perlu_isi_tgl_masuk = true;
  if not found then
    raise exception 'Tanggal karyawan lama diatur oleh Owner' using errcode = '42501';
  end if;
  if v_lama is not null then
    return jsonb_build_object('success', true, 'tglMasuk', v_lama, 'sudahAda', true);
  end if;

  update public.profiles set tgl_masuk = p_tanggal, perlu_isi_tgl_masuk = false,
    updated_at = now() where id = v_uid;

  insert into public.audit_logs(actor, action, target, after_data, catatan)
  values (v_uid, 'ISI_TGL_MASUK', v_uid::text, jsonb_build_object('tgl_masuk', p_tanggal),
          'Karyawan mengisi tanggal mulai kerja');

  return jsonb_build_object('success', true, 'tglMasuk', p_tanggal, 'sudahAda', false);
end;
$$;

revoke all on function public.set_my_start_date(date) from public, anon;
grant execute on function public.set_my_start_date(date) to authenticated;

-- 2) Owner/Finance mengatur atau memperbaiki tgl_masuk karyawan.
create or replace function public.set_user_start_date(p_user_id uuid, p_tanggal date)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nama text;
  v_bulan text;
  v_sync jsonb;
  v_run_id uuid;
  v_payroll_sync jsonb;
begin
  if not public.is_payroll_admin() then
    raise exception 'Akses ditolak: hanya Owner/Finance' using errcode = '42501';
  end if;
  select nama into v_nama from public.profiles where id = p_user_id;
  if v_nama is null then
    raise exception 'Karyawan tidak ditemukan' using errcode = 'P0002';
  end if;

  if p_tanggal is null then
    raise exception 'Tanggal mulai kerja wajib diisi' using errcode = '22023';
  end if;
  v_bulan := to_char(p_tanggal, 'YYYY-MM');
  if exists(select 1 from public.payroll_runs
    where bulan = v_bulan and status in ('CONFIRMED','PUBLISHED')) then
    raise exception 'Gaji bulan % sudah dikonfirmasi/terbit. Batalkan konfirmasi sebelum mengubah tanggal mulai kerja.', v_bulan
      using errcode = '22023';
  end if;
  update public.profiles set tgl_masuk = p_tanggal, perlu_isi_tgl_masuk = false,
    updated_at = now() where id = p_user_id;

  insert into public.audit_logs(actor, action, target, after_data, catatan)
  values (auth.uid(), 'ATUR_TGL_MASUK', p_user_id::text, jsonb_build_object('tgl_masuk', p_tanggal),
          'Owner mengatur tanggal mulai kerja ' || v_nama);

  -- Tanggal dan rekap/SP harus berubah bersama. Jika proses gagal, transaksi
  -- dibatalkan sehingga tidak ada kondisi tanggal baru + denda lama.
  if exists(select 1 from public.attendance_events
      where tanggal >= (v_bulan || '-01')::date
        and tanggal < ((v_bulan || '-01')::date + interval '1 month')
        and status = 'DITERIMA') then
    v_sync := public.process_absensi_lengkap(v_bulan);
    if coalesce((v_sync->>'success')::boolean, false) is not true then
      raise exception 'Gagal menghitung ulang absensi %: %', v_bulan,
        coalesce(v_sync->>'msg', 'penyebab tidak diketahui');
    end if;
  end if;
  if v_sync is null and exists(select 1 from public.attendance_details
      where user_id = p_user_id and tanggal < p_tanggal and tipe = 'ABSEN') then
    raise exception 'Ada alfa lama sebelum tanggal masuk, tetapi data tap bulan % tidak tersedia untuk menghitung ulang.', v_bulan;
  end if;

  select id into v_run_id from public.payroll_runs
    where bulan = v_bulan and status = 'DRAFT';
  if v_run_id is not null then
    v_payroll_sync := public.refresh_payroll_from_attendance(v_run_id);
    if coalesce((v_payroll_sync->>'success')::boolean, false) is not true then
      raise exception 'Gagal memperbarui draft gaji %', v_bulan;
    end if;
  end if;

  return jsonb_build_object('success', true, 'nama', v_nama, 'tglMasuk', p_tanggal,
    'reprocessMonth', case when v_sync is not null then v_bulan else null end);
end;
$$;

revoke all on function public.set_user_start_date(uuid, date) from public, anon;
grant execute on function public.set_user_start_date(uuid, date) to authenticated;

-- 3) Cegah pembuatan baris ABSEN sebelum tgl_masuk (termasuk proses rekap).
create or replace function public._blokir_absen_sebelum_masuk()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_masuk date;
begin
  if new.tipe <> 'ABSEN' then
    return new;
  end if;
  select tgl_masuk into v_masuk from public.profiles where id = new.user_id;
  if v_masuk is not null and new.tanggal < v_masuk then
    return null; -- abaikan: belum bekerja pada tanggal itu
  end if;
  return new;
end;
$$;

drop trigger if exists blokir_absen_sebelum_masuk on public.attendance_details;
create trigger blokir_absen_sebelum_masuk
before insert on public.attendance_details
for each row execute function public._blokir_absen_sebelum_masuk();

revoke all on function public._blokir_absen_sebelum_masuk() from public, anon, authenticated;

-- Rekap resmi harus melewati tanggal sebelum mulai kerja SEBELUM menambah
-- angka mingguan. Trigger di atas hanya menjaga ledger, bukan counter mingguan.
do $patch$
declare v_def text; v_next text;
begin
  select pg_get_functiondef('public.process_absensi_app_to_rekap(text)'::regprocedure) into v_def;
  if position('r_user.tgl_masuk' in v_def) = 0 then
    v_next := replace(v_def, 'select p.id, coalesce(s.gaji_bulanan',
      'select p.id, p.tgl_masuk, coalesce(s.gaji_bulanan');
    v_next := replace(v_next, 'v_tanggal := make_date(v_year, v_month, v_day);',
      'v_tanggal := make_date(v_year, v_month, v_day);' || chr(10) ||
      '      if r_user.tgl_masuk is not null and v_tanggal < r_user.tgl_masuk then continue; end if;');
    v_next := replace(v_next,
      'where p.status = ''AKTIF'' and p.bagian not in (''Owner'', ''Finance'')',
      'where p.status = ''AKTIF'' and p.bagian not in (''Owner'', ''Finance'') and p.perlu_isi_tgl_masuk = false');
    if v_next = v_def or position('p.tgl_masuk' in v_next) = 0
       or position('if r_user.tgl_masuk is not null' in v_next) = 0
       or position('p.perlu_isi_tgl_masuk = false' in v_next) = 0 then
      raise exception 'Pola mesin absensi berubah; migrasi tanggal mulai dibatalkan';
    end if;
    execute v_next;
  end if;
end;
$patch$;

-- Gaji harian tetap memakai pembagi lama. Hanya jumlah hari yang berhak
-- dibayar pada bulan pertama yang dimulai dari tanggal masuk.
create or replace function public.hari_kerja_sejak_masuk(p_bulan text, p_masuk date)
returns integer language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when p_masuk is null or p_masuk <= (p_bulan || '-01')::date
      then public.calc_hari_kerja_efektif(p_bulan)
    else coalesce((select count(*)::integer from generate_series(
      greatest(p_masuk, (p_bulan || '-01')::date),
      ((p_bulan || '-01')::date + interval '1 month - 1 day')::date,
      interval '1 day') g(tanggal)
      where extract(dow from g.tanggal) <> 0
        and not exists(select 1 from public.holidays h
          where h.tanggal = g.tanggal::date and h.difasilitasi = true)), 0)
  end;
$$;
revoke all on function public.hari_kerja_sejak_masuk(text,date) from public, anon;
grant execute on function public.hari_kerja_sejak_masuk(text,date) to authenticated;

do $patch$
declare v_def text; v_next text;
begin
  select pg_get_functiondef('public.get_rekap_bulanan_semua(text)'::regprocedure) into v_def;
  if position('public.hari_kerja_sejak_masuk' in v_def) = 0 then
    v_next := replace(v_def,
      'greatest(0, s.gaji_bulanan - (public.calc_gaji_harian(s.gaji_bulanan, v_hari_kerja) * coalesce(w_agg.absen, 0)::integer))',
      'case when p.tgl_masuk is not null and p.tgl_masuk > (p_bulan_key || ''-01'')::date then ' ||
      'greatest(0, public.calc_gaji_harian(s.gaji_bulanan, v_hari_kerja) * ' ||
      'greatest(0, public.hari_kerja_sejak_masuk(p_bulan_key, p.tgl_masuk) - coalesce(w_agg.absen, 0)::integer)) ' ||
      'else greatest(0, s.gaji_bulanan - (public.calc_gaji_harian(s.gaji_bulanan, v_hari_kerja) * coalesce(w_agg.absen, 0)::integer)) end');
    v_next := replace(v_next,
      'where p.status = ''AKTIF'' and p.bagian not in (''Owner'',''Finance'')',
      'where p.status = ''AKTIF'' and p.bagian not in (''Owner'',''Finance'') and p.perlu_isi_tgl_masuk = false');
    if v_next = v_def or position('p.perlu_isi_tgl_masuk = false' in v_next) = 0 then
      raise exception 'Pola gaji pokok berubah; migrasi tanggal mulai dibatalkan';
    end if;
    execute v_next;
  end if;
end;
$patch$;

commit;

notify pgrst, 'reload schema';
