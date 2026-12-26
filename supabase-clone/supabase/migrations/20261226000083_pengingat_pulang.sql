-- ============================================================================
-- Pengingat tap pulang lewat notifikasi HP — 26 Des 2026, permintaan Ko nomor 2
-- (daftar 25 Des nomor 3).
--
-- Tiap menit (pg_cron) untuk karyawan yang SUDAH tap masuk hari ini tetapi
-- BELUM tap pulang dan belum mengajukan konfirmasi pulang:
--   1) tepat di jam pulang      : "Jangan lupa tap pulang"
--   2) 15 menit sesudahnya      : "Belum ada tap pulang" + tombol
--                                 "Saya sudah pulang" / "Masih kerja / lembur"
-- Jam acuan = jadwal pulang shift, atau jam selesai lembur yang diajukan/
-- disetujui (lembur menunda pengingat sampai perkiraan selesai).
-- Owner/Finance tidak diingatkan (tidak memakai absensi).
-- Pesan masuk ke push_outbox lalu dikirim Edge Function kirim-push.
-- Butuh migrasi 081 (web push) dan 082 (koreksi & lembur). Aman diulang.
-- ============================================================================

begin;

create table if not exists public.pengingat_pulang_log (
  user_id uuid not null references public.profiles(id) on delete cascade,
  tanggal date not null,
  tahap text not null check (tahap in ('JAM_PULANG','KEDUA')),
  jam_acuan time not null,
  outbox_id uuid,
  created_at timestamptz not null default now(),
  primary key (user_id, tanggal, tahap, jam_acuan)
);
alter table public.pengingat_pulang_log enable row level security;
revoke all on public.pengingat_pulang_log from public, anon, authenticated;
grant select, insert, delete on public.pengingat_pulang_log to service_role;

create or replace function public._jadwalkan_pengingat_pulang(p_now timestamptz default now())
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_wib timestamp := p_now at time zone 'Asia/Jakarta';
  v_tanggal date := (p_now at time zone 'Asia/Jakarta')::date;
  v_menit integer := extract(hour from (p_now at time zone 'Asia/Jakarta'))::integer * 60
                   + extract(minute from (p_now at time zone 'Asia/Jakarta'))::integer;
  v_kedua integer := greatest(1, (public.aturan_absensi()->>'menitPengingatKedua')::integer);
  r record;
  v_acuan time;
  v_menit_acuan integer;
  v_baru integer;
  v_tag text := 'pulang-' || to_char((p_now at time zone 'Asia/Jakarta')::date, 'YYYYMMDD');
  v_tgl text := to_char((p_now at time zone 'Asia/Jakarta')::date, 'YYYY-MM-DD');
  v_oid uuid;
  v_n integer := 0;
begin
  for r in
    select p.id, j.jam_pulang
      from public.profiles p
      cross join lateral public.get_jadwal_karyawan(p.id, v_tanggal) j
     where p.status = 'AKTIF' and p.bagian not in ('Owner','Finance')
       and exists (select 1 from public.attendance_events e
                    where e.user_id = p.id and e.tanggal = v_tanggal and e.tipe = 'MASUK' and e.status = 'DITERIMA')
       and not exists (select 1 from public.attendance_events e
                        where e.user_id = p.id and e.tanggal = v_tanggal and e.tipe = 'PULANG' and e.status = 'DITERIMA')
       and not exists (select 1 from public.attendance_corrections c
                        where c.user_id = p.id and c.tanggal = v_tanggal and c.status in ('MENUNGGU','DISETUJUI'))
  loop
    select greatest(coalesce(r.jam_pulang, '18:00'::time),
                    coalesce(max(coalesce(l.jam_selesai_disetujui, l.jam_selesai_rencana)), '00:00'::time))
      into v_acuan
      from public.lembur_pengajuan l
     where l.user_id = r.id and l.tanggal = v_tanggal and l.status in ('MENUNGGU','MENUNGGU_KARYAWAN','DISETUJUI');
    v_menit_acuan := public._menit_dari_jam(v_acuan);
    if v_menit < v_menit_acuan then
      continue;
    end if;

    if v_menit >= v_menit_acuan + v_kedua then
      insert into public.pengingat_pulang_log(user_id, tanggal, tahap, jam_acuan)
      values (r.id, v_tanggal, 'KEDUA', v_acuan) on conflict do nothing;
      get diagnostics v_baru = row_count;
      if v_baru > 0 then
        -- Tahap pertama tidak dikirim menyusul sesudah tahap kedua.
        insert into public.pengingat_pulang_log(user_id, tanggal, tahap, jam_acuan)
        values (r.id, v_tanggal, 'JAM_PULANG', v_acuan) on conflict do nothing;
        -- Pengingat yang sudah basi (> 60 menit, mis. sistem sempat mati) tidak dikirim.
        if v_menit <= v_menit_acuan + v_kedua + 60 then
          v_oid := public._antre_push(r.id, 'PENGINGAT_PULANG_15',
            'Belum ada tap pulang',
            'Sudah ' || v_kedua || ' menit lewat jam pulang ' || to_char(v_acuan, 'HH24:MI') || '. Kamu sudah pulang atau masih kerja?',
            '/?goto=pengingat-pulang&tgl=' || v_tgl, v_tag,
            jsonb_build_array(
              jsonb_build_object('id', 'pulang', 'judul', 'Saya sudah pulang', 'url', '/?goto=konfirmasi-pulang&tgl=' || v_tgl),
              jsonb_build_object('id', 'lembur', 'judul', 'Masih kerja / lembur', 'url', '/?goto=ajukan-lembur&tgl=' || v_tgl)),
            3600);
          update public.pengingat_pulang_log set outbox_id = v_oid
           where user_id = r.id and tanggal = v_tanggal and tahap = 'KEDUA' and jam_acuan = v_acuan;
          v_n := v_n + 1;
        end if;
      end if;
    else
      insert into public.pengingat_pulang_log(user_id, tanggal, tahap, jam_acuan)
      values (r.id, v_tanggal, 'JAM_PULANG', v_acuan) on conflict do nothing;
      get diagnostics v_baru = row_count;
      if v_baru > 0 then
        v_oid := public._antre_push(r.id, 'PENGINGAT_PULANG',
          'Jangan lupa tap pulang',
          'Jam pulang kamu ' || to_char(v_acuan, 'HH24:MI') || '. Tap pulang di Absensi Kamera sebelum meninggalkan kantor.',
          '/?goto=camera', v_tag, '[]'::jsonb, 3600);
        update public.pengingat_pulang_log set outbox_id = v_oid
         where user_id = r.id and tanggal = v_tanggal and tahap = 'JAM_PULANG' and jam_acuan = v_acuan;
        v_n := v_n + 1;
      end if;
    end if;
  end loop;
  return v_n;
end;
$$;

-- Dipanggil cron tiap menit: buat pengingat, lalu minta kirim-push mengirim
-- antrean (hanya bila ada yang menunggu). Data lama (> 30 hari) dibersihkan.
create or replace function public._cron_pengingat_pulang()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_baru integer;
  v_rahasia text;
  v_minta bigint;
begin
  v_baru := public._jadwalkan_pengingat_pulang(now());

  if extract(minute from now()) = 7 and extract(hour from now() at time zone 'Asia/Jakarta') = 3 then
    delete from public.push_outbox where created_at < now() - interval '30 days';
    delete from public.pengingat_pulang_log where created_at < now() - interval '30 days';
  end if;

  if exists (select 1 from public.push_outbox where status = 'MENUNGGU') then
    select decrypted_secret into v_rahasia from vault.decrypted_secrets where name = 'push_cron_secret' limit 1;
    if v_rahasia is null then
      raise warning 'push_cron_secret belum ada di Vault: antrean notifikasi tidak dikirim';
      return jsonb_build_object('pengingatBaru', v_baru, 'dikirim', false, 'sebab', 'push_cron_secret belum ada di Vault');
    end if;
    select net.http_post(
      url := 'https://lhiepqldpiaqcctmqjss.supabase.co/functions/v1/kirim-push',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_rahasia),
      body := '{}'::jsonb,
      timeout_milliseconds := 25000
    ) into v_minta;
    return jsonb_build_object('pengingatBaru', v_baru, 'dikirim', true, 'requestId', v_minta);
  end if;
  return jsonb_build_object('pengingatBaru', v_baru, 'dikirim', false);
end;
$$;

revoke all on function public._jadwalkan_pengingat_pulang(timestamptz) from public, anon, authenticated;
revoke all on function public._cron_pengingat_pulang() from public, anon, authenticated;
grant execute on function public._jadwalkan_pengingat_pulang(timestamptz) to service_role;
grant execute on function public._cron_pengingat_pulang() to service_role;

-- Jadwal cron tiap menit (diganti kalau sudah ada).
do $cron$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'push-pengingat-pulang';
  perform cron.schedule('push-pengingat-pulang', '* * * * *', 'select public._cron_pengingat_pulang();');
end;
$cron$;

commit;
