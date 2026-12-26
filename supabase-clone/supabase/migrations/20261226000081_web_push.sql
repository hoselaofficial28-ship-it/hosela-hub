-- ============================================================================
-- Notifikasi HP (web push PWA) — 26 Des 2026, permintaan Ko nomor 2.
--
-- 1) push_subscriptions : satu baris per HP/browser yang sudah mengizinkan
--                         notifikasi (alamat + kunci enkripsi dari browser).
-- 2) push_outbox        : antrean pesan. Diisi fungsi database (pengingat pulang,
--                         pengajuan, keputusan), dikirim Edge Function kirim-push.
-- 3) RPC karyawan       : simpan/hapus langganan HP sendiri, cek status.
--
-- Browser tidak pernah membaca/menulis tabel ini langsung (RLS aktif, tanpa
-- grant untuk anon/authenticated). Kunci rahasia VAPID hanya di Edge Function.
-- Aman dijalankan berulang.
-- ============================================================================

begin;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  perangkat text not null default 'lain' check (perangkat in ('android','iphone','pc','lain')),
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  terakhir_berhasil timestamptz,
  terakhir_gagal timestamptz,
  gagal_beruntun integer not null default 0,
  error_terakhir text
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions(user_id);

create table if not exists public.push_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  jenis text not null check (jenis in ('UJI','PENGINGAT_PULANG','PENGINGAT_PULANG_15','PERSETUJUAN','KEPUTUSAN','LEMBUR_ATASAN')),
  judul text not null,
  isi text not null,
  url text not null default '/',
  tag text,
  aksi jsonb not null default '[]'::jsonb,
  ttl_detik integer not null default 3600 check (ttl_detik between 0 and 2419200),
  status text not null default 'MENUNGGU'
    check (status in ('MENUNGGU','PROSES','TERKIRIM','GAGAL','TANPA_PERANGKAT','KEDALUWARSA')),
  percobaan integer not null default 0,
  hasil jsonb,
  created_at timestamptz not null default now(),
  dikirim_at timestamptz,
  kedaluwarsa_at timestamptz not null default (now() + interval '1 hour')
);
create index if not exists push_outbox_menunggu_idx on public.push_outbox(created_at) where status = 'MENUNGGU';
create index if not exists push_outbox_user_idx on public.push_outbox(user_id, created_at desc);

alter table public.push_subscriptions enable row level security;
alter table public.push_outbox enable row level security;
revoke all on public.push_subscriptions from public, anon, authenticated;
revoke all on public.push_outbox from public, anon, authenticated;
-- Edge Function kirim-push memakai service_role (di project ini grant tabel baru
-- ke service_role tidak selalu otomatis, jadi ditulis eksplisit).
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant select, insert, update, delete on public.push_outbox to service_role;

-- ----------------------------------------------------------------------------
-- Simpan langganan HP milik karyawan yang sedang login. Satu alamat (endpoint)
-- = satu HP/browser. Kalau HP dipakai login akun lain, langganan pindah ke akun
-- yang login terakhir (notifikasi tidak nyasar ke akun lama).
-- ----------------------------------------------------------------------------
create or replace function public.simpan_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_perangkat text default 'lain', p_user_agent text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_endpoint text := btrim(coalesce(p_endpoint, ''));
  v_p256dh text := btrim(coalesce(p_p256dh, ''));
  v_auth text := btrim(coalesce(p_auth, ''));
  v_perangkat text := lower(btrim(coalesce(p_perangkat, 'lain')));
  v_jumlah integer;
begin
  if v_uid is null or not exists (select 1 from public.profiles where id = v_uid and status = 'AKTIF') then
    raise exception 'Harus login dengan akun aktif' using errcode = '28000';
  end if;
  if v_endpoint !~ '^https://' or char_length(v_endpoint) > 1000 then
    raise exception 'Alamat notifikasi tidak sah (harus https, maks 1000 huruf). Diterima % huruf', char_length(v_endpoint)
      using errcode = '22023';
  end if;
  if v_p256dh !~ '^[A-Za-z0-9_-]{80,100}$' or v_auth !~ '^[A-Za-z0-9_-]{16,30}$' then
    raise exception 'Kunci notifikasi dari browser tidak sah (p256dh % huruf, auth % huruf)',
      char_length(v_p256dh), char_length(v_auth) using errcode = '22023';
  end if;
  if v_perangkat not in ('android','iphone','pc','lain') then v_perangkat := 'lain'; end if;

  insert into public.push_subscriptions(user_id, endpoint, p256dh, auth, perangkat, user_agent)
  values (v_uid, v_endpoint, v_p256dh, v_auth, v_perangkat, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        perangkat = excluded.perangkat, user_agent = excluded.user_agent,
        updated_at = now(), gagal_beruntun = 0, error_terakhir = null;

  select count(*) into v_jumlah from public.push_subscriptions where user_id = v_uid;
  return jsonb_build_object('success', true, 'perangkat', v_jumlah);
end;
$$;

create or replace function public.hapus_push_subscription(p_endpoint text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_hapus integer;
begin
  if auth.uid() is null then
    raise exception 'Harus login' using errcode = '28000';
  end if;
  delete from public.push_subscriptions where endpoint = btrim(coalesce(p_endpoint, '')) and user_id = auth.uid();
  get diagnostics v_hapus = row_count;
  return jsonb_build_object('success', true, 'dihapus', v_hapus);
end;
$$;

-- Status notifikasi akun ini: jumlah HP terdaftar + hasil kirim terakhir.
create or replace function public.status_push_saya()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'success', auth.uid() is not null,
    'perangkat', (select count(*) from public.push_subscriptions where user_id = auth.uid()),
    'terakhirBerhasil', (select max(terakhir_berhasil) from public.push_subscriptions where user_id = auth.uid()),
    'errorTerakhir', (select error_terakhir from public.push_subscriptions
                       where user_id = auth.uid() and error_terakhir is not null
                       order by terakhir_gagal desc nulls last limit 1)
  );
$$;

-- ----------------------------------------------------------------------------
-- Antre satu notifikasi untuk satu akun (internal, dipakai fungsi lain).
-- Akun tanpa HP terdaftar tetap dicatat (status TANPA_PERANGKAT saat dikirim)
-- supaya terlihat siapa yang belum menyalakan notifikasi.
-- ----------------------------------------------------------------------------
create or replace function public._antre_push(
  p_user_id uuid, p_jenis text, p_judul text, p_isi text,
  p_url text default '/', p_tag text default null, p_aksi jsonb default '[]'::jsonb,
  p_ttl_detik integer default 3600
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_id uuid;
begin
  if p_user_id is null then return null; end if;
  insert into public.push_outbox(user_id, jenis, judul, isi, url, tag, aksi, ttl_detik, kedaluwarsa_at)
  values (p_user_id, p_jenis, left(coalesce(p_judul, 'Hosela Hub'), 80), left(coalesce(p_isi, ''), 300),
          coalesce(nullif(p_url, ''), '/'), p_tag, coalesce(p_aksi, '[]'::jsonb),
          greatest(60, coalesce(p_ttl_detik, 3600)), now() + make_interval(secs => greatest(60, coalesce(p_ttl_detik, 3600))))
  returning id into v_id;
  return v_id;
end;
$$;

-- Notifikasi ke semua penyetuju absensi (keputusan Ko 26 Des: Owner + Finance).
create or replace function public._antre_push_penyetuju(
  p_judul text, p_isi text, p_url text, p_tag text, p_kecuali uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare r record; v_n integer := 0;
begin
  for r in select id from public.profiles
            where status = 'AKTIF' and bagian in ('Owner','Finance')
              and (p_kecuali is null or id <> p_kecuali)
  loop
    perform public._antre_push(r.id, 'PERSETUJUAN', p_judul, p_isi, p_url, p_tag, '[]'::jsonb, 86400);
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

revoke all on function public.simpan_push_subscription(text,text,text,text,text) from public, anon;
revoke all on function public.hapus_push_subscription(text) from public, anon;
revoke all on function public.status_push_saya() from public, anon;
revoke all on function public._antre_push(uuid,text,text,text,text,text,jsonb,integer) from public, anon, authenticated;
revoke all on function public._antre_push_penyetuju(text,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.simpan_push_subscription(text,text,text,text,text) to authenticated;
grant execute on function public.hapus_push_subscription(text) to authenticated;
grant execute on function public.status_push_saya() to authenticated;
grant execute on function public._antre_push(uuid,text,text,text,text,text,jsonb,integer) to service_role;
grant execute on function public._antre_push_penyetuju(text,text,text,text,uuid) to service_role;

commit;

notify pgrst, 'reload schema';
