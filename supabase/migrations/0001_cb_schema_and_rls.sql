-- CONTRABAND: The Conversation Heist
-- Migration 0001: cb_* tables, indexes, strict RLS policies, and Realtime publication.
-- Safe to run alongside Hearsay in the same Supabase project (all objects are cb_-prefixed).

create table if not exists public.cb_rooms (
  code text primary key,
  rev integer not null default 1 check (rev >= 1),
  phase text not null check (
    phase in (
      'lobby',
      'passport',
      'round',
      'round_summary',
      'black_market',
      'last_crossing',
      'debrief'
    )
  ),
  round_number smallint not null default 1 check (round_number between 1 and 5),
  scene_ids text[] not null check (array_length(scene_ids, 1) = 5),
  embargo_sets jsonb not null,
  finale_prompt_id text not null,
  finale_card_ids uuid[] not null default '{}',
  creator_role text not null check (creator_role in ('teacher', 'student')),
  teacher_uid uuid,
  student_uid uuid,
  joined_teacher boolean not null default false,
  joined_student boolean not null default false,
  ready_teacher boolean not null default false,
  ready_student boolean not null default false,
  timer_status text not null default 'idle' check (
    timer_status in ('idle', 'running', 'paused')
  ),
  ends_at timestamptz,
  paused_remaining_ms integer check (
    paused_remaining_ms is null or paused_remaining_ms >= 0
  ),
  pause_reason text check (
    pause_reason is null or pause_reason in ('manual', 'disconnect', 'inspection')
  ),
  score_teacher integer not null default 0 check (score_teacher >= 0),
  score_student integer not null default 0 check (score_student >= 0),
  calls_left_teacher smallint not null default 3 check (calls_left_teacher >= 0),
  calls_left_student smallint not null default 4 check (calls_left_student >= 0),
  clean_getaways_used smallint not null default 0 check (clean_getaways_used between 0 and 2),
  embargo_words jsonb not null default '[]'::jsonb,
  inspection jsonb,
  smoke_bomb jsonb,
  powers jsonb not null default '{"teacher":{"wiretap":"none","smoke_bomb":"none","decoy":"none"},"student":{"wiretap":"none","smoke_bomb":"none","decoy":"none"}}'::jsonb,
  events jsonb not null default '[]'::jsonb,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists cb_rooms_expires_at_idx
  on public.cb_rooms (expires_at);

create table if not exists public.cb_round_cards (
  id uuid primary key default gen_random_uuid(),
  room_code text not null references public.cb_rooms(code) on delete cascade,
  round_number smallint not null check (round_number between 1 and 5),
  owner_role text not null check (owner_role in ('teacher', 'student')),
  card_id text not null,
  phrase text not null,
  definition text not null,
  example text not null,
  marked_smuggled boolean not null default false,
  seized boolean not null default false,
  seized_by text check (seized_by is null or seized_by in ('teacher', 'student')),
  customs_stamped boolean not null default false,
  wiretapped boolean not null default false,
  revealed_at timestamptz,
  used_in_finale_by text check (
    used_in_finale_by is null or used_in_finale_by in ('teacher', 'student')
  )
);

create index if not exists cb_round_cards_room_round_role_idx
  on public.cb_round_cards (room_code, round_number, owner_role);

-- Lock down direct table privileges: all writes go exclusively through SECURITY DEFINER RPCs.
-- Note: Supabase Anonymous Sign-Ins authenticate as the `authenticated` Postgres role with a real `auth.uid()`.
revoke all on table public.cb_rooms from public, anon, authenticated;
revoke all on table public.cb_round_cards from public, anon, authenticated;

grant select on table public.cb_rooms to authenticated;
grant select on table public.cb_round_cards to authenticated;

alter table public.cb_rooms enable row level security;
alter table public.cb_round_cards enable row level security;

drop policy if exists cb_rooms_select_member on public.cb_rooms;
create policy cb_rooms_select_member
  on public.cb_rooms
  for select
  to authenticated
  using (
    auth.uid() = teacher_uid
    or auth.uid() = student_uid
  );

drop policy if exists cb_round_cards_select_authorized on public.cb_round_cards;
create policy cb_round_cards_select_authorized
  on public.cb_round_cards
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.cb_rooms r
      where r.code = cb_round_cards.room_code
        and (
          (
            r.phase not in ('lobby', 'passport')
            and cb_round_cards.round_number <= r.round_number
            and (
              (cb_round_cards.owner_role = 'teacher' and r.teacher_uid = auth.uid())
              or (cb_round_cards.owner_role = 'student' and r.student_uid = auth.uid())
            )
          )
          or (
            (r.teacher_uid = auth.uid() or r.student_uid = auth.uid())
            and (
              cb_round_cards.seized = true
              or cb_round_cards.revealed_at is not null
              or (
                r.phase not in ('lobby', 'passport')
                and cb_round_cards.wiretapped = true
                and cb_round_cards.round_number <= r.round_number
              )
            )
          )
        )
    )
  );

-- Enable Realtime streaming for both tables (idempotent).
do $$
begin
  alter publication supabase_realtime add table public.cb_rooms;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.cb_round_cards;
exception
  when duplicate_object then null;
end $$;
