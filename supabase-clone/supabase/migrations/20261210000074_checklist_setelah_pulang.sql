-- ============================================================================
-- Checklist WAJIB setelah absen pulang (10 Des 2026)
--
-- Alur yang diminta Ko: absen pulang selesai -> HP bergetar -> popup checklist
-- WAJIB diisi (jujur, sebagai pengingat pekerjaan), bukan menghalangi absensi.
--
-- Isi migrasi:
--   1) hidupkan kembali jalur absen (menetralkan efek migrasi 073),
--   2) simpan jawaban checklist dengan validasi WAJIB lengkap,
--   3) cek checklist yang masih tertunda (dipakai saat aplikasi dibuka),
--   4) sesuaikan target tugas contoh "Gudang" -> "Packing".
--
-- Aman dijalankan berulang.
-- ============================================================================

begin;

-- 1) Efek 073 dimatikan: absen kembali normal.
grant execute on function public.submit_absensi_camera(text, numeric, numeric, integer) to authenticated;

-- 2) WAJIB lengkap: semua tugas hari ini harus dijawab sebelum disimpan.
create or replace function public.save_my_work_checklist_answers(p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_day date := (now() at time zone 'Asia/Jakarta')::date;
  v_profile public.profiles%rowtype;
  v_task public.work_checklist_tasks%rowtype;
  v_input jsonb;
  v_answer text;
  v_note text;
  v_version_id uuid;
  v_event_id uuid;
  v_total integer := 0;
  v_saved integer := 0;
begin
  select * into v_profile from public.profiles where id = auth.uid() and status = 'AKTIF';
  if not found then
    raise exception 'Akun tidak aktif' using errcode = '42501';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    return jsonb_build_object('success', false, 'msg', 'Format checklist tidak valid');
  end if;
  if jsonb_array_length(p_answers) > 200 then
    return jsonb_build_object('success', false, 'msg', 'Jumlah jawaban terlalu banyak');
  end if;

  select count(*) into v_total
    from public.work_checklist_tasks t
   where t.active and t.effective_from <= v_day
     and public.work_checklist_scheduled(t.schedule_type, t.weekday, t.month_day, v_day)
     and public.work_checklist_matches(t.target_rules, v_profile.id, v_profile.bagian, v_profile.jabatan);

  if v_total = 0 then
    return jsonb_build_object('success', true, 'saved', 0, 'msg', 'Tidak ada checklist untuk hari ini.');
  end if;

  select e.id into v_event_id
    from public.attendance_events e
   where e.user_id = v_profile.id and e.tanggal = v_day
     and e.tipe = 'PULANG' and e.status = 'DITERIMA'
   order by e.created_at desc limit 1;

  for v_task in
    select * from public.work_checklist_tasks t
     where t.active and t.effective_from <= v_day
       and public.work_checklist_scheduled(t.schedule_type, t.weekday, t.month_day, v_day)
       and public.work_checklist_matches(t.target_rules, v_profile.id, v_profile.bagian, v_profile.jabatan)
     order by t.created_at
  loop
    select value into v_input
      from jsonb_array_elements(p_answers)
     where value->>'taskId' = v_task.id::text
     limit 1;

    v_answer := upper(coalesce(v_input->>'answer', ''));
    v_note := left(trim(coalesce(v_input->>'note', '')), 500);

    if v_input is null
       or v_answer not in ('SELESAI','TIDAK_TERJADI','KENDALA')
       or (v_answer = 'TIDAK_TERJADI' and not v_task.allow_not_applicable)
       or (v_answer <> 'SELESAI' and length(v_note) < 3) then
      return jsonb_build_object('success', false, 'code', 'CHECKLIST_INCOMPLETE',
        'msg', 'Checklist wajib diisi lengkap. Tugas yang belum selesai harap beri alasan.');
    end if;

    select id into v_version_id
      from public.work_checklist_task_versions
     where task_id = v_task.id and version = v_task.version;

    insert into public.work_checklist_answers(
      user_id, task_id, task_version_id, business_date,
      bagian_at_submit, jabatan_at_submit, answer, note, attendance_event_id
    ) values (
      v_profile.id, v_task.id, v_version_id, v_day,
      v_profile.bagian, v_profile.jabatan, v_answer, v_note, v_event_id
    );

    v_saved := v_saved + 1;
  end loop;

  return jsonb_build_object('success', true, 'saved', v_saved, 'total', v_total, 'tanggal', v_day);
end;
$$;

revoke all on function public.save_my_work_checklist_answers(jsonb) from public, anon;
grant execute on function public.save_my_work_checklist_answers(jsonb) to authenticated, service_role;

-- 3) Apakah ada checklist yang belum diisi padahal sudah absen pulang hari ini?
create or replace function public.check_my_checklist_pending()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_day date := (now() at time zone 'Asia/Jakarta')::date;
  v_profile public.profiles%rowtype;
  v_total integer := 0;
  v_jawab integer := 0;
  v_pulang boolean := false;
begin
  select * into v_profile from public.profiles where id = auth.uid() and status = 'AKTIF';
  if not found then
    return jsonb_build_object('pending', false);
  end if;

  select exists(
    select 1 from public.attendance_events e
     where e.user_id = v_profile.id and e.tanggal = v_day
       and e.tipe = 'PULANG' and e.status = 'DITERIMA'
  ) into v_pulang;

  select count(*) into v_total
    from public.work_checklist_tasks t
   where t.active and t.effective_from <= v_day
     and public.work_checklist_scheduled(t.schedule_type, t.weekday, t.month_day, v_day)
     and public.work_checklist_matches(t.target_rules, v_profile.id, v_profile.bagian, v_profile.jabatan);

  select count(distinct a.task_id) into v_jawab
    from public.work_checklist_answers a
   where a.user_id = v_profile.id and a.business_date = v_day;

  return jsonb_build_object(
    'pending', (v_pulang and v_total > 0 and v_jawab < v_total),
    'sudahPulang', v_pulang,
    'totalTugas', v_total,
    'sudahDijawab', v_jawab
  );
end;
$$;

revoke all on function public.check_my_checklist_pending() from public, anon;
grant execute on function public.check_my_checklist_pending() to authenticated, service_role;

-- 4) Target tugas contoh: "Gudang" -> "Packing" (mengikuti data profil karyawan).
update public.work_checklist_tasks
   set target_rules = regexp_replace(target_rules::text, '"bagian"\s*:\s*"Gudang"', '"bagian": "Packing"', 'g')::jsonb,
       updated_at = now()
 where target_rules::text like '%"Gudang"%';

commit;

notify pgrst, 'reload schema';
