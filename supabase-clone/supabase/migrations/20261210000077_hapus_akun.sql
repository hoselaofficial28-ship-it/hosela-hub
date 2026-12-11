-- Penghapusan permanen oleh Owner. Seluruh operasi dalam satu transaksi:
-- bila Auth gagal terhapus, profil/absensi/slip juga tidak ikut terhapus.
begin;

create or replace function public.hapus_akun_karyawan(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_nama text;
  v_bagian text;
  v_fk record;
begin
  if auth.uid() is null or not public.is_owner() then
    raise exception 'Hanya Owner yang boleh menghapus akun' using errcode = '42501';
  end if;
  if p_user_id is null or p_user_id = auth.uid() then
    raise exception 'Akun Owner sendiri tidak boleh dihapus' using errcode = '22023';
  end if;

  select nama, bagian into v_nama, v_bagian
    from public.profiles where id = p_user_id for update;
  if not found then
    return jsonb_build_object('success', false, 'msg', 'Akun tidak ditemukan.');
  end if;
  if v_bagian = 'Owner' then
    raise exception 'Akun Owner tidak boleh dihapus' using errcode = '42501';
  end if;

  -- Hapus anak sebelum induk. payroll_items terhapus oleh cascade payroll_details.
  delete from public.work_checklist_answers where user_id = p_user_id;
  delete from public.payroll_details where user_id = p_user_id;
  delete from public.attendance_events where user_id = p_user_id;

  -- Referensi wajib milik karyawan dihapus. Referensi opsional seperti
  -- reviewed_by dikosongkan agar riwayat karyawan lain tidak terputus.
  for v_fk in
    select c.conrelid::regclass as tabel, a.attname as kolom, a.attnotnull as wajib
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public.profiles'::regclass
      and array_length(c.conkey, 1) = 1
  loop
    if v_fk.wajib or v_fk.kolom = 'user_id' then
      execute format('delete from %s where %I = $1', v_fk.tabel, v_fk.kolom)
        using p_user_id;
    else
      execute format('update %s set %I = null where %I = $1',
        v_fk.tabel, v_fk.kolom, v_fk.kolom) using p_user_id;
    end if;
  end loop;

  delete from public.profiles where id = p_user_id;
  -- Jangan telan error: kegagalan di sini membatalkan seluruh transaksi.
  delete from auth.users where id = p_user_id;
  if not found then
    raise exception 'Akun login tidak ditemukan; penghapusan dibatalkan';
  end if;

  insert into public.audit_logs(actor, action, target, after_data, catatan)
    values (auth.uid(), 'HAPUS_AKUN', p_user_id::text,
      jsonb_build_object('permanen', true), 'Owner menghapus akun karyawan permanen');
  return jsonb_build_object('success', true, 'nama', v_nama);
end;
$$;

revoke all on function public.hapus_akun_karyawan(uuid) from public, anon;
grant execute on function public.hapus_akun_karyawan(uuid) to authenticated;
commit;
notify pgrst, 'reload schema';
