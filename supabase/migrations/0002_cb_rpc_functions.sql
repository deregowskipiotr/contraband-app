-- CONTRABAND: The Conversation Heist
-- Migration 0002: Atomic SECURITY DEFINER cb_* RPC functions with strict auth.uid() checks.
-- Every state transition locks the room row via SELECT ... FOR UPDATE, increments rev,
-- and refreshes expires_at = now() + interval '12 hours'.

-- ---------------------------------------------------------------------------
-- Private helper functions (not executable directly by anon or authenticated)
-- ---------------------------------------------------------------------------

create or replace function public.cb_actor_role(
  p_room public.cb_rooms,
  p_uid uuid
)
returns text
language plpgsql
immutable
set search_path = public
as $$
begin
  if p_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;
  if p_room.teacher_uid = p_uid then
    return 'teacher';
  end if;
  if p_room.student_uid = p_uid then
    return 'student';
  end if;
  raise exception 'UNAUTHORIZED';
end;
$$;

create or replace function public.cb_opposite_role(p_role text)
returns text
language sql
immutable
set search_path = public
as $$
  select case when p_role = 'teacher' then 'student' else 'teacher' end;
$$;

create or replace function public.cb_embargo_for_round(
  p_embargo_sets jsonb,
  p_round smallint
)
returns jsonb
language sql
immutable
set search_path = public
as $$
  select case
    when p_round < 3 then '[]'::jsonb
    else coalesce(
      (
        select jsonb_agg(jsonb_build_object('word', w, 'caughtBy', null))
        from jsonb_array_elements_text(p_embargo_sets -> (p_round - 3)) as w
      ),
      '[]'::jsonb
    )
  end;
$$;

create or replace function public.cb_build_snapshot(
  p_room public.cb_rooms,
  p_viewer_role text
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'role', p_viewer_role,
    'room', jsonb_build_object(
      'code', p_room.code,
      'rev', p_room.rev,
      'phase', p_room.phase,
      'round_number', p_room.round_number,
      'scene_ids', to_jsonb(p_room.scene_ids),
      'finale_prompt_id', p_room.finale_prompt_id,
      'finale_card_ids', to_jsonb(p_room.finale_card_ids),
      'creator_role', p_room.creator_role,
      'joined_teacher', p_room.joined_teacher,
      'joined_student', p_room.joined_student,
      'ready_teacher', p_room.ready_teacher,
      'ready_student', p_room.ready_student,
      'timer_status', p_room.timer_status,
      'ends_at', p_room.ends_at,
      'paused_remaining_ms', p_room.paused_remaining_ms,
      'pause_reason', p_room.pause_reason,
      'score_teacher', p_room.score_teacher,
      'score_student', p_room.score_student,
      'calls_left_teacher', p_room.calls_left_teacher,
      'calls_left_student', p_room.calls_left_student,
      'clean_getaways_used', p_room.clean_getaways_used,
      'embargo_words', p_room.embargo_words,
      'inspection', p_room.inspection,
      'smoke_bomb', p_room.smoke_bomb,
      'powers', p_room.powers,
      'events', p_room.events,
      'expires_at', p_room.expires_at
    ),
    'cards', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', c.id,
            'room_code', c.room_code,
            'round_number', c.round_number,
            'owner_role', c.owner_role,
            'card_id', c.card_id,
            'phrase', c.phrase,
            'definition', c.definition,
            'example', c.example,
            'marked_smuggled', c.marked_smuggled,
            'seized', c.seized,
            'seized_by', c.seized_by,
            'customs_stamped', c.customs_stamped,
            'wiretapped', case when c.owner_role = p_viewer_role then false else c.wiretapped end,
            'revealed_at', c.revealed_at,
            'used_in_finale_by', c.used_in_finale_by
          )
          order by c.round_number asc, c.owner_role asc, c.card_id asc
        )
        from public.cb_round_cards c
        where c.room_code = p_room.code
          and (
            (
              p_room.phase not in ('lobby', 'passport')
              and c.owner_role = p_viewer_role
              and c.round_number <= p_room.round_number
            )
            or c.seized = true
            or c.revealed_at is not null
            or (
              p_room.phase not in ('lobby', 'passport')
              and c.wiretapped = true
              and c.round_number <= p_room.round_number
            )
          )
      ),
      '[]'::jsonb
    )
  );
$$;

create or replace function public.cb_advance_phase_internal(
  p_room public.cb_rooms,
  p_now timestamptz
)
returns public.cb_rooms
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.cb_rooms := p_room;
  v_next_round smallint;
  v_finale_ids uuid[];
begin
  if v_room.phase = 'passport' then
    update public.cb_rooms
    set phase = 'round',
        round_number = 1,
        timer_status = 'idle',
        ends_at = null,
        paused_remaining_ms = null,
        pause_reason = null,
        ready_teacher = false,
        ready_student = false,
        calls_left_teacher = 3,
        calls_left_student = 4,
        clean_getaways_used = 0,
        embargo_words = '[]'::jsonb,
        inspection = null,
        smoke_bomb = null,
        rev = rev + 1,
        expires_at = p_now + interval '12 hours'
    where code = v_room.code
    returning * into v_room;
    return v_room;
  end if;

  if v_room.phase = 'round_summary' then
    if v_room.round_number = 3 then
      update public.cb_rooms
      set phase = 'black_market',
          timer_status = 'running',
          ends_at = p_now + interval '180 seconds',
          paused_remaining_ms = null,
          pause_reason = null,
          ready_teacher = false,
          ready_student = false,
          inspection = null,
          smoke_bomb = null,
          rev = rev + 1,
          expires_at = p_now + interval '12 hours'
      where code = v_room.code
      returning * into v_room;
      return v_room;
    end if;

    if v_room.round_number = 5 then
      select coalesce(array_agg(c.id order by c.round_number, c.card_id), '{}')
      into v_finale_ids
      from public.cb_round_cards c
      where c.room_code = v_room.code
        and c.seized = true;

      if coalesce(array_length(v_finale_ids, 1), 0) = 0 then
        select coalesce(array_agg(sub.id), '{}')
        into v_finale_ids
        from (
          select c.id
          from public.cb_round_cards c
          where c.room_code = v_room.code
          order by c.marked_smuggled desc, c.round_number asc, c.card_id asc
          limit 4
        ) sub;

        update public.cb_round_cards
        set revealed_at = coalesce(revealed_at, p_now)
        where id = any(v_finale_ids);
      end if;

      update public.cb_rooms
      set phase = 'last_crossing',
          finale_card_ids = v_finale_ids,
          timer_status = 'running',
          ends_at = p_now + interval '540 seconds',
          paused_remaining_ms = null,
          pause_reason = null,
          ready_teacher = false,
          ready_student = false,
          inspection = null,
          smoke_bomb = null,
          rev = rev + 1,
          expires_at = p_now + interval '12 hours'
      where code = v_room.code
      returning * into v_room;
      return v_room;
    end if;

    v_next_round := v_room.round_number + 1;
    update public.cb_rooms
    set phase = 'round',
        round_number = v_next_round,
        timer_status = 'idle',
        ends_at = null,
        paused_remaining_ms = null,
        pause_reason = null,
        ready_teacher = false,
        ready_student = false,
        calls_left_teacher = 3,
        calls_left_student = 4,
        clean_getaways_used = 0,
        embargo_words = public.cb_embargo_for_round(v_room.embargo_sets, v_next_round),
        inspection = null,
        smoke_bomb = null,
        rev = rev + 1,
        expires_at = p_now + interval '12 hours'
    where code = v_room.code
    returning * into v_room;
    return v_room;
  end if;

  if v_room.phase = 'black_market' then
    update public.cb_rooms
    set phase = 'round',
        round_number = 4,
        timer_status = 'idle',
        ends_at = null,
        paused_remaining_ms = null,
        pause_reason = null,
        ready_teacher = false,
        ready_student = false,
        calls_left_teacher = 3,
        calls_left_student = 4,
        clean_getaways_used = 0,
        embargo_words = public.cb_embargo_for_round(v_room.embargo_sets, 4),
        inspection = null,
        smoke_bomb = null,
        rev = rev + 1,
        expires_at = p_now + interval '12 hours'
    where code = v_room.code
    returning * into v_room;
    return v_room;
  end if;

  if v_room.phase = 'last_crossing' then
    update public.cb_rooms
    set phase = 'debrief',
        timer_status = 'idle',
        ends_at = null,
        paused_remaining_ms = null,
        pause_reason = null,
        ready_teacher = false,
        ready_student = false,
        inspection = null,
        smoke_bomb = null,
        rev = rev + 1,
        expires_at = p_now + interval '12 hours'
    where code = v_room.code
    returning * into v_room;
    return v_room;
  end if;

  return v_room;
end;
$$;

-- ---------------------------------------------------------------------------
-- Public RPC functions (granted strictly to `authenticated`)
-- ---------------------------------------------------------------------------

create or replace function public.cb_server_now()
returns timestamptz
language sql
stable
security definer
set search_path = public
as $$
  select now();
$$;

create or replace function public.cb_create_room(
  p_code text,
  p_creator_role text,
  p_scene_ids text[],
  p_embargo_sets jsonb,
  p_finale_prompt_id text,
  p_cards jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;

  if p_creator_role not in ('teacher', 'student') then
    raise exception 'INVALID_ACTION';
  end if;

  if coalesce(array_length(p_scene_ids, 1), 0) <> 5 then
    raise exception 'INVALID_ACTION';
  end if;

  -- Lazy cleanup of expired rooms (no cron required).
  delete from public.cb_rooms where expires_at <= v_now;

  insert into public.cb_rooms (
    code,
    rev,
    phase,
    round_number,
    scene_ids,
    embargo_sets,
    finale_prompt_id,
    creator_role,
    teacher_uid,
    student_uid,
    joined_teacher,
    joined_student,
    expires_at
  )
  values (
    v_code,
    1,
    'lobby',
    1,
    p_scene_ids,
    p_embargo_sets,
    p_finale_prompt_id,
    p_creator_role,
    case when p_creator_role = 'teacher' then v_uid else null end,
    case when p_creator_role = 'student' then v_uid else null end,
    p_creator_role = 'teacher',
    p_creator_role = 'student',
    v_now + interval '12 hours'
  )
  returning * into v_room;

  insert into public.cb_round_cards (
    room_code,
    round_number,
    owner_role,
    card_id,
    phrase,
    definition,
    example
  )
  select
    v_code,
    (elem ->> 'roundNumber')::smallint,
    elem ->> 'ownerRole',
    elem ->> 'cardId',
    elem ->> 'phrase',
    elem ->> 'definition',
    elem ->> 'example'
  from jsonb_array_elements(p_cards) as elem;

  return public.cb_build_snapshot(v_room, p_creator_role);
end;
$$;

create or replace function public.cb_join_room(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_joined_role text;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select * into v_room
  from public.cb_rooms
  where code = v_code
  for update;

  if not found then
    raise exception 'NOT_FOUND';
  end if;

  if v_room.expires_at <= v_now then
    delete from public.cb_rooms where code = v_code;
    raise exception 'EXPIRED';
  end if;

  -- Idempotent rejoin if this anonymous user already occupies a seat.
  if v_room.teacher_uid = v_uid then
    return public.cb_build_snapshot(v_room, 'teacher');
  end if;
  if v_room.student_uid = v_uid then
    return public.cb_build_snapshot(v_room, 'student');
  end if;

  if v_room.phase <> 'lobby' or (v_room.joined_teacher and v_room.joined_student) then
    raise exception 'ROOM_FULL';
  end if;

  v_joined_role := public.cb_opposite_role(v_room.creator_role);

  update public.cb_rooms
  set teacher_uid = case when v_joined_role = 'teacher' then v_uid else teacher_uid end,
      student_uid = case when v_joined_role = 'student' then v_uid else student_uid end,
      joined_teacher = true,
      joined_student = true,
      phase = 'passport',
      timer_status = 'running',
      ends_at = v_now + interval '240 seconds',
      paused_remaining_ms = null,
      pause_reason = null,
      ready_teacher = false,
      ready_student = false,
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_joined_role);
end;
$$;

create or replace function public.cb_get_room(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
begin
  if v_uid is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select * into v_room
  from public.cb_rooms
  where code = v_code;

  if not found then
    return null;
  end if;

  if v_room.expires_at <= v_now then
    delete from public.cb_rooms where code = v_code;
    raise exception 'EXPIRED';
  end if;

  v_role := public.cb_actor_role(v_room, v_uid);
  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_set_ready(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_is_reading boolean;
  v_next_ready_teacher boolean;
  v_next_ready_student boolean;
  v_powers jsonb;
  v_buyer text;
  v_target_card_id uuid;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);
  v_is_reading := v_room.phase = 'round' and v_room.timer_status = 'idle';

  if not (
    v_room.phase in ('passport', 'round_summary', 'black_market')
    or v_is_reading
  ) then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  if (v_role = 'teacher' and v_room.ready_teacher)
     or (v_role = 'student' and v_room.ready_student) then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_next_ready_teacher := v_room.ready_teacher or v_role = 'teacher';
  v_next_ready_student := v_room.ready_student or v_role = 'student';

  if not (v_next_ready_teacher and v_next_ready_student) then
    update public.cb_rooms
    set ready_teacher = v_next_ready_teacher,
        ready_student = v_next_ready_student,
        rev = rev + 1,
        expires_at = v_now + interval '12 hours'
    where code = v_code
    returning * into v_room;
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  if v_is_reading then
    v_powers := v_room.powers;

    if v_room.round_number = 4 then
      foreach v_buyer in array array['teacher', 'student'] loop
        if (v_powers -> v_buyer ->> 'wiretap') = 'owned' then
          select c.id into v_target_card_id
          from public.cb_round_cards c
          where c.room_code = v_code
            and c.round_number = 4
            and c.owner_role = public.cb_opposite_role(v_buyer)
            and c.seized = false
            and c.wiretapped = false
          order by random()
          limit 1;

          if v_target_card_id is not null then
            update public.cb_round_cards
            set wiretapped = true
            where id = v_target_card_id;
          end if;

          v_powers := jsonb_set(v_powers, array[v_buyer, 'wiretap'], '"used"'::jsonb);
        end if;
      end loop;
    end if;

    update public.cb_rooms
    set ready_teacher = false,
        ready_student = false,
        timer_status = 'running',
        ends_at = v_now + interval '480 seconds',
        paused_remaining_ms = null,
        pause_reason = null,
        powers = v_powers,
        rev = rev + 1,
        expires_at = v_now + interval '12 hours'
    where code = v_code
    returning * into v_room;

    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_room := public.cb_advance_phase_internal(v_room, v_now);
  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_toggle_smuggled(
  p_code text,
  p_round_card_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_updated integer;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);

  if v_room.phase <> 'round' or v_room.inspection is not null then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  update public.cb_round_cards
  set marked_smuggled = not marked_smuggled
  where id = p_round_card_id
    and room_code = v_code
    and owner_role = v_role
    and round_number = v_room.round_number
    and seized = false;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  update public.cb_rooms
  set rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_call_inspection(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_calls_left smallint;
  v_remaining_ms integer;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);

  if v_room.phase <> 'round'
     or v_room.timer_status <> 'running'
     or v_room.inspection is not null then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_calls_left := case
    when v_role = 'teacher' then v_room.calls_left_teacher
    else v_room.calls_left_student
  end;

  if v_calls_left <= 0 then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_remaining_ms := greatest(
    0,
    floor(extract(epoch from (coalesce(v_room.ends_at, v_now) - v_now)) * 1000)::integer
  );

  update public.cb_rooms
  set timer_status = 'paused',
      ends_at = null,
      paused_remaining_ms = v_remaining_ms,
      pause_reason = 'inspection',
      calls_left_teacher = case when v_role = 'teacher' then calls_left_teacher - 1 else calls_left_teacher end,
      calls_left_student = case when v_role = 'student' then calls_left_student - 1 else calls_left_student end,
      inspection = jsonb_build_object(
        'caller', v_role,
        'target', public.cb_opposite_role(v_role),
        'stage', 'awaiting_verdict',
        'seizedCardId', null,
        'stampEndsAt', null
      ),
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_resolve_inspection(
  p_code text,
  p_verdict text,
  p_seized_card_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_caller text;
  v_multiplier integer;
  v_resume_ms integer;
  v_powers jsonb;
  v_card public.cb_round_cards;
  v_event jsonb;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);

  if p_verdict not in ('seized', 'clear') then
    raise exception 'INVALID_ACTION';
  end if;

  if v_room.phase <> 'round'
     or v_room.inspection is null
     or (v_room.inspection ->> 'stage') <> 'awaiting_verdict' then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  if (v_room.inspection ->> 'target') <> v_role then
    raise exception 'UNAUTHORIZED';
  end if;

  v_caller := v_room.inspection ->> 'caller';
  v_multiplier := case when v_room.round_number = 5 then 2 else 1 end;

  if p_verdict = 'clear' then
    v_resume_ms := greatest(0, coalesce(v_room.paused_remaining_ms, 0));

    if (v_room.powers -> v_caller ->> 'decoy') = 'owned' then
      v_powers := jsonb_set(v_room.powers, array[v_caller, 'decoy'], '"used"'::jsonb);
      v_event := jsonb_build_object(
        'id', v_code || '-r' || (v_room.rev + 1) || '-decoy',
        'roundNumber', v_room.round_number,
        'kind', 'decoy_saved',
        'actor', v_caller,
        'pointsDelta', 0,
        'label', 'Decoy absorbed false alarm'
      );

      update public.cb_rooms
      set timer_status = 'running',
          ends_at = v_now + make_interval(secs => v_resume_ms / 1000.0),
          paused_remaining_ms = null,
          pause_reason = null,
          inspection = null,
          powers = v_powers,
          events = events || jsonb_build_array(v_event),
          rev = rev + 1,
          expires_at = v_now + interval '12 hours'
      where code = v_code
      returning * into v_room;

      return public.cb_build_snapshot(v_room, v_role);
    end if;

    v_event := jsonb_build_object(
      'id', v_code || '-r' || (v_room.rev + 1) || '-false-alarm',
      'roundNumber', v_room.round_number,
      'kind', 'false_alarm',
      'actor', v_caller,
      'pointsDelta', -1 * v_multiplier,
      'label', 'False alarm'
    );

    update public.cb_rooms
    set score_teacher = case when v_caller = 'teacher' then greatest(0, score_teacher - v_multiplier) else score_teacher end,
        score_student = case when v_caller = 'student' then greatest(0, score_student - v_multiplier) else score_student end,
        timer_status = 'running',
        ends_at = v_now + make_interval(secs => v_resume_ms / 1000.0),
        paused_remaining_ms = null,
        pause_reason = null,
        inspection = null,
        events = events || jsonb_build_array(v_event),
        rev = rev + 1,
        expires_at = v_now + interval '12 hours'
    where code = v_code
    returning * into v_room;

    return public.cb_build_snapshot(v_room, v_role);
  end if;

  if p_seized_card_id is null then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  update public.cb_round_cards
  set seized = true,
      seized_by = v_caller,
      revealed_at = v_now
  where id = p_seized_card_id
    and room_code = v_code
    and owner_role = v_role
    and round_number = v_room.round_number
    and seized = false
  returning * into v_card;

  if not found then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_event := jsonb_build_object(
    'id', v_code || '-r' || (v_room.rev + 1) || '-seized',
    'roundNumber', v_room.round_number,
    'kind', 'seized',
    'actor', v_caller,
    'pointsDelta', 2 * v_multiplier,
    'label', v_card.phrase
  );

  update public.cb_rooms
  set score_teacher = case when v_caller = 'teacher' then score_teacher + (2 * v_multiplier) else score_teacher end,
      score_student = case when v_caller = 'student' then score_student + (2 * v_multiplier) else score_student end,
      inspection = jsonb_build_object(
        'caller', v_caller,
        'target', v_role,
        'stage', 'customs_stamp',
        'seizedCardId', v_card.id,
        'stampEndsAt', v_now + interval '20 seconds'
      ),
      events = events || jsonb_build_array(v_event),
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_resolve_customs_stamp(
  p_code text,
  p_approved boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_caller text;
  v_card_id uuid;
  v_phrase text;
  v_multiplier integer;
  v_resume_ms integer;
  v_events jsonb;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);
  if v_role <> 'teacher' then
    raise exception 'UNAUTHORIZED';
  end if;

  if v_room.phase <> 'round'
     or v_room.inspection is null
     or (v_room.inspection ->> 'stage') <> 'customs_stamp' then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_caller := v_room.inspection ->> 'caller';
  v_card_id := (v_room.inspection ->> 'seizedCardId')::uuid;
  v_multiplier := case when v_room.round_number = 5 then 2 else 1 end;
  v_resume_ms := greatest(0, coalesce(v_room.paused_remaining_ms, 0));
  v_events := v_room.events;

  if p_approved and v_card_id is not null then
    update public.cb_round_cards
    set customs_stamped = true
    where id = v_card_id
      and room_code = v_code
    returning phrase into v_phrase;

    if v_phrase is not null then
      v_events := v_events || jsonb_build_array(
        jsonb_build_object(
          'id', v_code || '-r' || (v_room.rev + 1) || '-stamp',
          'roundNumber', v_room.round_number,
          'kind', 'customs_stamp',
          'actor', v_caller,
          'pointsDelta', 1 * v_multiplier,
          'label', v_phrase
        )
      );
    end if;
  end if;

  update public.cb_rooms
  set score_teacher = case when p_approved and v_phrase is not null and v_caller = 'teacher' then score_teacher + v_multiplier else score_teacher end,
      score_student = case when p_approved and v_phrase is not null and v_caller = 'student' then score_student + v_multiplier else score_student end,
      timer_status = 'running',
      ends_at = v_now + make_interval(secs => v_resume_ms / 1000.0),
      paused_remaining_ms = null,
      pause_reason = null,
      inspection = null,
      events = v_events,
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_catch_embargo(
  p_code text,
  p_word text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_target text := lower(trim(p_word));
  v_idx integer := -1;
  v_matched_word text;
  v_multiplier integer;
  v_new_embargo jsonb;
  v_event jsonb;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);

  if v_room.phase <> 'round'
     or v_room.round_number < 3
     or v_room.timer_status <> 'running'
     or v_room.inspection is not null then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  select (ord - 1)::integer, elem ->> 'word'
  into v_idx, v_matched_word
  from jsonb_array_elements(v_room.embargo_words) with ordinality as t(elem, ord)
  where lower(elem ->> 'word') = v_target
    and (elem -> 'caughtBy') = 'null'::jsonb
  limit 1;

  if v_idx is null or v_idx < 0 then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_multiplier := case when v_room.round_number = 5 then 2 else 1 end;
  v_new_embargo := jsonb_set(
    v_room.embargo_words,
    array[v_idx::text, 'caughtBy'],
    to_jsonb(v_role)
  );
  v_event := jsonb_build_object(
    'id', v_code || '-r' || (v_room.rev + 1) || '-embargo-' || v_idx,
    'roundNumber', v_room.round_number,
    'kind', 'embargo',
    'actor', v_role,
    'pointsDelta', v_multiplier,
    'label', v_matched_word
  );

  update public.cb_rooms
  set score_teacher = case when v_role = 'teacher' then score_teacher + v_multiplier else score_teacher end,
      score_student = case when v_role = 'student' then score_student + v_multiplier else score_student end,
      embargo_words = v_new_embargo,
      events = events || jsonb_build_array(v_event),
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_award_clean_getaway(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_multiplier integer;
  v_event jsonb;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);
  if v_role <> 'teacher' then
    raise exception 'UNAUTHORIZED';
  end if;

  if v_room.phase <> 'round'
     or v_room.timer_status = 'idle'
     or v_room.clean_getaways_used >= 2 then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_multiplier := case when v_room.round_number = 5 then 2 else 1 end;
  v_event := jsonb_build_object(
    'id', v_code || '-r' || (v_room.rev + 1) || '-clean-getaway',
    'roundNumber', v_room.round_number,
    'kind', 'clean_getaway',
    'actor', 'student',
    'pointsDelta', v_multiplier,
    'label', 'Clean Getaway'
  );

  update public.cb_rooms
  set score_student = score_student + v_multiplier,
      clean_getaways_used = clean_getaways_used + 1,
      events = events || jsonb_build_array(v_event),
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_buy_power(
  p_code text,
  p_power text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_cost integer;
  v_score integer;
  v_event jsonb;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);

  if p_power not in ('wiretap', 'smoke_bomb', 'decoy') then
    raise exception 'INVALID_ACTION';
  end if;

  if v_room.phase <> 'black_market'
     or (v_room.powers -> v_role ->> p_power) <> 'none' then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_cost := case when p_power = 'wiretap' then 4 else 2 end;
  v_score := case when v_role = 'teacher' then v_room.score_teacher else v_room.score_student end;

  if v_score < v_cost then
    raise exception 'INSUFFICIENT_POINTS';
  end if;

  v_event := jsonb_build_object(
    'id', v_code || '-r' || (v_room.rev + 1) || '-power-' || p_power,
    'roundNumber', v_room.round_number,
    'kind', 'power_bought',
    'actor', v_role,
    'pointsDelta', -v_cost,
    'label', p_power
  );

  update public.cb_rooms
  set score_teacher = case when v_role = 'teacher' then score_teacher - v_cost else score_teacher end,
      score_student = case when v_role = 'student' then score_student - v_cost else score_student end,
      powers = jsonb_set(powers, array[v_role, p_power], '"owned"'::jsonb),
      events = events || jsonb_build_array(v_event),
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_use_smoke_bomb(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_event jsonb;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);

  if v_room.phase <> 'round'
     or v_room.round_number < 4
     or v_room.timer_status <> 'running'
     or v_room.inspection is not null
     or (v_room.powers -> v_role ->> 'smoke_bomb') <> 'owned' then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_event := jsonb_build_object(
    'id', v_code || '-r' || (v_room.rev + 1) || '-smoke-bomb',
    'roundNumber', v_room.round_number,
    'kind', 'smoke_bomb',
    'actor', v_role,
    'pointsDelta', 0,
    'label', 'Smoke Bomb deployed'
  );

  update public.cb_rooms
  set powers = jsonb_set(powers, array[v_role, 'smoke_bomb'], '"used"'::jsonb),
      smoke_bomb = jsonb_build_object(
        'activatedBy', v_role,
        'endsAt', v_now + interval '30 seconds'
      ),
      events = events || jsonb_build_array(v_event),
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_pause_room(
  p_code text,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_remaining_ms integer;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);

  if p_reason not in ('manual', 'disconnect') then
    raise exception 'INVALID_ACTION';
  end if;

  if v_room.phase not in ('passport', 'round', 'black_market', 'last_crossing')
     or v_room.timer_status <> 'running'
     or v_room.inspection is not null then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_remaining_ms := greatest(
    0,
    floor(extract(epoch from (coalesce(v_room.ends_at, v_now) - v_now)) * 1000)::integer
  );

  update public.cb_rooms
  set timer_status = 'paused',
      ends_at = null,
      paused_remaining_ms = v_remaining_ms,
      pause_reason = p_reason,
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_resume_room(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_resume_ms integer;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);

  if v_room.timer_status <> 'paused'
     or v_room.pause_reason = 'inspection'
     or v_room.inspection is not null then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_resume_ms := greatest(0, coalesce(v_room.paused_remaining_ms, 0));

  update public.cb_rooms
  set timer_status = 'running',
      ends_at = v_now + make_interval(secs => v_resume_ms / 1000.0),
      paused_remaining_ms = null,
      pause_reason = null,
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_add_time(
  p_code text,
  p_seconds integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_clamped integer;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);

  if v_room.timer_status not in ('running', 'paused')
     or v_room.inspection is not null then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_clamped := least(600, greatest(1, p_seconds));

  if v_room.timer_status = 'running' then
    update public.cb_rooms
    set ends_at = greatest(v_now, coalesce(ends_at, v_now)) + make_interval(secs => v_clamped),
        rev = rev + 1,
        expires_at = v_now + interval '12 hours'
    where code = v_code
    returning * into v_room;
  else
    update public.cb_rooms
    set paused_remaining_ms = greatest(0, coalesce(paused_remaining_ms, 0)) + (v_clamped * 1000),
        rev = rev + 1,
        expires_at = v_now + interval '12 hours'
    where code = v_code
    returning * into v_room;
  end if;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_end_round(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_multiplier integer;
  v_reward integer;
  v_teacher_gain integer := 0;
  v_student_gain integer := 0;
  v_new_events jsonb := '[]'::jsonb;
  v_card record;
  v_idx integer := 0;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);

  if v_room.phase <> 'round'
     or v_room.timer_status = 'idle'
     or v_room.inspection is not null then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_multiplier := case when v_room.round_number = 5 then 2 else 1 end;
  v_reward := 2 * v_multiplier;

  for v_card in
    update public.cb_round_cards
    set revealed_at = v_now
    where room_code = v_code
      and round_number = v_room.round_number
      and marked_smuggled = true
      and seized = false
    returning owner_role, phrase
  loop
    if v_card.owner_role = 'teacher' then
      v_teacher_gain := v_teacher_gain + v_reward;
    else
      v_student_gain := v_student_gain + v_reward;
    end if;

    v_new_events := v_new_events || jsonb_build_array(
      jsonb_build_object(
        'id', v_code || '-r' || (v_room.rev + 1) || '-smuggled-' || v_idx,
        'roundNumber', v_room.round_number,
        'kind', 'smuggled',
        'actor', v_card.owner_role,
        'pointsDelta', v_reward,
        'label', v_card.phrase
      )
    );
    v_idx := v_idx + 1;
  end loop;

  update public.cb_rooms
  set phase = 'round_summary',
      timer_status = 'idle',
      ends_at = null,
      paused_remaining_ms = null,
      pause_reason = null,
      ready_teacher = false,
      ready_student = false,
      smoke_bomb = null,
      score_teacher = score_teacher + v_teacher_gain,
      score_student = score_student + v_student_gain,
      events = events || v_new_events,
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_reveal_disputed_card(
  p_code text,
  p_round_card_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_updated integer;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);
  if v_role <> 'teacher' then
    raise exception 'UNAUTHORIZED';
  end if;

  if v_room.phase <> 'round_summary' then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  update public.cb_round_cards
  set revealed_at = v_now
  where id = p_round_card_id
    and room_code = v_code
    and round_number = v_room.round_number
    and revealed_at is null;

  get diagnostics v_updated = row_count;
  if v_updated = 0 then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  update public.cb_rooms
  set rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_advance_phase(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);
  v_room := public.cb_advance_phase_internal(v_room, v_now);

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

create or replace function public.cb_mark_finale_item(
  p_code text,
  p_round_card_id uuid,
  p_used_by text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_now timestamptz := now();
  v_code text := upper(trim(p_code));
  v_room public.cb_rooms;
  v_role text;
  v_phrase text;
  v_remaining_unused integer;
  v_events jsonb;
  v_bonus integer := 0;
begin
  select * into v_room from public.cb_rooms where code = v_code for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_room.expires_at <= v_now then raise exception 'EXPIRED'; end if;

  v_role := public.cb_actor_role(v_room, v_uid);
  if v_role <> 'teacher' then
    raise exception 'UNAUTHORIZED';
  end if;

  if p_used_by not in ('teacher', 'student') then
    raise exception 'INVALID_ACTION';
  end if;

  if v_room.phase <> 'last_crossing'
     or not (p_round_card_id = any(v_room.finale_card_ids)) then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  update public.cb_round_cards
  set used_in_finale_by = p_used_by
  where id = p_round_card_id
    and room_code = v_code
    and used_in_finale_by is null
  returning phrase into v_phrase;

  if v_phrase is null then
    return public.cb_build_snapshot(v_room, v_role);
  end if;

  v_events := v_room.events || jsonb_build_array(
    jsonb_build_object(
      'id', v_code || '-r' || (v_room.rev + 1) || '-finale-item',
      'roundNumber', v_room.round_number,
      'kind', 'finale_item',
      'actor', p_used_by,
      'pointsDelta', 1,
      'label', v_phrase
    )
  );

  select count(*)
  into v_remaining_unused
  from public.cb_round_cards
  where id = any(v_room.finale_card_ids)
    and used_in_finale_by is null;

  if v_remaining_unused = 0 and coalesce(array_length(v_room.finale_card_ids, 1), 0) > 0 then
    v_bonus := 3;
    v_events := v_events || jsonb_build_array(
      jsonb_build_object(
        'id', v_code || '-r' || (v_room.rev + 1) || '-border-breached',
        'roundNumber', v_room.round_number,
        'kind', 'border_breached',
        'actor', 'both',
        'pointsDelta', 3,
        'label', 'Border Breached'
      )
    );
  end if;

  update public.cb_rooms
  set score_teacher = score_teacher + (case when p_used_by = 'teacher' then 1 else 0 end) + v_bonus,
      score_student = score_student + (case when p_used_by = 'student' then 1 else 0 end) + v_bonus,
      events = v_events,
      rev = rev + 1,
      expires_at = v_now + interval '12 hours'
  where code = v_code
  returning * into v_room;

  return public.cb_build_snapshot(v_room, v_role);
end;
$$;

-- ---------------------------------------------------------------------------
-- Function execution grants (authenticated only; private helpers revoked)
-- ---------------------------------------------------------------------------

revoke all on function public.cb_actor_role(public.cb_rooms, uuid) from public, anon, authenticated;
revoke all on function public.cb_opposite_role(text) from public, anon, authenticated;
revoke all on function public.cb_embargo_for_round(jsonb, smallint) from public, anon, authenticated;
revoke all on function public.cb_build_snapshot(public.cb_rooms, text) from public, anon, authenticated;
revoke all on function public.cb_advance_phase_internal(public.cb_rooms, timestamptz) from public, anon, authenticated;

revoke all on function public.cb_server_now() from public, anon;
revoke all on function public.cb_create_room(text, text, text[], jsonb, text, jsonb) from public, anon;
revoke all on function public.cb_join_room(text) from public, anon;
revoke all on function public.cb_get_room(text) from public, anon;
revoke all on function public.cb_set_ready(text) from public, anon;
revoke all on function public.cb_toggle_smuggled(text, uuid) from public, anon;
revoke all on function public.cb_call_inspection(text) from public, anon;
revoke all on function public.cb_resolve_inspection(text, text, uuid) from public, anon;
revoke all on function public.cb_resolve_customs_stamp(text, boolean) from public, anon;
revoke all on function public.cb_catch_embargo(text, text) from public, anon;
revoke all on function public.cb_award_clean_getaway(text) from public, anon;
revoke all on function public.cb_buy_power(text, text) from public, anon;
revoke all on function public.cb_use_smoke_bomb(text) from public, anon;
revoke all on function public.cb_pause_room(text, text) from public, anon;
revoke all on function public.cb_resume_room(text) from public, anon;
revoke all on function public.cb_add_time(text, integer) from public, anon;
revoke all on function public.cb_end_round(text) from public, anon;
revoke all on function public.cb_reveal_disputed_card(text, uuid) from public, anon;
revoke all on function public.cb_advance_phase(text) from public, anon;
revoke all on function public.cb_mark_finale_item(text, uuid, text) from public, anon;

grant execute on function public.cb_server_now() to authenticated;
grant execute on function public.cb_create_room(text, text, text[], jsonb, text, jsonb) to authenticated;
grant execute on function public.cb_join_room(text) to authenticated;
grant execute on function public.cb_get_room(text) to authenticated;
grant execute on function public.cb_set_ready(text) to authenticated;
grant execute on function public.cb_toggle_smuggled(text, uuid) to authenticated;
grant execute on function public.cb_call_inspection(text) to authenticated;
grant execute on function public.cb_resolve_inspection(text, text, uuid) to authenticated;
grant execute on function public.cb_resolve_customs_stamp(text, boolean) to authenticated;
grant execute on function public.cb_catch_embargo(text, text) to authenticated;
grant execute on function public.cb_award_clean_getaway(text) to authenticated;
grant execute on function public.cb_buy_power(text, text) to authenticated;
grant execute on function public.cb_use_smoke_bomb(text) to authenticated;
grant execute on function public.cb_pause_room(text, text) to authenticated;
grant execute on function public.cb_resume_room(text) to authenticated;
grant execute on function public.cb_add_time(text, integer) to authenticated;
grant execute on function public.cb_end_round(text) to authenticated;
grant execute on function public.cb_reveal_disputed_card(text, uuid) to authenticated;
grant execute on function public.cb_advance_phase(text) to authenticated;
grant execute on function public.cb_mark_finale_item(text, uuid, text) to authenticated;
