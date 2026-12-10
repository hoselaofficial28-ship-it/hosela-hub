-- ============================================================================
-- Checklist diisi SETELAH absen pulang (tidak memblokir) — 10 Des 2026
--
-- Keputusan Ko: absen pulang jangan dihalangi checklist; checklist menjadi
-- pengingat pekerjaan setelah pulang.
--
-- Isi migrasi:
--   1) hidupkan kembali jalur absen lama (menetralkan efek migrasi 073),
--   2) fungsi simpan jawaban checklist tanpa absensi,
--   3) sesuaikan target tugas contoh dari bagian "Gudang" ke "Packing".
--
-- Aman dijalankan berulang.
-- ============================================================================

begin;

-- 1) Efek 073 dimatikan: absen pulang kembali normal.
grant execute on function public.submit_absensi_camera(text, numeric, numeric, integer) to authenticated;

-- 2) Simpan jawaban checklist setelah absen pulang (opsional, tidak memblokir).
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
    continue when v_input is null;

    v_answer := upper(coalesce(v_input->>'answer', ''));
    v_note := trim(coalesce(v_input->>'note', ''));
    continue when v_answer not in ('SELESAI', 'TIDAK_TERJADI', 'KENDALA');
    continue when v_answer <> 'SELESAI' and length(v_note) < 3;
    v_note := left(v_note, 500);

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

  return jsonb_build_object('success', true, 'saved', v_saved, 'tanggal', v_day);
end;
$$;

revoke all on function public.save_my_work_checklist_answers(jsonb) from public, anon;
grant execute on function public.save_my_work_checklist_answers(jsonb) to authenticated, service_role;

-- 3) Target tugas contoh: "Gudang" -> "Packing" (mengikuti data profil karyawan).
update public.work_checklist_tasks
   set target_rules = regexp_replace(target_rules::text, '"bagian"\s*:\s*"Gudang"', '"bagian": "Packing"', 'g')::jsonb,
       updated_at = now()
 where target_rules::text like '%"Gudang"%';

commit;

notify pgrst, 'reload schema';
