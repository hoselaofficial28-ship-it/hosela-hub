-- ============================================================================
-- 080 — Teguran & SP manual (permintaan Ko 26 Des 2026).
-- Yang boleh memberi teguran: Owner, Finance (Desi), dan Agen HRD (Claude). Agus dan karyawan
-- lain tidak bisa memberi maupun mengusulkan.
-- Jenjang mengikuti Peraturan Kantor Pasal 54: teguran lisan → SP1 → SP2 → SP3.
-- Teguran/SP aktif 6 bulan sejak tanggalnya, lalu otomatis selesai; riwayat tidak bisa dihapus.
-- Salah input bisa DIBATALKAN (riwayat tetap ada, tercatat siapa & alasannya).
--
-- TERPISAH dari warning_history (SP otomatis bulanan dari keterlambatan yang memicu denda
-- payroll). Teguran manual TIDAK memicu denda dan tidak mengubah hitungan gaji.
-- ============================================================================

create table if not exists public.employee_warnings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  tingkat text not null check (tingkat in ('LISAN', 'SP1', 'SP2', 'SP3')),
  tanggal date not null,
  berlaku_sampai date not null,
  alasan text not null check (length(trim(alasan)) >= 5),
  rule_id uuid references public.rules(id) on delete set null,
  pasal_teks text,              -- salinan pasal saat teguran diberikan (peraturan bisa berubah)
  link_dokumen text check (link_dokumen is null or link_dokumen ~* '^https://'),
  diberi_oleh uuid references public.profiles(id),
  diberi_oleh_agen uuid references public.agent_accounts(id),
  sumber text not null default 'MANUAL' check (sumber in ('MANUAL', 'AGEN')),
  dibatalkan_at timestamptz,
  dibatalkan_oleh uuid references public.profiles(id),
  alasan_batal text,
  telegram_terkirim_at timestamptz,
  created_at timestamptz not null default now(),
  check (berlaku_sampai >= tanggal)
);
create index if not exists employee_warnings_user_tanggal_idx on public.employee_warnings(user_id, tanggal desc);

alter table public.employee_warnings enable row level security;
drop policy if exists "teguran_baca_owner_finance" on public.employee_warnings;
create policy "teguran_baca_owner_finance" on public.employee_warnings
  for select to authenticated using (public.is_payroll_admin());
revoke all on public.employee_warnings from public, anon;
revoke insert, update, delete, truncate on public.employee_warnings from authenticated;
grant select on public.employee_warnings to authenticated;
-- Kunci server: baca (connector agen) dan tandai Telegram terkirim (fungsi notify-teguran).
grant select on public.employee_warnings to service_role;
grant update (telegram_terkirim_at) on public.employee_warnings to service_role;

-- ----------------------------------------------------------------------------
-- Aturan dasar
-- ----------------------------------------------------------------------------
create or replace function public.teguran_urutan(p_tingkat text)
returns integer language sql immutable as $$
  select case upper(coalesce(p_tingkat, '')) when 'LISAN' then 0 when 'SP1' then 1 when 'SP2' then 2 when 'SP3' then 3 else -1 end;
$$;

-- Tingkat berikutnya = satu di atas teguran aktif tertinggi (aktif = belum dibatalkan dan belum
-- lewat masa berlaku). Tanpa teguran aktif: LISAN. SP3 aktif: tetap SP3 (keputusan berikutnya di Owner).
create or replace function public.teguran_tingkat_berikut(p_user_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select (array['LISAN', 'SP1', 'SP2', 'SP3', 'SP3'])[coalesce(max(public.teguran_urutan(w.tingkat)), -1) + 2]
    from public.employee_warnings w
   where w.user_id = p_user_id and w.dibatalkan_at is null
     and w.berlaku_sampai >= (now() at time zone 'Asia/Jakarta')::date;
$$;
revoke all on function public.teguran_tingkat_berikut(uuid) from public, anon;
grant execute on function public.teguran_tingkat_berikut(uuid) to authenticated, service_role;

-- Validasi bersama (dipakai Owner/Finance dan Agen HRD). Kembalikan pesan galat atau null.
create or replace function public.teguran_validasi(
  p_user_id uuid, p_tingkat text, p_tanggal date, p_alasan text, p_rule_id uuid, p_link text
) returns text
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if p_user_id is null or not exists (
    select 1 from public.profiles where id = p_user_id and status = 'AKTIF' and bagian not in ('Owner', 'Finance')
  ) then
    return 'Karyawan tidak ditemukan atau tidak aktif';
  end if;
  if public.teguran_urutan(p_tingkat) < 0 then return 'Tingkat harus LISAN, SP1, SP2, atau SP3'; end if;
  if p_tanggal is null then return 'Tanggal teguran wajib diisi'; end if;
  if p_tanggal > v_today then return 'Tanggal teguran tidak boleh di masa depan'; end if;
  if length(trim(coalesce(p_alasan, ''))) < 5 then return 'Alasan wajib diisi (minimal 5 huruf)'; end if;
  if p_rule_id is not null and not exists (select 1 from public.rules where id = p_rule_id) then
    return 'Pasal peraturan tidak ditemukan';
  end if;
  if nullif(trim(coalesce(p_link, '')), '') is not null and trim(p_link) !~* '^https://' then
    return 'Tautan surat harus diawali https:// (tautan Google Drive)';
  end if;
  return null;
end;
$$;
revoke all on function public.teguran_validasi(uuid, text, date, text, uuid, text) from public, anon, authenticated;

create or replace function public.teguran_pasal_teks(p_rule_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select left('Pasal ' || coalesce(r.no_urut::text, '?') || coalesce(' (' || r.kategori || ')', '') || ': '
              || regexp_replace(r.isi, '\s+', ' ', 'g'), 600)
    from public.rules r where r.id = p_rule_id;
$$;
revoke all on function public.teguran_pasal_teks(uuid) from public, anon, authenticated;

-- Simpan (dipakai kedua jalur). Masa berlaku 6 bulan: s/d sehari sebelum tanggal yang sama 6 bulan kemudian.
create or replace function public._teguran_simpan(
  p_user_id uuid, p_tingkat text, p_tanggal date, p_alasan text, p_rule_id uuid, p_link text,
  p_oleh uuid, p_agen uuid
) returns public.employee_warnings
language plpgsql security definer set search_path = public as $$
declare v_row public.employee_warnings;
begin
  insert into public.employee_warnings(user_id, tingkat, tanggal, berlaku_sampai, alasan, rule_id, pasal_teks,
                                       link_dokumen, diberi_oleh, diberi_oleh_agen, sumber)
  values (p_user_id, upper(p_tingkat), p_tanggal, (p_tanggal + interval '6 months' - interval '1 day')::date,
          trim(p_alasan), p_rule_id, public.teguran_pasal_teks(p_rule_id),
          nullif(trim(coalesce(p_link, '')), ''), p_oleh, p_agen, case when p_agen is null then 'MANUAL' else 'AGEN' end)
  returning * into v_row;
  return v_row;
end;
$$;
revoke all on function public._teguran_simpan(uuid, text, date, text, uuid, text, uuid, uuid) from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Owner/Finance
-- ----------------------------------------------------------------------------
create or replace function public.get_teguran()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if not public.is_payroll_admin() then
    raise exception 'Akses ditolak: data teguran hanya untuk Owner dan Finance' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'hariIni', v_today,
    'karyawan', coalesce((
      select jsonb_agg(t.x order by t.urut desc, t.nama)
      from (
        select jsonb_build_object(
          'userId', p.id, 'nama', p.nama, 'bagian', p.bagian, 'jabatan', p.jabatan,
          'saranBerikut', public.teguran_tingkat_berikut(p.id),
          'riwayat', coalesce((
            select jsonb_agg(jsonb_build_object(
              'id', w.id, 'tingkat', w.tingkat, 'tanggal', w.tanggal, 'berlakuSampai', w.berlaku_sampai,
              'aktif', w.dibatalkan_at is null and w.berlaku_sampai >= v_today,
              'alasan', w.alasan, 'pasal', w.pasal_teks, 'link', w.link_dokumen, 'sumber', w.sumber,
              'oleh', coalesce(pb.nama, ag.nama), 'dibatalkan', w.dibatalkan_at is not null,
              'alasanBatal', w.alasan_batal, 'dibatalkanOleh', pbatal.nama)
              order by w.tanggal desc, w.created_at desc)
            from public.employee_warnings w
            left join public.profiles pb on pb.id = w.diberi_oleh
            left join public.agent_accounts ag on ag.id = w.diberi_oleh_agen
            left join public.profiles pbatal on pbatal.id = w.dibatalkan_oleh
            where w.user_id = p.id), '[]'::jsonb),
          -- SP otomatis dari keterlambatan (payroll), hanya sebagai keterangan: 6 bulan terakhir.
          'spOtomatis', coalesce((
            select jsonb_agg(jsonb_build_object('bulan', h.bulan, 'tingkat', h.tipe_sp, 'alasan', h.alasan) order by h.bulan desc)
            from public.warning_history h
            where h.user_id = p.id and h.bulan >= to_char(v_today - interval '6 months', 'YYYY-MM')), '[]'::jsonb)
        ) as x,
        coalesce((select max(public.teguran_urutan(w.tingkat)) from public.employee_warnings w
                   where w.user_id = p.id and w.dibatalkan_at is null and w.berlaku_sampai >= v_today), -1) as urut,
        p.nama
        from public.profiles p
        where p.status = 'AKTIF'
          and p.bagian not in ('Owner', 'Finance')
          and p.id <> '7d1e3f88-1b10-4486-9361-e38211376330'  -- Jaya = akun tes pemilik
      ) t
    ), '[]'::jsonb),
    'pasal', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'no', r.no_urut, 'kategori', r.kategori,
                                          'ringkas', left(regexp_replace(r.isi, '\s+', ' ', 'g'), 140))
                       order by r.no_urut nulls last)
      from public.rules r where coalesce(r.kategori, '') <> 'DOKUMEN PERATURAN'), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.get_teguran() from public, anon;
grant execute on function public.get_teguran() to authenticated;

create or replace function public.beri_teguran(
  p_user_id uuid, p_tingkat text, p_tanggal date, p_alasan text, p_rule_id uuid, p_link text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_err text; v_row public.employee_warnings; v_nama text;
begin
  if not public.is_payroll_admin() then
    raise exception 'Akses ditolak: hanya Owner dan Finance yang boleh memberi teguran' using errcode = '42501';
  end if;
  v_err := public.teguran_validasi(p_user_id, p_tingkat, p_tanggal, p_alasan, p_rule_id, p_link);
  if v_err is not null then return jsonb_build_object('success', false, 'msg', v_err); end if;
  v_row := public._teguran_simpan(p_user_id, p_tingkat, p_tanggal, p_alasan, p_rule_id, p_link, auth.uid(), null);
  select nama into v_nama from public.profiles where id = p_user_id;
  insert into public.audit_logs(actor, action, target, before_data, after_data, catatan)
  values (auth.uid(), 'BERI_TEGURAN', v_row.id::text, null, to_jsonb(v_row), v_nama || ' — ' || v_row.tingkat || ' — ' || v_row.alasan);
  return jsonb_build_object('success', true, 'msg', 'Teguran tersimpan', 'id', v_row.id, 'nama', v_nama,
                            'tingkat', v_row.tingkat, 'berlakuSampai', v_row.berlaku_sampai);
end;
$$;
revoke all on function public.beri_teguran(uuid, text, date, text, uuid, text) from public, anon;
grant execute on function public.beri_teguran(uuid, text, date, text, uuid, text) to authenticated;

-- Batalkan salah input (riwayat tetap ada; hanya Owner/Finance).
create or replace function public.batal_teguran(p_id uuid, p_alasan text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_before public.employee_warnings; v_row public.employee_warnings;
begin
  if not public.is_payroll_admin() then
    raise exception 'Akses ditolak: hanya Owner dan Finance yang boleh membatalkan teguran' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_alasan, ''))) < 5 then return jsonb_build_object('success', false, 'msg', 'Alasan pembatalan wajib diisi (minimal 5 huruf)'); end if;
  select * into v_before from public.employee_warnings where id = p_id for update;
  if v_before.id is null then return jsonb_build_object('success', false, 'msg', 'Teguran tidak ditemukan'); end if;
  if v_before.dibatalkan_at is not null then return jsonb_build_object('success', false, 'msg', 'Teguran ini sudah dibatalkan'); end if;
  update public.employee_warnings
     set dibatalkan_at = now(), dibatalkan_oleh = auth.uid(), alasan_batal = trim(p_alasan)
   where id = p_id
   returning * into v_row;
  insert into public.audit_logs(actor, action, target, before_data, after_data, catatan)
  values (auth.uid(), 'BATAL_TEGURAN', p_id::text, to_jsonb(v_before), to_jsonb(v_row),
          (select nama from public.profiles where id = v_row.user_id) || ' — ' || v_row.tingkat || ' dibatalkan: ' || trim(p_alasan));
  return jsonb_build_object('success', true, 'msg', 'Teguran dibatalkan (riwayat tetap tersimpan)');
end;
$$;
revoke all on function public.batal_teguran(uuid, text) from public, anon;
grant execute on function public.batal_teguran(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- Karyawan: hanya teguran miliknya sendiri (yang dibatalkan tidak ditampilkan).
-- ----------------------------------------------------------------------------
create or replace function public.get_teguran_saya()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Asia/Jakarta')::date;
begin
  if auth.uid() is null then raise exception 'Harus login' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'tingkat', w.tingkat, 'tanggal', w.tanggal, 'berlakuSampai', w.berlaku_sampai,
      'aktif', w.berlaku_sampai >= v_today, 'alasan', w.alasan, 'pasal', w.pasal_teks, 'link', w.link_dokumen)
      order by w.tanggal desc, w.created_at desc)
    from public.employee_warnings w
    where w.user_id = auth.uid() and w.dibatalkan_at is null
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.get_teguran_saya() from public, anon;
grant execute on function public.get_teguran_saya() to authenticated;

-- ----------------------------------------------------------------------------
-- Agen HRD (Claude): beri teguran atas nama agen (hanya service_role, hak BERI_TEGURAN).
-- ----------------------------------------------------------------------------
update public.agent_accounts
   set hak = (select array_agg(distinct h) from unnest(hak || array['BERI_TEGURAN']) h), updated_at = now()
 where kode = 'AGEN_HRD' and not ('BERI_TEGURAN' = any(hak));

create or replace function public.agen_beri_teguran(
  p_agent_kode text, p_user_id uuid, p_tingkat text, p_tanggal date, p_alasan text, p_rule_id uuid, p_link text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_agen public.agent_accounts; v_err text; v_row public.employee_warnings; v_nama text; v_saran text;
begin
  select * into v_agen from public.agent_accounts where kode = p_agent_kode;
  if not found then raise exception 'Agen "%" tidak terdaftar', p_agent_kode using errcode = '42501'; end if;
  if not v_agen.aktif then raise exception 'Akses % sudah dicabut Owner', v_agen.nama using errcode = '42501'; end if;
  if not ('BERI_TEGURAN' = any(v_agen.hak)) then raise exception '% tidak punya hak memberi teguran', v_agen.nama using errcode = '42501'; end if;
  v_err := public.teguran_validasi(p_user_id, p_tingkat, p_tanggal, p_alasan, p_rule_id, p_link);
  if v_err is not null then return jsonb_build_object('success', false, 'msg', v_err); end if;
  -- Pengaman: agen tidak boleh melompati jenjang. Tingkat di atas saran sistem diputuskan Owner/Finance.
  v_saran := public.teguran_tingkat_berikut(p_user_id);
  if public.teguran_urutan(p_tingkat) > public.teguran_urutan(v_saran) then
    return jsonb_build_object('success', false, 'msg',
      'Agen hanya boleh memberi sampai tingkat yang disarankan sistem (' || v_saran || '). Tingkat lebih tinggi diputuskan Owner/Finance di aplikasi.');
  end if;
  v_row := public._teguran_simpan(p_user_id, p_tingkat, p_tanggal, p_alasan, p_rule_id, p_link, null, v_agen.id);
  select nama into v_nama from public.profiles where id = p_user_id;
  insert into public.audit_logs(actor, action, target, before_data, after_data, catatan)
  values (null, 'AGEN_BERI_TEGURAN', v_row.id::text, null, to_jsonb(v_row) || jsonb_build_object('agen', v_agen.nama),
          v_agen.nama || ': ' || v_nama || ' — ' || v_row.tingkat || ' — ' || v_row.alasan);
  return jsonb_build_object('success', true, 'id', v_row.id, 'nama', v_nama, 'agen', v_agen.nama,
                            'tingkat', v_row.tingkat, 'tanggal', v_row.tanggal, 'berlakuSampai', v_row.berlaku_sampai,
                            'pasal', v_row.pasal_teks);
end;
$$;
revoke all on function public.agen_beri_teguran(text, uuid, text, date, text, uuid, text) from public, anon, authenticated;
grant execute on function public.agen_beri_teguran(text, uuid, text, date, text, uuid, text) to service_role;

notify pgrst, 'reload schema';
