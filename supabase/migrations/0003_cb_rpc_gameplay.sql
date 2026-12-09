-- CONTRABAND: Migration 0003 (Gameplay, Inspection, Embargo & Black Market RPCs)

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
    and (elem ->> 'caughtBy') is null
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

