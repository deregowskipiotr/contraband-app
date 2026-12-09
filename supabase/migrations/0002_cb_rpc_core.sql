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
        embargo_words = public.cb_embargo_for_round(v_room.embargo_sets, 4::smallint),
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

