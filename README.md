# CONTRABAND: The Conversation Heist

A two-player live English conversation game built for 1-on-1 B1-B2 lessons. Both the **Teacher** (native speaker) and **Student** (B1-B2 learner) smuggle secret target phrases into absurd role-play conversations while listening closely to catch each other's contraband. Seized phrases collect into a shared **Seized Goods** vocabulary list reused during the cooperative finale.

## Tech Stack

- **Frontend:** React 19, TypeScript 6 (`strict`), Vite 8, Tailwind CSS v4, Zustand, Radix UI, Motion (`motion/react`), Nucleo Glass (`nucleo-glass`), local `@fontsource-variable/merriweather` & `@fontsource-variable/manrope`.
- **Backend:** Local multi-tab adapter (`localStorage` + `BroadcastChannel`, default) or Supabase (`Anonymous Sign-Ins`, `cb_*` tables, strict Postgres RLS, atomic `SECURITY DEFINER` RPCs, Realtime + Presence).
- **Testing:** Vitest.

## Getting Started

```bash
npm install
npm run dev
```

### Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check (`tsc -b`) and build production bundle |
| `npm run lint` | Run ESLint across the repository |
| `npm test` | Run Vitest unit tests (`vitest run`) |
| `npm run preview` | Preview the production build locally |

## Environment Variables

Create `.env.local` in the repository root (already gitignored):

```env
# Use 'local' for zero-setup two-tab testing, or 'supabase' for real two-device sessions
VITE_ROOM_BACKEND=supabase
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-project-anon-or-publishable-key>
```

If `VITE_ROOM_BACKEND` is omitted, the app defaults to the `local` adapter.

## Supabase Setup (Safe to Share with Hearsay)

All tables, indexes, RLS policies, Realtime channels, and RPC functions use the `cb_` prefix (`cb_rooms`, `cb_round_cards`, `cb_create_room`, etc.) so they coexist safely in an existing Supabase project.

1. In Supabase Dashboard -> **Authentication -> Sign In / Providers**, enable **Anonymous Sign-Ins**.
2. Run these four migration files in order in the SQL Editor:
   - [0001_cb_schema_and_rls.sql](supabase/migrations/0001_cb_schema_and_rls.sql)
   - [0002_cb_rpc_core.sql](supabase/migrations/0002_cb_rpc_core.sql)
   - [0003_cb_rpc_gameplay.sql](supabase/migrations/0003_cb_rpc_gameplay.sql)
   - [0004_cb_rpc_timers_and_grants.sql](supabase/migrations/0004_cb_rpc_timers_and_grants.sql)
3. Optionally run [smoke.sql](supabase/tests/smoke.sql) (rolled back automatically) to verify RLS secrecy.

Full security details and SQL parity checklist: [docs/supabase.md](docs/supabase.md).

## Architecture Overview

```text
src/
  domain/       Pure TypeScript types, constants, state machine, RLS card filter, timer, codes, disconnect rules
  content/      Scenes, Student B2 deck, Teacher native deck, Embargo sets, Last Crossing prompts
  api/          RoomApi contract, localRoomApi (BroadcastChannel + simulated RLS), supabaseRoomApi (RPC + Realtime)
  state/        Zustand roomStore + pure derived selectors
  hooks/        Second-aligned countdowns, disconnect auto-pause guard, phase focus management
  lib/          Lightweight History API router (/ and /room/:code)
  components/   Shared smoked-obsidian UI primitives, Masthead, ControlsMenu, Round & Inspection panels
  screens/      Landing, Lobby, PassportControl, Round, RoundSummary, BlackMarket, LastCrossing, Debrief, RoomClosed
supabase/
  migrations/   0001_cb_schema_and_rls.sql, 0002_cb_rpc_functions.sql
  tests/        smoke.sql
```

## Adding Content

All content decks are plain typed arrays covered by automated tests in `src/content/content.test.ts` (checking unique IDs, word limits, zero Polish diacritics, and zero emojis):

- **Scenes:** Add entries to `SCENES` in `src/content/scenes.ts`.
- **Contraband phrases:** Add to `STUDENT_CONTRABAND` (`role: 'student'`) or `TEACHER_CONTRABAND` (`role: 'teacher'`) in `src/content/contraband.ts` (keep definitions <= 18 words and examples <= 22 words).
- **Embargo word sets:** Add 3-word tuples to `EMBARGO_SETS` in `src/content/embargo.ts`.
- **Last Crossing prompts:** Add entries to `FINALE_PROMPTS` in `src/content/finalePrompts.ts`.

Run `npm test` after adding new content to verify every constraint.

## Deployment

SPA fallback routing for direct `/room/:code` links is preconfigured:

- **Netlify / Cloudflare Pages:** `public/_redirects` (`/* /index.html 200`)
- **Vercel:** `vercel.json` rewrite to `/index.html`

Set `VITE_ROOM_BACKEND=supabase`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in your hosting provider's environment settings.
