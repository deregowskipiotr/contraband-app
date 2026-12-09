-- CONTRABAND: Manual SQL Smoke & RLS Isolation Script
-- Run inside a rolled-back transaction in the Supabase SQL Editor after applying
-- 0001_cb_schema_and_rls.sql and 0002_cb_rpc_functions.sql.

begin;

-- Simulate two anonymous authenticated users (Teacher and Student) + one Outsider.
-- Teacher UID: 11111111-1111-1111-1111-111111111111
-- Student UID: 22222222-2222-2222-2222-222222222222
-- Outsider UID: 33333333-3333-3333-3333-333333333333

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","is_anonymous":true}',
  true
);

-- 1. Teacher creates room SMOKE-01.
-- Expected: phase = 'lobby', rev = 1, cards = [] (no cards visible before Round 1).
select public.cb_create_room(
  'SMOKE-01',
  'teacher',
  array['lost-property-office','emergency-town-meeting','apology-hotline','delayed-train-strangers','professional-best-friend'],
  '[["very","good","thing"],["really","nice","stuff"],["actually","big","bad"]]'::jsonb,
  'llama-keys',
  '[
    {"roundNumber":1,"ownerRole":"teacher","cardId":"tea-1","phrase":"on the fence","definition":"undecided","example":"I am on the fence."},
    {"roundNumber":1,"ownerRole":"teacher","cardId":"tea-2","phrase":"slippery slope","definition":"risky chain","example":"It is a slippery slope."},
    {"roundNumber":1,"ownerRole":"student","cardId":"stu-1","phrase":"the thing is","definition":"main point","example":"The thing is, we are late."},
    {"roundNumber":1,"ownerRole":"student","cardId":"stu-2","phrase":"to be fair","definition":"balanced view","example":"To be fair, it rained."},
    {"roundNumber":4,"ownerRole":"teacher","cardId":"tea-4","phrase":"by and large","definition":"mostly","example":"By and large, it works."}
  ]'::jsonb
);

-- 2. Switch to Student and join SMOKE-01.
-- Expected: role = 'student', phase = 'passport', timer_status = 'running'.
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","is_anonymous":true}',
  true
);
select public.cb_join_room('SMOKE-01');

-- 3. Both ready in Passport -> Round 1 reading (cards now visible ONLY to their owners).
select public.cb_set_ready('SMOKE-01');

select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","is_anonymous":true}',
  true
);
select public.cb_set_ready('SMOKE-01');

-- 4. RLS Isolation Check as Student:
-- Expected: returns ONLY 2 rows (both owner_role = 'student', round_number = 1).
-- Teacher's R1 cards and future R4 cards MUST NOT appear.
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","is_anonymous":true}',
  true
);
select owner_role, round_number, phrase from public.cb_round_cards where room_code = 'SMOKE-01';

-- 5. RLS Isolation Check as Outsider:
-- Expected: 0 rows from cb_rooms AND 0 rows from cb_round_cards.
select set_config(
  'request.jwt.claims',
  '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated","is_anonymous":true}',
  true
);
select count(*) as outsider_rooms from public.cb_rooms where code = 'SMOKE-01';
select count(*) as outsider_cards from public.cb_round_cards where room_code = 'SMOKE-01';

-- 6. Start Round 1 clock, Student calls inspection, Teacher confirms Seized + approves Stamp.
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","is_anonymous":true}',
  true
);
select public.cb_set_ready('SMOKE-01');

select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","is_anonymous":true}',
  true
);
select public.cb_set_ready('SMOKE-01');

-- Student calls inspection (calls_left_student: 4 -> 3, timer paused).
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","is_anonymous":true}',
  true
);
select public.cb_call_inspection('SMOKE-01');

-- Teacher confirms seizure on tea-1 -> Student gets +2 and card becomes visible to Student.
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","is_anonymous":true}',
  true
);
select public.cb_resolve_inspection(
  'SMOKE-01',
  'seized',
  (select id from public.cb_round_cards where room_code = 'SMOKE-01' and card_id = 'tea-1')
);

-- Teacher approves Customs Stamp -> Student gets +1 (total 3), round timer resumes.
select public.cb_resolve_customs_stamp('SMOKE-01', true);

-- Verify Student now sees their 2 own cards + the 1 seized Teacher card (3 rows total).
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","is_anonymous":true}',
  true
);
select owner_role, card_id, seized, customs_stamped
from public.cb_round_cards
where room_code = 'SMOKE-01'
order by owner_role, card_id;

-- Expected unauthorized test (uncomment to verify exception):
-- select public.cb_award_clean_getaway('SMOKE-01'); -- raises UNAUTHORIZED as Student

rollback;
