-- Checklist kerja. Jalankan setelah audit migration produksi; tidak menyentuh
-- jawaban/absensi yang sudah ada. Semua waktu bisnis memakai Asia/Jakarta.

create table if not exists public.work_checklist_tasks (
  id uuid primary key default gen_random_uuid(),
  seed_key text unique,
  title text not null,
  instructions text not null default '',
  target_rules jsonb not null,
  schedule_type text not null check (schedule_type in ('DAILY','WEEKLY','MONTHLY','MONTH_END','CONDITIONAL')),
  weekday smallint check (weekday between 1 and 7),
  month_day smallint check (month_day between 1 and 31),
  due_time time,
  allow_not_applicable boolean not null default true,
  active boolean not null default true,
  effective_from date not null default ((now() at time zone 'Asia/Jakarta')::date),
  version integer not null default 1,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(target_rules) = 'array' and jsonb_array_length(target_rules) > 0)
);

create table if not exists public.work_checklist_task_versions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.work_checklist_tasks(id),
  version integer not null,
  snapshot jsonb not null,
  changed_by uuid references public.profiles(id),
  changed_at timestamptz not null default now(),
  unique(task_id, version)
);

create table if not exists public.work_checklist_answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  task_id uuid not null references public.work_checklist_tasks(id),
  task_version_id uuid not null references public.work_checklist_task_versions(id),
  business_date date not null,
  bagian_at_submit text not null,
  jabatan_at_submit text not null,
  answer text not null check (answer in ('SELESAI','TIDAK_TERJADI','KENDALA')),
  note text not null default '',
  attendance_event_id uuid not null references public.attendance_events(id),
  submitted_at timestamptz not null default now(),
  unique(user_id, task_id, business_date)
);

create index if not exists work_checklist_answers_user_date_idx
  on public.work_checklist_answers(user_id, business_date desc);
create index if not exists work_checklist_answers_date_idx
  on public.work_checklist_answers(business_date desc);

alter table public.work_checklist_tasks enable row level security;
alter table public.work_checklist_task_versions enable row level security;
alter table public.work_checklist_answers enable row level security;
revoke all on public.work_checklist_tasks, public.work_checklist_task_versions,
  public.work_checklist_answers from public, anon, authenticated;
grant all on public.work_checklist_tasks, public.work_checklist_task_versions,
  public.work_checklist_answers to service_role;

create or replace function public.work_checklist_matches(
  p_rules jsonb, p_user_id uuid, p_bagian text, p_jabatan text
) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare v_rule jsonb;
begin
  if lower(trim(coalesce(p_bagian,''))) = 'owner' then return false; end if;
  if jsonb_typeof(p_rules) <> 'array' then return false; end if;
  for v_rule in select value from jsonb_array_elements(p_rules) loop
    if v_rule->>'type' = 'ALL' then return true; end if;
    if v_rule->>'type' = 'BAGIAN'
       and lower(trim(v_rule->>'bagian')) = lower(trim(p_bagian)) then return true; end if;
    if v_rule->>'type' = 'JABATAN'
       and lower(trim(v_rule->>'bagian')) = lower(trim(p_bagian))
       and lower(trim(v_rule->>'jabatan')) = lower(trim(p_jabatan)) then return true; end if;
    if v_rule->>'type' = 'USER' and v_rule->>'user_id' = p_user_id::text then return true; end if;
  end loop;
  return false;
end;
$$;

create or replace function public.work_checklist_scheduled(
  p_schedule text, p_weekday integer, p_month_day integer, p_date date
) returns boolean
language sql immutable set search_path = public as $$
  select case p_schedule
    when 'DAILY' then true
    when 'CONDITIONAL' then true
    when 'WEEKLY' then extract(isodow from p_date)::integer = p_weekday
    when 'MONTHLY' then extract(day from p_date)::integer = p_month_day
    when 'MONTH_END' then p_date = (date_trunc('month', p_date::timestamp) + interval '1 month - 1 day')::date
    else false end;
$$;

create or replace function public.get_my_work_checklist()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_profile public.profiles%rowtype; v_day date; v_now time; v_tasks jsonb;
begin
  select * into v_profile from public.profiles where id = auth.uid() and status = 'AKTIF';
  if not found then raise exception 'Akun tidak aktif' using errcode = '42501'; end if;
  v_day := (now() at time zone 'Asia/Jakarta')::date;
  v_now := (now() at time zone 'Asia/Jakarta')::time;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'version', t.version, 'title', t.title,
    'instructions', t.instructions, 'scheduleType', t.schedule_type,
    'weekday', t.weekday, 'month_day', t.month_day,
    'dueTime', left(t.due_time::text, 5),
    'allowNotApplicable', t.allow_not_applicable,
    'upcoming', t.due_time is not null and v_now < t.due_time
  ) order by t.due_time nulls first, t.created_at), '[]'::jsonb)
    into v_tasks
  from public.work_checklist_tasks t
  where t.active and t.effective_from <= v_day
    and public.work_checklist_scheduled(t.schedule_type, t.weekday, t.month_day, v_day)
    and public.work_checklist_matches(t.target_rules, v_profile.id, v_profile.bagian, v_profile.jabatan);
  return jsonb_build_object('success', true, 'date', v_day, 'time', left(v_now::text, 5), 'tasks', v_tasks);
end;
$$;

create or replace function public.get_owner_work_checklist()
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_tasks jsonb; v_people jsonb; v_roles jsonb; v_coverage jsonb;
  v_day date := (now() at time zone 'Asia/Jakarta')::date;
  v_now time := (now() at time zone 'Asia/Jakarta')::time;
begin
  if not public.is_owner() then raise exception 'Khusus Owner' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) into v_tasks
  from public.work_checklist_tasks t;
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'nama',p.nama,'bagian',p.bagian,'jabatan',p.jabatan)
    order by p.bagian,p.jabatan,p.nama), '[]'::jsonb) into v_people
  from public.profiles p where p.status = 'AKTIF' and lower(trim(p.bagian)) <> 'owner';
  select coalesce(jsonb_agg(jsonb_build_object('bagian',j.bagian,'jabatan',j.jabatan)
    order by j.bagian,j.jabatan), '[]'::jsonb) into v_roles
  from public.jobdesks j where j.bagian is not null
    and lower(trim(j.bagian)) not in ('owner','finance');
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',p.id,'nama',p.nama,'bagian',p.bagian,'jabatan',p.jabatan,
    'due',(
      select count(*) from public.work_checklist_tasks t
      where t.active and t.effective_from <= v_day
        and (t.due_time is null or t.due_time <= v_now)
        and public.work_checklist_scheduled(t.schedule_type,t.weekday,t.month_day,v_day)
        and public.work_checklist_matches(t.target_rules,p.id,p.bagian,p.jabatan)
    ),
    'answered',(
      select count(*) from public.work_checklist_answers a
      join public.work_checklist_tasks t on t.id=a.task_id
      where a.user_id=p.id and a.business_date=v_day
        and t.active and t.effective_from <= v_day
        and (t.due_time is null or t.due_time <= v_now)
        and public.work_checklist_scheduled(t.schedule_type,t.weekday,t.month_day,v_day)
        and public.work_checklist_matches(t.target_rules,p.id,p.bagian,p.jabatan)
    ),
    'pulang',exists(
      select 1 from public.attendance_events e
      where e.user_id=p.id and e.tanggal=v_day and e.tipe='PULANG' and e.status='DITERIMA'
    )
  ) order by p.bagian,p.jabatan,p.nama), '[]'::jsonb) into v_coverage
  from public.profiles p where p.status='AKTIF' and lower(trim(p.bagian)) <> 'owner';
  return jsonb_build_object('success',true,'tasks',v_tasks,'people',v_people,
    'roles',v_roles,'todayCoverage',v_coverage,'today',v_day);
end;
$$;

create or replace function public.save_work_checklist_task(p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_task public.work_checklist_tasks%rowtype; v_id uuid; v_rule jsonb;
  v_title text; v_schedule text; v_targets jsonb; v_weekday integer; v_month_day integer;
  v_due_time time; v_before jsonb; v_version_id uuid;
begin
  if not public.is_owner() then raise exception 'Khusus Owner' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('work_checklist_configuration'));
  v_title := trim(coalesce(p_payload->>'title',''));
  v_schedule := upper(coalesce(p_payload->>'scheduleType',''));
  v_targets := p_payload->'targetRules';
  if length(v_title) < 3 or length(v_title) > 180 then
    raise exception 'Judul tugas harus 3–180 karakter'; end if;
  if v_schedule not in ('DAILY','WEEKLY','MONTHLY','MONTH_END','CONDITIONAL') then
    raise exception 'Jadwal tidak valid'; end if;
  if jsonb_typeof(v_targets) <> 'array' or jsonb_array_length(v_targets) = 0 then
    raise exception 'Pilih setidaknya satu penerima'; end if;
  if jsonb_array_length(v_targets) > 50 then
    raise exception 'Maksimal 50 penerima per tugas'; end if;
  for v_rule in select value from jsonb_array_elements(v_targets) loop
    if v_rule->>'type' is null or v_rule->>'type' not in ('ALL','BAGIAN','JABATAN','USER') then
      raise exception 'Jenis penerima tidak valid'; end if;
    if v_rule->>'type' in ('BAGIAN','JABATAN') and nullif(trim(v_rule->>'bagian'),'') is null then
      raise exception 'Bagian penerima wajib diisi'; end if;
    if v_rule->>'type' = 'JABATAN' and nullif(trim(v_rule->>'jabatan'),'') is null then
      raise exception 'Jabatan penerima wajib diisi'; end if;
    if v_rule->>'type' = 'USER' and not exists
      (select 1 from public.profiles where id::text = v_rule->>'user_id' and status = 'AKTIF') then
      raise exception 'Karyawan penerima tidak ditemukan'; end if;
  end loop;
  v_weekday := nullif(p_payload->>'weekday','')::integer;
  v_month_day := nullif(p_payload->>'monthDay','')::integer;
  v_due_time := nullif(p_payload->>'dueTime','')::time;
  if v_schedule = 'WEEKLY' and (v_weekday is null or v_weekday not between 1 and 7) then
    raise exception 'Hari mingguan wajib dipilih'; end if;
  if v_schedule = 'MONTHLY' and (v_month_day is null or v_month_day not between 1 and 31) then
    raise exception 'Tanggal bulanan wajib 1–31'; end if;
  if nullif(p_payload->>'id','') is not null then
    v_id := (p_payload->>'id')::uuid;
    select * into v_task from public.work_checklist_tasks where id = v_id for update;
    if not found then raise exception 'Tugas tidak ditemukan'; end if;
    v_before := to_jsonb(v_task);
    update public.work_checklist_tasks set
      title = v_title, instructions = left(coalesce(p_payload->>'instructions',''),1500),
      target_rules = v_targets, schedule_type = v_schedule,
      weekday = case when v_schedule = 'WEEKLY' then v_weekday else null end,
      month_day = case when v_schedule = 'MONTHLY' then v_month_day else null end,
      due_time = v_due_time,
      allow_not_applicable = coalesce((p_payload->>'allowNotApplicable')::boolean,true),
      active = coalesce((p_payload->>'active')::boolean,true),
      effective_from = coalesce((p_payload->>'effectiveFrom')::date,(now() at time zone 'Asia/Jakarta')::date),
      version = version + 1, updated_at = now()
    where id = v_id returning * into v_task;
  else
    insert into public.work_checklist_tasks(title,instructions,target_rules,schedule_type,weekday,month_day,
      due_time,allow_not_applicable,active,effective_from,created_by)
    values(v_title,left(coalesce(p_payload->>'instructions',''),1500),v_targets,v_schedule,
      case when v_schedule='WEEKLY' then v_weekday else null end,
      case when v_schedule='MONTHLY' then v_month_day else null end,
      v_due_time,coalesce((p_payload->>'allowNotApplicable')::boolean,true),
      coalesce((p_payload->>'active')::boolean,true),
      coalesce((p_payload->>'effectiveFrom')::date,(now() at time zone 'Asia/Jakarta')::date),auth.uid())
    returning * into v_task;
  end if;
  insert into public.work_checklist_task_versions(task_id,version,snapshot,changed_by)
  values(v_task.id,v_task.version,to_jsonb(v_task),auth.uid()) returning id into v_version_id;
  insert into public.audit_logs(actor,action,target,before_data,after_data,catatan)
  values(auth.uid(),'SAVE_WORK_CHECKLIST_TASK',v_task.id::text,v_before,to_jsonb(v_task),v_title);
  return jsonb_build_object('success',true,'id',v_task.id,'versionId',v_version_id);
end;
$$;

create or replace function public.add_work_checklist_role(p_bagian text,p_jabatan text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not public.is_owner() then raise exception 'Khusus Owner' using errcode = '42501'; end if;
  if length(trim(coalesce(p_bagian,''))) < 2 or length(trim(coalesce(p_jabatan,''))) < 2 then
    raise exception 'Bagian dan jabatan wajib diisi'; end if;
  if lower(trim(p_bagian)) in ('owner','finance') then
    raise exception 'Bagian khusus tidak dapat dibuat dari menu checklist'; end if;
  select id into v_id from public.jobdesks
  where lower(trim(bagian))=lower(trim(p_bagian)) and lower(trim(jabatan))=lower(trim(p_jabatan)) limit 1;
  if v_id is null then
    insert into public.jobdesks(bagian,jabatan) values(trim(p_bagian),trim(p_jabatan)) returning id into v_id;
    insert into public.audit_logs(actor,action,target,after_data)
    values(auth.uid(),'ADD_WORK_CHECKLIST_ROLE',v_id::text,
      jsonb_build_object('bagian',trim(p_bagian),'jabatan',trim(p_jabatan)));
  end if;
  return jsonb_build_object('success',true,'id',v_id);
end;
$$;

create or replace function public.set_work_checklist_user_role(p_user_id uuid,p_bagian text,p_jabatan text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_before jsonb; v_after jsonb;
begin
  if not public.is_owner() then raise exception 'Khusus Owner' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtext('work_checklist_configuration'));
  if lower(trim(coalesce(p_bagian,''))) in ('owner','finance') then
    raise exception 'Jabatan khusus tidak dapat ditetapkan dari menu checklist'; end if;
  if not exists(select 1 from public.jobdesks where lower(trim(bagian))=lower(trim(p_bagian))
    and lower(trim(jabatan))=lower(trim(p_jabatan))) then raise exception 'Jabatan belum terdaftar'; end if;
  select jsonb_build_object('bagian',p.bagian,'jabatan',p.jabatan) into v_before from public.profiles p
  where p.id=p_user_id and p.status='AKTIF'
    and lower(trim(p.bagian)) not in ('owner','finance') for update;
  if v_before is null then raise exception 'Karyawan aktif tidak ditemukan'; end if;
  update public.profiles set bagian=trim(p_bagian),jabatan=trim(p_jabatan),updated_at=now()
  where id=p_user_id;
  select jsonb_build_object('bagian',p.bagian,'jabatan',p.jabatan)
    into v_after from public.profiles p where p.id=p_user_id;
  insert into public.audit_logs(actor,action,target,before_data,after_data)
  values(auth.uid(),'SET_WORK_CHECKLIST_USER_ROLE',p_user_id::text,v_before,v_after);
  return jsonb_build_object('success',true);
end;
$$;

create or replace function public.get_owner_work_checklist_report(p_from date,p_to date)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_rows jsonb;
begin
  if not public.is_owner() then raise exception 'Khusus Owner' using errcode = '42501'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 93 then
    raise exception 'Pilih rentang laporan maksimal 93 hari'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'date',a.business_date,'name',p.nama,'bagian',a.bagian_at_submit,'jabatan',a.jabatan_at_submit,
    'title',v.snapshot->>'title','answer',a.answer,'note',a.note,
    'submittedAt',a.submitted_at,'attendanceEventId',a.attendance_event_id
  ) order by a.business_date desc,p.nama,a.submitted_at), '[]'::jsonb) into v_rows
  from public.work_checklist_answers a
  join public.profiles p on p.id=a.user_id
  join public.work_checklist_task_versions v on v.id=a.task_version_id
  where a.business_date between p_from and p_to;
  return jsonb_build_object('success',true,'rows',v_rows);
end;
$$;

-- Jalur absensi wajib memakai fungsi ini. Jawaban dan tap Pulang berada dalam
-- satu transaksi database. Fungsi absensi lama hanya boleh dipanggil dari RPC ini.
create or replace function public.submit_absensi_camera_checked(
  p_tipe text,p_lat numeric,p_lng numeric,p_akurasi integer,p_answers jsonb default '[]'::jsonb
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_day date := (now() at time zone 'Asia/Jakarta')::date;
  v_profile public.profiles%rowtype; v_task public.work_checklist_tasks%rowtype;
  v_input jsonb; v_answer text; v_note text; v_count integer := 0;
  v_result jsonb; v_version_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext('work_checklist_configuration'));
  select * into v_profile from public.profiles where id=auth.uid() and status='AKTIF';
  if not found then raise exception 'Akun tidak aktif' using errcode='42501'; end if;
  if upper(coalesce(p_tipe,'')) not in ('MASUK','PULANG') then
    return jsonb_build_object('success',false,'code','TYPE_INVALID','msg','Jenis absensi tidak valid'); end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' then
    return jsonb_build_object('success',false,'code','CHECKLIST_INVALID','msg','Format checklist tidak valid'); end if;
  if jsonb_array_length(p_answers) > 200 then
    return jsonb_build_object('success',false,'code','CHECKLIST_INVALID','msg','Jumlah jawaban terlalu banyak'); end if;
  perform pg_advisory_xact_lock(hashtext(v_profile.id::text || '|' || v_day::text));
  if upper(coalesce(p_tipe,'')) = 'PULANG' then
    for v_task in select * from public.work_checklist_tasks t
      where t.active and t.effective_from <= v_day
        and public.work_checklist_scheduled(t.schedule_type,t.weekday,t.month_day,v_day)
        and public.work_checklist_matches(t.target_rules,v_profile.id,v_profile.bagian,v_profile.jabatan)
      order by t.created_at
    loop
      select count(*) into v_count
      from jsonb_array_elements(p_answers) where value->>'taskId'=v_task.id::text;
      if v_count <> 1 then
        return jsonb_build_object('success',false,'code','CHECKLIST_CHANGED',
          'msg','Checklist belum lengkap atau berubah. Buka ulang checklist Pulang.'); end if;
      select value into v_input from jsonb_array_elements(p_answers)
      where value->>'taskId'=v_task.id::text limit 1;
      v_answer := upper(coalesce(v_input->>'answer',''));
      v_note := trim(coalesce(v_input->>'note',''));
      if v_answer not in ('SELESAI','TIDAK_TERJADI','KENDALA')
         or (v_answer='TIDAK_TERJADI' and not v_task.allow_not_applicable)
         or (v_answer <> 'SELESAI' and length(v_note) < 3)
         or length(v_note) > 500 then
        return jsonb_build_object('success',false,'code','CHECKLIST_INVALID',
          'msg','Jawaban checklist belum valid. Isi alasan untuk tugas yang tidak selesai.'); end if;
      if nullif(v_input->>'version','')::integer is distinct from v_task.version then
        return jsonb_build_object('success',false,'code','CHECKLIST_CHANGED',
          'msg','Tugas diperbarui Owner. Buka ulang checklist Pulang.'); end if;
    end loop;
    if jsonb_array_length(p_answers) <> (
      select count(*) from public.work_checklist_tasks t
      where t.active and t.effective_from <= v_day
        and public.work_checklist_scheduled(t.schedule_type,t.weekday,t.month_day,v_day)
        and public.work_checklist_matches(t.target_rules,v_profile.id,v_profile.bagian,v_profile.jabatan)
    ) then
      return jsonb_build_object('success',false,'code','CHECKLIST_CHANGED',
        'msg','Daftar checklist berubah. Buka ulang checklist Pulang.'); end if;
  elsif jsonb_array_length(p_answers) > 0 then
    return jsonb_build_object('success',false,'code','CHECKLIST_INVALID','msg','Checklist hanya untuk absen Pulang');
  end if;
  v_result := public.submit_absensi_camera(p_tipe,p_lat,p_lng,p_akurasi);
  if coalesce((v_result->>'success')::boolean,false) is not true then return v_result; end if;
  if upper(p_tipe)='PULANG' then
    for v_task in select * from public.work_checklist_tasks t
      where t.active and t.effective_from <= v_day
        and public.work_checklist_scheduled(t.schedule_type,t.weekday,t.month_day,v_day)
        and public.work_checklist_matches(t.target_rules,v_profile.id,v_profile.bagian,v_profile.jabatan)
    loop
      select value into v_input from jsonb_array_elements(p_answers)
      where value->>'taskId'=v_task.id::text;
      select id into v_version_id from public.work_checklist_task_versions
      where task_id=v_task.id and version=v_task.version;
      insert into public.work_checklist_answers(user_id,task_id,task_version_id,business_date,
        bagian_at_submit,jabatan_at_submit,answer,note,attendance_event_id)
      values(v_profile.id,v_task.id,v_version_id,v_day,v_profile.bagian,v_profile.jabatan,
        upper(v_input->>'answer'),
        trim(coalesce(v_input->>'note','')),(v_result->>'id')::uuid);
    end loop;
  end if;
  return v_result;
end;
$$;

-- Jalur lama dicabut setelah frontend baru terpasang (migration 73), supaya
-- deployment bertahap tidak menghentikan absensi karyawan.
revoke all on function public.submit_absensi_camera_checked(text,numeric,numeric,integer,jsonb) from public, anon;
grant execute on function public.submit_absensi_camera_checked(text,numeric,numeric,integer,jsonb) to authenticated;
grant execute on function public.get_my_work_checklist() to authenticated;
grant execute on function public.get_owner_work_checklist() to authenticated;
grant execute on function public.save_work_checklist_task(jsonb) to authenticated;
grant execute on function public.add_work_checklist_role(text,text) to authenticated;
grant execute on function public.set_work_checklist_user_role(uuid,text,text) to authenticated;
grant execute on function public.get_owner_work_checklist_report(date,date) to authenticated;
revoke execute on function public.get_my_work_checklist() from public, anon;
revoke execute on function public.get_owner_work_checklist() from public, anon;
revoke execute on function public.save_work_checklist_task(jsonb) from public, anon;
revoke execute on function public.add_work_checklist_role(text,text) from public, anon;
revoke execute on function public.set_work_checklist_user_role(uuid,text,text) from public, anon;
revoke execute on function public.get_owner_work_checklist_report(date,date) from public, anon;

-- Jabatan Gudang 1 dan 2 dipilih saat pendaftaran. Akun lama disesuaikan Owner
-- lewat aplikasi; migration ini tidak mengubah profil karyawan produksi.
insert into public.jobdesks(bagian,jabatan)
select 'Gudang',x.jabatan from (values ('Admin Gudang 1'),('Admin Gudang 2')) x(jabatan)
where not exists (select 1 from public.jobdesks j where lower(trim(j.bagian))='gudang'
  and lower(trim(j.jabatan))=lower(x.jabatan));

notify pgrst, 'reload schema';
