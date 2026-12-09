# CONTRABAND — Supabase Backend Setup & Security Guide

All database tables, indexes, RLS policies, Realtime channels, and RPC functions for CONTRABAND are prefixed with `cb_` so they coexist cleanly with Hearsay in the same Supabase project with zero naming collisions.

---

## 1. Enable Anonymous Sign-Ins

CONTRABAND uses Supabase Anonymous Sign-Ins so each browser gets a real cryptographic `auth.uid()` without requiring email or password sign-up.

1. Open your Supabase project dashboard.
2. Go to **Authentication -> Sign In / Providers** (or **Authentication -> Settings** depending on dashboard version).
3. Enable **Allow anonymous sign-ins**.
4. Save changes.

> **Important:** Anonymous users receive the Postgres `authenticated` role with a real `auth.uid()` and JWT claim `is_anonymous: true`. They do **not** run as `anon`. All `cb_*` RLS policies and RPC grants target `authenticated` only.

---

## 2. Apply Migrations

Run the four migration files in order inside the **Supabase SQL Editor** (each is under 18 KB so it runs cleanly without dashboard query truncation):

1. `supabase/migrations/0001_cb_schema_and_rls.sql`
2. `supabase/migrations/0002_cb_rpc_core.sql`
3. `supabase/migrations/0003_cb_rpc_gameplay.sql`
4. `supabase/migrations/0004_cb_rpc_timers_and_grants.sql`

Both migrations are idempotent for tables/indexes/policies/functions and add `public.cb_rooms` and `public.cb_round_cards` to the `supabase_realtime` publication.

---

## 3. Run the SQL Smoke & RLS Isolation Check

Open `supabase/tests/smoke.sql` in the SQL Editor and run it. It runs inside `begin; ... rollback;` so it leaves zero leftover rows and verifies:

- Room creation, join, and Passport Control -> Round 1 transitions.
- **RLS Isolation:** A Student JWT querying `public.cb_round_cards` directly receives only their own Round 1 cards (zero Teacher cards, zero future-round cards).
- **Outsider Isolation:** A third JWT receives 0 rows from both `cb_rooms` and `cb_round_cards`.
- Seizure reveal (+2) and Customs Stamp (+1) flow.

---

## 4. Configure Local Environment

Create `.env.local` in the repository root (never commit secrets):

```env
VITE_ROOM_BACKEND=supabase
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-project-anon-or-publishable-key>
```

To switch back to the local multi-tab adapter during development, set `VITE_ROOM_BACKEND=local` (or omit it).

---

## 5. Security Model

- **Real player identity:** Every browser signs in anonymously (`supabase.auth.signInAnonymously()`) before any RPC or Realtime subscription. `cb_rooms` binds `teacher_uid` and `student_uid` to those `auth.uid()` values.
- **Zero direct writes:** Direct `INSERT`, `UPDATE`, and `DELETE` privileges on `cb_rooms` and `cb_round_cards` are revoked from `public`, `anon`, and `authenticated`. All state transitions run through `SECURITY DEFINER` `cb_*` RPC functions that lock the room row (`SELECT ... FOR UPDATE`), verify `auth.uid()` against the required role, and enforce every state-machine guard.
- **Strict RLS secrecy:**
  - `cb_rooms` is selectable only by `teacher_uid` or `student_uid`.
  - `cb_round_cards` is selectable only when:
    1. The row belongs to the caller's role AND the game has reached that round (`phase not in ('lobby', 'passport')` and `round_number <= room.round_number`), OR
    2. The caller is a room member AND (`seized = true` OR `revealed_at is not null` OR `wiretapped = true` in an active/past round).
  - Because `cb_build_snapshot` masks `wiretapped = false` when returning a card to its own holder, a player cannot tell which of their own cards was wiretapped.
  - Because `cb_create_room` deals all 28 cards directly into `cb_round_cards` and `cb_rooms.embargo_sets` is excluded from `cb_build_snapshot`, future rounds' cards and embargo words stay hidden until each round opens.
- **Known limitation:** Because anonymous sessions live in browser storage, clearing site storage or switching browsers creates a new anonymous `auth.uid()` that cannot reclaim a previously joined seat in an in-progress room. Reloading the same browser tab preserves the session cleanly.

---

## 6. Parity Checklist (`roomMachine.ts` vs `0002_cb_rpc_functions.sql`)

| Transition / Rule | `roomMachine.ts` | `0002_cb_rpc_functions.sql` | Parity |
| --- | --- | --- | --- |
| Create room (`creatorRole` Teacher or Student) | `createRoomState` | `cb_create_room` (lazy expired cleanup + 28 dealt cards) | Verified |
| Join room (opposite role, starts 4:00 Passport) | `joinRoomState` | `cb_join_room` (with idempotent rejoin for same `auth.uid()`) | Verified |
| Ready in Passport / Round reading / Summary / Black Market | `applyRoomAction('ready')` | `cb_set_ready` (activates R4 Wiretap on transition to running) | Verified |
| Toggle private smuggled flag | `applyRoomAction('toggleSmuggled')` | `cb_toggle_smuggled` (owner + active round + unseized only) | Verified |
| Call Inspection (Teacher 3 / Student 4 calls, pauses round) | `applyRoomAction('callInspection')` | `cb_call_inspection` | Verified |
| Resolve Inspection (`clear` with Decoy or `-1*m`; `seized` `+2*m` + 20s stamp) | `applyRoomAction('resolveInspection')` | `cb_resolve_inspection` (enforces `target = actor`) | Verified |
| Resolve Customs Stamp (`+1*m` if approved, resumes round) | `applyRoomAction('resolveCustomsStamp')` | `cb_resolve_customs_stamp` (Teacher only) | Verified |
| Catch Embargo word (R3-R5, once per word, `+1*m`) | `applyRoomAction('catchEmbargo')` | `cb_catch_embargo` | Verified |
| Clean Getaway (max 2/round, `+1*m` to Student) | `applyRoomAction('awardCleanGetaway')` | `cb_award_clean_getaway` (Teacher only) | Verified |
| Buy Black Market power (`wiretap: 4`, `smoke_bomb: 2`, `decoy: 2`) | `applyRoomAction('buyPower')` | `cb_buy_power` (`INSUFFICIENT_POINTS` when short) | Verified |
| Deploy Smoke Bomb (R4-R5, 30s window) | `applyRoomAction('useSmokeBomb')` | `cb_use_smoke_bomb` | Verified |
| Pause / Resume / Add Time (`1..600`s clamp) | `pause`, `resume`, `addTime` | `cb_pause_room`, `cb_resume_room`, `cb_add_time` | Verified |
| End Round (reveals & scores uncaught smuggled cards `+2*m`) | `applyRoomAction('endRound')` | `cb_end_round` | Verified |
| Reveal disputed card in Round Summary | `applyRoomAction('revealDisputedCard')` | `cb_reveal_disputed_card` (Teacher only) | Verified |
| Advance phase (including 0-seized-cards fallback in Last Crossing) | `applyRoomAction('advancePhase')` | `cb_advance_phase` / `cb_advance_phase_internal` | Verified |
| Mark Last Crossing item (`+1` speaker, `+3` both on Border Breached) | `applyRoomAction('markFinaleItem')` | `cb_mark_finale_item` (Teacher only) | Verified |
| Card visibility & `wiretapped` masking for owner | `filterVisibleCards` | RLS `cb_round_cards_select_authorized` + `cb_build_snapshot` | Verified |
| Monotonic `rev` + `expires_at = now() + 12h` on every change | `commitState` | Every mutating `cb_*` RPC | Verified |
