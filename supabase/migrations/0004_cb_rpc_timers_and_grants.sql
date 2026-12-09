-- CONTRABAND: Migration 0004 (Timers, Round End, Finale RPCs & Function Grants)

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

