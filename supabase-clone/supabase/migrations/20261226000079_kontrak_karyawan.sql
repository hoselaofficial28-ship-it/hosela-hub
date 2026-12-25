-- ============================================================================
-- Hosela Hub — Kontrak & masa training karyawan (permintaan Owner 25 Des 2026)
-- ============================================================================
-- A. Per karyawan: status (TRAINING / KONTRAK), tanggal mulai, tanggal selesai,
--    tautan file Drive. Perpanjangan = baris baru; baris lama TIDAK dihapus
--    (riwayat). File tidak diunggah ke Hosela Hub, hanya tautannya.
--    Hanya Owner & Finance (Desi) yang bisa melihat dan mengubah. Kepala Gudang
--    dan karyawan lain tidak bisa (isi kontrak memuat gaji).
-- B. Akun baru otomatis TRAINING: mulai = hari pertama (tgl_masuk bila ada,
--    kalau tidak tanggal akun dibuat, WIB), selesai = +3 bulan. Owner bisa ubah.
-- C. Agen HRD (Claude) bisa mengisi/mengubah lewat agen_simpan_kontrak: hanya
--    service_role, wajib alasan, tercatat atas nama agen. Tidak menyentuh gaji.
-- Aman dijalankan ulang. Semua perubahan tercatat di audit_logs.
-- ============================================================================

create table if not exists public.employee_contracts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  status text not null check (status in ('TRAINING', 'KONTRAK')),
  tanggal_mulai date not null,
  tanggal_selesai date not null,
  link_dokumen text,
  catatan text,
  sumber text not null default 'MANUAL' check (sumber in ('MANUAL', 'OTOMATIS', 'AGEN')),
  dibuat_oleh uuid references public.profiles(id),
  dibuat_oleh_agen uuid references public.agent_accounts(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (tanggal_selesai >= tanggal_mulai),
  check (link_dokumen is null or link_dokumen ~* '^https://')
);

create index if not exists employee_contracts_user_idx
  on public.employee_contracts(user_id, tanggal_mulai desc);

comment on table public.employee_contracts is
  'Kontrak/masa training per karyawan. Satu baris = satu periode; perpanjangan menambah baris. Hanya Owner/Finance.';

-- RLS: hanya Owner/Finance yang boleh membaca langsung. Tulis hanya lewat fungsi.
alter table public.employee_contracts enable row level security;
drop policy if exists "kontrak_baca_owner_finance" on public.employee_contracts;
create policy "kontrak_baca_owner_finance" on public.employee_contracts
  for select to authenticated using (public.is_payroll_admin());
revoke all on public.employee_contracts from public, anon;
revoke insert, update, delete, truncate on public.employee_contracts from authenticated;
grant select on public.employee_contracts to authenticated;
-- Connector Agen HRD membaca daftar kontrak dengan peran server (baca saja).
grant select on public.employee_contracts to service_role;

-- ----------------------------------------------------------------------------
-- Bantuan: validasi satu periode kontrak (dipakai Owner/Finance dan Agen).
-- ----------------------------------------------------------------------------
create or replace function public.kontrak_validasi(
  p_user_id uuid, p_status text, p_mulai date, p_selesai date, p_link text
) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  if p_user_id is null or not exists (select 1 from public.profiles where id = p_user_id) then
    return 'Karyawan tidak ditemukan';
  end if;
  if upper(coalesce(p_status, '')) not in ('TRAINING', 'KONTRAK') then
    return 'Status harus TRAINING atau KONTRAK';
  end if;
  if p_mulai is null or p_selesai is null then
    return 'Tanggal mulai dan tanggal selesai wajib diisi';
  end if;
  if p_selesai < p_mulai then
    return 'Tanggal selesai tidak boleh sebelum tanggal mulai';
  end if;
  if nullif(trim(coalesce(p_link, '')), '') is not null and trim(p_link) !~* '^https://' then
    return 'Tautan dokumen harus diawali https:// (tautan Google Drive)';
  end if;
  return null;
end;
$$;
revoke all on function public.kontrak_validasi(uuid, text, date, date, text) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Owner/Finance: daftar kontrak (kontrak berjalan + riwayat), urut paling dekat habis.
-- ----------------------------------------------------------------------------
create or replace function public.get_kontrak_karyawan()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public.is_payroll_admin() then
    raise exception 'Akses ditolak: data kontrak hanya untuk Owner dan Finance' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(t.x order by t.sisa nulls last, t.nama)
    from (
      select jsonb_build_object(
        'userId', p.id, 'nama', p.nama, 'bagian', p.bagian, 'jabatan', p.jabatan,
        'kontrak', k.data,
        'sisaHari', k.selesai - v_today,
        'riwayat', coalesce(h.data, '[]'::jsonb)
      ) as x,
      k.selesai - v_today as sisa,
      p.nama
      from public.profiles p
      left join lateral (
        select c.tanggal_selesai as selesai,
               jsonb_build_object('id', c.id, 'status', c.status, 'tanggalMulai', c.tanggal_mulai,
                 'tanggalSelesai', c.tanggal_selesai, 'link', c.link_dokumen, 'catatan', c.catatan,
                 'sumber', c.sumber, 'diubah', c.updated_at) as data
        from public.employee_contracts c
        where c.user_id = p.id
        order by c.tanggal_mulai desc, c.created_at desc
        limit 1
      ) k on true
      left join lateral (
        select jsonb_agg(jsonb_build_object('id', c.id, 'status', c.status, 'tanggalMulai', c.tanggal_mulai,
                 'tanggalSelesai', c.tanggal_selesai, 'link', c.link_dokumen, 'catatan', c.catatan, 'sumber', c.sumber)
                 order by c.tanggal_mulai desc, c.created_at desc) as data
        from public.employee_contracts c
        where c.user_id = p.id
      ) h on true
      where p.status = 'AKTIF'
        and p.bagian not in ('Owner', 'Finance')
        and p.id <> '7d1e3f88-1b10-4486-9361-e38211376330'  -- Jaya = akun tes pemilik (sama dengan AKUN_TES di aplikasi)
    ) t
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.get_kontrak_karyawan() from public, anon;
grant execute on function public.get_kontrak_karyawan() to authenticated;

-- ----------------------------------------------------------------------------
-- Owner/Finance: simpan satu periode. p_id kosong = periode baru (perpanjangan),
-- p_id terisi = perbaiki periode itu. Tidak ada hapus.
-- ----------------------------------------------------------------------------
create or replace function public.simpan_kontrak(
  p_id uuid, p_user_id uuid, p_status text, p_mulai date, p_selesai date, p_link text, p_catatan text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_err text; v_before jsonb; v_row public.employee_contracts;
begin
  if not public.is_payroll_admin() then
    raise exception 'Akses ditolak: hanya Owner dan Finance yang boleh mengubah kontrak' using errcode = '42501';
  end if;
  v_err := public.kontrak_validasi(p_user_id, p_status, p_mulai, p_selesai, p_link);
  if v_err is not null then return jsonb_build_object('success', false, 'msg', v_err); end if;

  if p_id is null then
    insert into public.employee_contracts(user_id, status, tanggal_mulai, tanggal_selesai, link_dokumen, catatan, sumber, dibuat_oleh)
    values (p_user_id, upper(p_status), p_mulai, p_selesai, nullif(trim(coalesce(p_link, '')), ''), nullif(trim(coalesce(p_catatan, '')), ''), 'MANUAL', auth.uid())
    returning * into v_row;
  else
    select to_jsonb(c) into v_before from public.employee_contracts c where c.id = p_id and c.user_id = p_user_id;
    if v_before is null then return jsonb_build_object('success', false, 'msg', 'Periode kontrak tidak ditemukan'); end if;
    update public.employee_contracts
       set status = upper(p_status), tanggal_mulai = p_mulai, tanggal_selesai = p_selesai,
           link_dokumen = nullif(trim(coalesce(p_link, '')), ''), catatan = nullif(trim(coalesce(p_catatan, '')), ''),
           updated_at = now()
     where id = p_id
     returning * into v_row;
  end if;

  insert into public.audit_logs(actor, action, target, before_data, after_data, catatan)
  values (auth.uid(), 'SIMPAN_KONTRAK', v_row.id::text, v_before, to_jsonb(v_row),
          (select nama from public.profiles where id = p_user_id) || ' — ' || v_row.status);
  return jsonb_build_object('success', true, 'msg', 'Data kontrak tersimpan', 'id', v_row.id);
end;
$$;
revoke all on function public.simpan_kontrak(uuid, uuid, text, date, date, text, text) from public, anon;
grant execute on function public.simpan_kontrak(uuid, uuid, text, date, date, text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- Owner/Finance: loloskan karyawan Training lebih cepat jadi Kontrak (permintaan Ko 26 Des 2026).
-- Satu langkah atomik: periode Training ditutup sehari sebelum kontrak mulai (riwayat tetap),
-- periode Kontrak baru dibuat, dan tercatat di audit_logs.
-- ----------------------------------------------------------------------------
create or replace function public.loloskan_training(
  p_user_id uuid, p_mulai date, p_selesai date, p_link text, p_catatan text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_err text; v_training public.employee_contracts; v_before jsonb; v_baru public.employee_contracts;
begin
  if not public.is_payroll_admin() then
    raise exception 'Akses ditolak: hanya Owner dan Finance yang boleh meloloskan training' using errcode = '42501';
  end if;
  v_err := public.kontrak_validasi(p_user_id, 'KONTRAK', p_mulai, p_selesai, p_link);
  if v_err is not null then return jsonb_build_object('success', false, 'msg', v_err); end if;

  select * into v_training from public.employee_contracts c
   where c.user_id = p_user_id
   order by c.tanggal_mulai desc, c.created_at desc
   limit 1
   for update;
  if v_training.id is null or v_training.status <> 'TRAINING' then
    return jsonb_build_object('success', false, 'msg', 'Karyawan ini tidak sedang Training (periode terakhirnya bukan Training)');
  end if;
  if p_mulai <= v_training.tanggal_mulai then
    return jsonb_build_object('success', false, 'msg',
      'Tanggal mulai kontrak harus sesudah tanggal mulai training (' || to_char(v_training.tanggal_mulai, 'DD-MM-YYYY')
      || '). Untuk mengganti status periode ini, pakai tombol Ubah.');
  end if;

  v_before := to_jsonb(v_training);
  update public.employee_contracts
     set tanggal_selesai = least(tanggal_selesai, p_mulai - 1), updated_at = now()
   where id = v_training.id
   returning * into v_training;

  insert into public.employee_contracts(user_id, status, tanggal_mulai, tanggal_selesai, link_dokumen, catatan, sumber, dibuat_oleh)
  values (p_user_id, 'KONTRAK', p_mulai, p_selesai, nullif(trim(coalesce(p_link, '')), ''),
          coalesce(nullif(trim(coalesce(p_catatan, '')), ''), 'Lolos training lebih cepat'), 'MANUAL', auth.uid())
  returning * into v_baru;

  insert into public.audit_logs(actor, action, target, before_data, after_data, catatan)
  values (auth.uid(), 'LOLOSKAN_TRAINING', v_baru.id::text, v_before,
          jsonb_build_object('training', to_jsonb(v_training), 'kontrak', to_jsonb(v_baru)),
          (select nama from public.profiles where id = p_user_id) || ' — lolos training, kontrak mulai ' || to_char(p_mulai, 'DD-MM-YYYY'));
  return jsonb_build_object('success', true, 'msg', 'Karyawan diloloskan jadi Kontrak', 'id', v_baru.id,
                            'trainingSelesai', v_training.tanggal_selesai);
end;
$$;
revoke all on function public.loloskan_training(uuid, date, date, text, text) from public, anon;
grant execute on function public.loloskan_training(uuid, date, date, text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- B. Akun baru otomatis TRAINING 3 bulan.
-- ----------------------------------------------------------------------------
create or replace function public.kontrak_training_akun_baru()
returns trigger
language plpgsql security definer set search_path = public as $$
declare v_mulai date;
begin
  if coalesce(new.bagian, '') in ('Owner', 'Finance') then return new; end if;
  -- to_jsonb supaya tetap jalan walau kolom tgl_masuk belum ada di database
  -- (per 26 Des 2026 kolom itu belum ada di database live).
  v_mulai := coalesce(nullif(to_jsonb(new)->>'tgl_masuk', '')::date,
                      (coalesce(new.created_at, now()) at time zone 'Asia/Jakarta')::date);
  -- Gagal di sini TIDAK boleh menggagalkan pendaftaran akun: cukup peringatan di log.
  begin
    insert into public.employee_contracts(user_id, status, tanggal_mulai, tanggal_selesai, catatan, sumber)
    values (new.id, 'TRAINING', v_mulai, (v_mulai + interval '3 months')::date,
            'Masa training otomatis 3 bulan untuk akun baru', 'OTOMATIS');
  exception when others then
    raise warning 'kontrak_training_akun_baru gagal untuk %: %', new.id, sqlerrm;
  end;
  return new;
end;
$$;
revoke all on function public.kontrak_training_akun_baru() from public, anon, authenticated;

drop trigger if exists kontrak_training_akun_baru_trg on public.profiles;
create trigger kontrak_training_akun_baru_trg
  after insert on public.profiles
  for each row execute function public.kontrak_training_akun_baru();

-- ----------------------------------------------------------------------------
-- C. Agen HRD (Claude): simpan kontrak atas nama agen (hanya service_role).
-- ----------------------------------------------------------------------------
update public.agent_accounts
   set hak = (select array_agg(distinct h) from unnest(hak || array['UBAH_KONTRAK']) h), updated_at = now()
 where kode = 'AGEN_HRD' and not ('UBAH_KONTRAK' = any(hak));

create or replace function public.agen_simpan_kontrak(
  p_agent_kode text, p_id uuid, p_user_id uuid, p_status text, p_mulai date, p_selesai date,
  p_link text, p_catatan text, p_alasan text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_agen public.agent_accounts; v_err text; v_before jsonb; v_row public.employee_contracts; v_nama text;
begin
  select * into v_agen from public.agent_accounts where kode = p_agent_kode;
  if not found then raise exception 'Agen "%" tidak terdaftar', p_agent_kode using errcode = '42501'; end if;
  if not v_agen.aktif then raise exception 'Akses % sudah dicabut Owner', v_agen.nama using errcode = '42501'; end if;
  if not ('UBAH_KONTRAK' = any(v_agen.hak)) then raise exception '% tidak punya hak mengubah kontrak', v_agen.nama using errcode = '42501'; end if;
  if length(trim(coalesce(p_alasan, ''))) < 5 then raise exception 'Alasan wajib diisi (minimal 5 huruf).' using errcode = '22023'; end if;
  v_err := public.kontrak_validasi(p_user_id, p_status, p_mulai, p_selesai, p_link);
  if v_err is not null then return jsonb_build_object('success', false, 'msg', v_err); end if;
  select nama into v_nama from public.profiles where id = p_user_id;

  if p_id is null then
    insert into public.employee_contracts(user_id, status, tanggal_mulai, tanggal_selesai, link_dokumen, catatan, sumber, dibuat_oleh_agen)
    values (p_user_id, upper(p_status), p_mulai, p_selesai, nullif(trim(coalesce(p_link, '')), ''), nullif(trim(coalesce(p_catatan, '')), ''), 'AGEN', v_agen.id)
    returning * into v_row;
  else
    select to_jsonb(c) into v_before from public.employee_contracts c where c.id = p_id and c.user_id = p_user_id;
    if v_before is null then return jsonb_build_object('success', false, 'msg', 'Periode kontrak tidak ditemukan'); end if;
    update public.employee_contracts
       set status = upper(p_status), tanggal_mulai = p_mulai, tanggal_selesai = p_selesai,
           link_dokumen = nullif(trim(coalesce(p_link, '')), ''), catatan = nullif(trim(coalesce(p_catatan, '')), ''),
           updated_at = now()
     where id = p_id
     returning * into v_row;
  end if;

  insert into public.audit_logs(actor, action, target, before_data, after_data, catatan)
  values (null, 'AGEN_SIMPAN_KONTRAK', v_row.id::text, v_before,
          to_jsonb(v_row) || jsonb_build_object('agen', v_agen.nama, 'alasan', trim(p_alasan)),
          v_agen.nama || ': ' || v_nama || ' — ' || v_row.status || ' — ' || trim(p_alasan));
  return jsonb_build_object('success', true, 'id', v_row.id, 'nama', v_nama, 'agen', v_agen.nama,
    'baru', p_id is null, 'sebelum', v_before, 'sesudah', to_jsonb(v_row));
end;
$$;
revoke all on function public.agen_simpan_kontrak(text, uuid, uuid, text, date, date, text, text, text) from public, anon, authenticated;
grant execute on function public.agen_simpan_kontrak(text, uuid, uuid, text, date, date, text, text, text) to service_role;

notify pgrst, 'reload schema';
