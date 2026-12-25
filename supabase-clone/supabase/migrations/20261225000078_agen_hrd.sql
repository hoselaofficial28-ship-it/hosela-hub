-- ============================================================================
-- Agen HRD (Claude): identitas agen + keputusan lembur lewat connector terpisah
-- (25 Des 2026, keputusan Ko)
--
-- Ko ingin Claude punya "akun" sendiri supaya semua tindakannya tercatat atas
-- nama Agen HRD, bukan atas nama Owner, dan bisa dicabut kapan saja.
--
-- Sengaja BUKAN akun karyawan (auth.users/profiles): agen tidak boleh muncul di
-- absensi, rekap, atau penggajian. Identitasnya disimpan di tabel agent_accounts.
--
-- Isi:
--   1) tabel agent_accounts + baris 'AGEN_HRD' (hak awal: PUTUSKAN_LEMBUR),
--   2) kolom jejak di overtime_requests (reviewed_by_agent, review_note),
--   3) fungsi agen_putuskan_lembur(...) — HANYA service_role (Edge Function
--      hosela-hub-agen). Efeknya sama dengan decide_overtime_request milik Owner,
--      ditambah: alasan wajib, ditolak bila slip bulan itu sudah terbit, jejak agen.
--
-- Agen TIDAK punya hak mengubah nominal gaji atau menerbitkan slip.
-- Mencabut agen:
--   update public.agent_accounts set aktif = false, updated_at = now() where kode = 'AGEN_HRD';
--
-- Aman dijalankan berulang.
-- ============================================================================

begin;

create table if not exists public.agent_accounts (
  id uuid primary key default gen_random_uuid(),
  kode text not null unique,
  nama text not null,
  aktif boolean not null default true,
  hak text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.agent_accounts enable row level security;
revoke all on public.agent_accounts from public, anon, authenticated;

insert into public.agent_accounts(kode, nama, hak)
values ('AGEN_HRD', 'Agen HRD (Claude)', array['PUTUSKAN_LEMBUR'])
on conflict (kode) do nothing;

alter table public.overtime_requests
  add column if not exists reviewed_by_agent uuid references public.agent_accounts(id),
  add column if not exists review_note text;

-- Edge Function hosela-hub-agen membaca daftar lembur dengan peran server.
-- Di project ini tabel overtime_requests belum memberi SELECT ke service_role
-- (diuji 25 Des: "permission denied for table overtime_requests"). Hanya baca;
-- karyawan (authenticated/anon) tetap tidak punya akses langsung.
grant select on public.overtime_requests to service_role;

comment on column public.overtime_requests.reviewed_by_agent is
  'Agen (bukan manusia) yang memutuskan pengajuan ini, mis. Agen HRD (Claude). Null = diputuskan Owner.';

create or replace function public.agen_putuskan_lembur(
  p_agent_kode text, p_id uuid, p_approve boolean, p_alasan text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  a public.agent_accounts%rowtype;
  q public.overtime_requests%rowtype;
  v_waktu time;
  v_minggu text;
  v_nama text;
  v_alasan text := btrim(coalesce(p_alasan, ''));
begin
  select * into a from public.agent_accounts where kode = p_agent_kode;
  if a.id is null then
    raise exception 'Agen "%" tidak terdaftar', coalesce(p_agent_kode, '') using errcode = '42501';
  end if;
  if not a.aktif then
    raise exception 'Akses % sudah dicabut Owner', a.nama using errcode = '42501';
  end if;
  if not ('PUTUSKAN_LEMBUR' = any(a.hak)) then
    raise exception '% tidak punya hak memutuskan lembur', a.nama using errcode = '42501';
  end if;
  if p_approve is null then
    raise exception 'Pilih keputusan: setujui atau tolak' using errcode = '22023';
  end if;
  if char_length(v_alasan) < 5 then
    raise exception 'Alasan wajib diisi (minimal 5 huruf). Diterima: "%"', v_alasan using errcode = '22023';
  end if;

  select * into q from public.overtime_requests where id = p_id for update;
  if q.id is null then
    raise exception 'Pengajuan lembur % tidak ditemukan', p_id using errcode = 'P0002';
  end if;
  if q.status <> 'MENUNGGU' then
    return jsonb_build_object('success', false, 'status', q.status,
      'msg', 'Pengajuan sudah diputuskan sebelumnya: ' || q.status || '.');
  end if;
  if exists (select 1 from public.payroll_runs r
              where r.bulan = to_char(q.tanggal, 'YYYY-MM') and r.status = 'PUBLISHED') then
    raise exception 'Slip gaji bulan % sudah terbit. Keputusan lembur ini harus lewat Owner.',
      to_char(q.tanggal, 'YYYY-MM') using errcode = '42501';
  end if;

  select p.nama into v_nama from public.profiles p where p.id = q.user_id;

  -- Efek di bawah disalin dari decide_overtime_request (migrasi 069) supaya hasil
  -- gaji sama persis, siapa pun yang memutuskan.
  if p_approve then
    select max(e.jam) into v_waktu
      from public.attendance_events e
     where e.user_id = q.user_id and e.tanggal = q.tanggal
       and e.tipe = 'PULANG' and e.status = 'DITERIMA';
    v_minggu := to_char(q.tanggal, 'IYYY-"W"IW');

    perform set_config('app.lembur_disetujui', '1', true);
    insert into public.attendance_details(user_id, minggu, tanggal, waktu, tipe, keterangan, nilai, is_generated)
    values (q.user_id, v_minggu, q.tanggal, coalesce(v_waktu, '18:00'::time), 'LEMBUR_PULANG',
            coalesce(q.keterangan, 'Lembur pulang disetujui ' || a.nama), q.reward, false);
    perform set_config('app.lembur_disetujui', '0', true);

    update public.attendance_weekly w
       set total_denda = w.total_denda, updated_at = now()
     where w.user_id = q.user_id and w.minggu = v_minggu;

    insert into public.notifications(user_id, judul, isi, tipe, menu)
    values (q.user_id, 'Lembur pulang disetujui',
            'Lembur ' || q.menit_lembur || ' menit pada ' || q.tanggal || ' disetujui ' || a.nama || ' (Rp ' ||
            to_char(q.reward, 'FM999G999G999') || ').', 'INFO', 's-slip-gaji');
  else
    insert into public.notifications(user_id, judul, isi, tipe, menu)
    values (q.user_id, 'Lembur pulang tidak disetujui',
            'Pengajuan lembur pada ' || q.tanggal || ' tidak disetujui ' || a.nama || '. Alasan: ' || v_alasan,
            'INFO', 's-slip-gaji');
  end if;

  update public.overtime_requests
     set status = case when p_approve then 'DISETUJUI' else 'DITOLAK' end,
         reviewed_at = now(), reviewed_by = null, reviewed_by_agent = a.id, review_note = v_alasan
   where id = q.id;

  insert into public.audit_logs(actor, action, target, after_data, catatan)
  values (null, 'AGEN_PUTUSKAN_LEMBUR', q.id::text,
          jsonb_build_object('agen', a.nama, 'agen_id', a.id, 'user_id', q.user_id, 'tanggal', q.tanggal,
                             'menit', q.menit_lembur, 'reward', q.reward, 'setuju', p_approve, 'alasan', v_alasan),
          a.nama || ' memutuskan lembur ' || coalesce(v_nama, '') || ' tanggal ' || q.tanggal);

  return jsonb_build_object(
    'success', true,
    'status', case when p_approve then 'DISETUJUI' else 'DITOLAK' end,
    'reward', case when p_approve then q.reward else 0 end,
    'menit', q.menit_lembur, 'nama', v_nama, 'tanggal', q.tanggal, 'agen', a.nama
  );
end;
$$;

revoke all on function public.agen_putuskan_lembur(text, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.agen_putuskan_lembur(text, uuid, boolean, text) to service_role;

commit;

notify pgrst, 'reload schema';
