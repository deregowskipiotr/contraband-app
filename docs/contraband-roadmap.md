# CONTRABAND: The Conversation Heist — Implementation Roadmap & Delegation Pack

Project: `contraband-app` (Vite 8 + React 19 + TypeScript 6 + Tailwind CSS v4 + Zustand + Radix UI + Motion + Nucleo Glass + Supabase).

## How to use this pack

1. Work through the tasks in order.
2. For each task, provide the **PROJECT BRIEF** first, then **one TASK section**.
3. After every task, run:
   - `npm run lint`
   - `npm run build`
   - `npm test`
   Fix any errors or warnings before moving to the next task.
4. Review the task report (files changed, command results, deviations, open questions) before starting the next task.

| Order | Task | Depends on |
| --- | --- | --- |
| 1 | Foundation: config, local fonts, tokens, Button, Card, AppShell | none |
| 2 | Domain & content: types, pure state machine, scoring, tests, decks | 1 |
| 3 | Store, local adapter, countdowns, disconnect guard, routing | 2 |
| 4 | Supabase backend: Anonymous Auth, `cb_*` tables, strict RLS, atomic SQL RPCs, Realtime & presence | 3 (and a Supabase project) |
| 5 | Screens Part 1: Landing, Lobby, Passport Control, Round Screen & Inspection | 3 (4 not required; uses local backend) |
| 6 | Screens Part 2: Round Summary, Black Market, Last Crossing, Debrief & Room Closed | 5 |
| 7 | Motion & accessibility pass | 6 |
| 8 | QA, security/RLS audit, hardening & deployment | all |

Tasks 4 and 5 are independent and can be executed in either order.

---

## PROJECT BRIEF (include before every task)

### 0. Working rules (mandatory)

- Act as a senior frontend/full-stack engineer on a small team. Quality over speed.
- **Inspect the repository first** (`package.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `index.html`, `src/`). Do not assume layout or file contents.
- **Installed versions are very recent.** Never rely on memory of older APIs. Check installed types/READMEs in `node_modules` before using any library:
  - `motion` (`import ... from 'motion/react'`)
  - `radix-ui` (unified package with namespaced exports such as `DropdownMenu`, `AlertDialog`, `Dialog`)
  - `nucleo-glass` (React SVG glass icons styled via `--nc-*` CSS variables; always pass a collision-safe `uniqueId` via `useId().replace(/:/g, '')`)
  - Tailwind CSS v4 (`@tailwindcss/vite`, CSS-first `@theme`)
  - React 19 (`ref` as a regular prop, no `forwardRef`), Vite 8, TypeScript 6 (`tsc -b`, `verbatimModuleSyntax: true`), ESLint flat config.
- **No new dependencies** beyond `package.json` plus local `@fontsource` packages for Merriweather and Manrope in Task 1. Ask before adding anything else.
- **TypeScript discipline:** `strict`, no `any`, no unexplained non-null assertions, named exports, exhaustive `switch` with `never` checks, discriminated unions for state and actions.
- **Never use emojis anywhere** (UI, copy, content, comments).
- **Do not invent requirements.** If two instructions conflict or something blocks you, state the conflict and the assumption you chose.
- **End every task with a report:** files created/modified, commands run and their results, deviations from this brief, and open questions.

---

### 1. Product

**CONTRABAND: the conversation heist** is a two-player web game for live 1-on-1 English lessons (Teacher = native speaker, Student = B1-B2 learner). Both sit at their own laptop on a video call (e.g., Google Meet) with CONTRABAND open full-screen.

Each player is both a smuggler trying to slip secret target phrases naturally into an absurd role-play conversation and a customs officer listening closely to catch the opponent's contraband. Seized phrases enter a shared **Seized Goods** vocabulary list, which both players cooperatively reuse in the final round.

#### The 60-minute session arc

| Time | Segment | Phase / Round | Rules active |
| --- | --- | --- | --- |
| 0:00 | Passport Control (4 min) | `passport` | Warm-up chat, no cards. Teacher demonstrates one smuggle and one inspection. |
| 0:04 | Round 1: First Crossing (8 min) | `round` (1) | 2 contraband cards each. Scene + inspections. |
| 0:12 | Round 2: Tighter Border (8 min) | `round` (2) | 3 contraband cards each. |
| 0:20 | Round 3: Embargo (8 min) | `round` (3) | 3 cards each + 3 public embargo (banned) words. |
| 0:28 | The Black Market (3 min) | `black_market` | Spend points on one-use powers for Rounds 4-5. |
| 0:31 | Round 4: Rush Hour (8 min) | `round` (4) | 3 cards each + embargo + Black Market powers active. |
| 0:39 | Round 5: Lockdown (8 min) | `round` (5) | Same as Round 4, all round points doubled (2x). |
| 0:47 | The Last Crossing (9 min) | `last_crossing` | Cooperative finale using all Seized Goods from a shared opening line. |
| 0:56 | Debrief (4 min) | `debrief` | Final score, full Seized Goods list (copyable), teacher feedback cues. |

#### Hard product rules

- **All UI and content text is English only.** No Polish text or diacritics anywhere.
- **Zero emojis** anywhere in the app.
- **Asymmetric roles:** Creator chooses **Teacher** or **Student** when creating a room; the joiner automatically takes the opposite role.
  - Teacher carries native expressions (3 inspection calls/round, owns Teacher Playbook with 2 Pressure Moves/round, approves Customs Stamp & Clean Getaway, can reveal a disputed card at round end).
  - Student carries B2 conversational chunks (4 inspection calls/round).
- **Real secrecy:** In the Supabase backend, a player's unseized contraband cards must never be readable by the opponent in network traffic or Realtime payloads (enforced by Postgres RLS + Anonymous Sign-Ins).
- **Private mid-round tracking:** During a round, players privately check off their own cards as smuggled. Unseized smuggled cards are revealed to both players during `round_summary` and scored (`+2`, doubled in Round 5).
- **Desktop-first:** Designed for full desktop viewports (`1280x720`, `1366x768`, `1920x1080`). No vertical page scrolling during active round play on desktop viewports.
- **Calm during live speech:** While `phase === 'round'`, `timerStatus === 'running'`, and no inspection/smoke-bomb overlay is active, nothing animates except the timer digits (`tabular-nums`).
- **No accounts/passwords, no chat, no sound effects, no leaderboards, no cross-session history.**

#### Scoring rules (exact)

Let `multiplier = roundNumber === 5 ? 2 : 1` during Rounds 1-5 (`1` in Last Crossing). Scores floor at `0` on penalties (`Math.max(0, score - penalty)`).

| Event | Points | Notes |
| --- | --- | --- |
| Item smuggled & uncaught at round end | `+2 * m` to smuggler | Counted for cards marked smuggled and not seized |
| Successful seizure | `+2 * m` to inspector | Card revealed to both; added to Seized Goods |
| Customs Stamp (reuse seized item in 20s) | `+1 * m` to inspector | Confirmed by Teacher before or at 20s timeout |
| False alarm ("Clear") | `-1 * m` to inspector | Cancelled (0 penalty) if inspector has an unused Decoy (Decoy consumed) |
| Catching an embargo word (R3-R5) | `+1 * m` to catcher | Max once per embargo word per round |
| Clean Getaway (student self-corrects) | `+1 * m` to student | Max 2 per round; awarded by Teacher |
| Last Crossing item used | `+1` to speaker | Assigned to Teacher or Student by Teacher |
| Border Breached (all finale items used) | `+3` to both players | Triggers automatically when the final unused item is marked used |

#### Black Market powers (purchased in `black_market`, usable in Rounds 4-5)

Each player can buy at most 1 of each power if they have sufficient points:

- **Wiretap (`4 pts`)**: Automatically reveals 1 random unseized opponent card to the buyer when Round 4 begins (via `wiretapped = true` on that single card row).
- **Smoke Bomb (`2 pts`)**: One-use active button during Round 4 or 5. Triggers a shared 30-second topic-change alert and timer for the opponent.
- **Decoy (`2 pts`)**: One-use passive shield during Round 4 or 5. Automatically cancels the buyer's next false-alarm penalty and marks itself used.

---

### 2. Visual direction: "Smoked Obsidian & Velvet Cherry"

Built on the existing tokens in `src/index.css` and the existing `Button` and `Card` primitives.

#### Mandatory visual rules

- **Forbidden colors:** Never use pure white (`#fff`, `#ffffff`, `white`, `text-white`) or pure black (`#000`, `#000000`, `black`, `bg-black`) anywhere in `src/`.
- **Border radius:** Strictly `rounded-md` (`--radius-md: 12px`) across buttons, cards, panels, dialogs, inputs, and badges.
- **Borders and lines:** Strictly `1px` delicate hairlines (`--color-line`, `--color-line-hover`, `--color-line-strong`, `--color-rule`).
- **Surfaces:** Smoked obsidian glass (`.surface-obsidian`: `--color-smoke` translucent fill, subtle top sheen, `backdrop-filter: blur(14px)`, `1px` hairline border, subtle top inset specular shadow) over `--color-base` (`#0E0B10`), with `--color-raised` (`#17131B`) and `--color-overlay` (`#211B27`) for layered containers and menus.
- **Hover interactions:** Subtle, slightly visible color/border/shadow-tint shift only (`180ms-200ms ease-out`). **Avoid `scale` values or lift transforms** on buttons, cards, and interactive controls.
- **Icons:** Use **`nucleo-glass`** exclusively (never `lucide-react`). Default icon colors are mapped globally on `:root` in `src/index.css` using theme tokens (`--color-cherry-bright`, `--color-cherry`, `--color-ink`, `--color-ink-muted`). Override `--nc-gradient-1-color-1` / `--nc-gradient-1-color-2` only with semantic tokens (`--color-seized`, `--color-penalty`) where appropriate.
- **Semantic colors (one job each):**
  - Velvet Cherry (`--color-cherry`, `--color-cherry-hover`, `--color-cherry-bright`, `--color-cherry-wash`): primary CTA emphasis, active urgency/final minute, contraband accents, default glass icon tint.
  - Seized (`--color-seized`, `--color-on-seized`): seizures, Customs Stamp, Clean Getaway, Border Breached, points gained.
  - Penalty (`--color-penalty`, `--color-on-seized`): false alarms, embargo alerts, Smoke Bomb countdown, points lost.
- **Typography:** Only two families loaded locally via `@fontsource`:
  - `--font-display`: Merriweather (titles, round headers, stamps, large codes/scores)
  - `--font-sans`: Manrope (all body text, UI labels, buttons, descriptions, `tabular-nums` for timers and scores)
- **Focus ring:** Always `2px solid var(--color-ink)` with `2px` offset (`:focus-visible`).
- **Contrast targets (WCAG AA):** `ink` ~15:1, `ink-muted` ~9:1, `ink-subtle` ~5.5:1 on `base`; `ink` on `cherry` ~5.3:1; `on-seized` on `seized`/`penalty` > 9:1.

---

### 3. Domain contract (shared across all tasks; do not alter without review)

```ts
// src/domain/types.ts

export type Role = 'teacher' | 'student';

export type Phase =
  | 'lobby'
  | 'passport'
  | 'round'
  | 'round_summary'
  | 'black_market'
  | 'last_crossing'
  | 'debrief';

export type RoundNumber = 1 | 2 | 3 | 4 | 5;
export type TimerStatus = 'idle' | 'running' | 'paused';
export type PauseReason = 'manual' | 'disconnect' | 'inspection';
export type PowerType = 'wiretap' | 'smoke_bomb' | 'decoy';

export interface ContrabandCardDef {
  id: string;
  role: Role;
  phrase: string;
  definition: string;
  example: string;
}

export interface SceneDef {
  id: string;
  title: string;
  setting: string;
  roles: {
    teacher: string;
    student: string;
  };
  openingLine: string;
  grammarFocus: string;
}

export interface FinalePromptDef {
  id: string;
  openingLine: string;
}

export interface RoundCard {
  id: string; // unique row id (UUID in Supabase, deterministic id in local)
  roomCode: string;
  roundNumber: RoundNumber;
  ownerRole: Role;
  cardId: string;
  phrase: string;
  definition: string;
  example: string;
  markedSmuggled: boolean;
  seized: boolean;
  seizedBy: Role | null;
  customsStamped: boolean;
  wiretapped: boolean;
  revealedAt: string | null;
  usedInFinaleBy: Role | null;
}

export interface EmbargoWord {
  word: string;
  caughtBy: Role | null;
}

export interface InspectionState {
  caller: Role;
  target: Role;
  stage: 'awaiting_verdict' | 'customs_stamp';
  seizedCardId: string | null; // RoundCard.id once target confirms seizure
  stampEndsAt: string | null;  // ISO timestamp (20s reuse window)
}

export interface SmokeBombState {
  activatedBy: Role;
  endsAt: string; // ISO timestamp (30s window)
}

export interface PlayerPowers {
  wiretap: 'none' | 'owned' | 'used';
  smoke_bomb: 'none' | 'owned' | 'used';
  decoy: 'none' | 'owned' | 'used';
}

export interface RoundEvent {
  id: string;
  roundNumber: RoundNumber;
  kind:
    | 'smuggled'
    | 'seized'
    | 'customs_stamp'
    | 'false_alarm'
    | 'decoy_saved'
    | 'embargo'
    | 'clean_getaway'
    | 'power_bought'
    | 'smoke_bomb'
    | 'finale_item'
    | 'border_breached';
  actor: Role | 'both';
  pointsDelta: number;
  label: string;
}

export interface RoomState {
  code: string; // e.g. "VELVET-42", uppercase
  rev: number;  // increments on every real state change
  phase: Phase;
  roundNumber: RoundNumber;
  sceneIds: string[]; // 5 distinct scene ids chosen at room creation
  finalePromptId: string;
  creatorRole: Role;
  joinedTeacher: boolean;
  joinedStudent: boolean;
  readyTeacher: boolean;
  readyStudent: boolean;
  timerStatus: TimerStatus;
  endsAt: string | null;
  pausedRemainingMs: number | null;
  pauseReason: PauseReason | null;
  scoreTeacher: number;
  scoreStudent: number;
  callsLeftTeacher: number; // starts at 3 per round
  callsLeftStudent: number; // starts at 4 per round
  cleanGetawaysUsed: number; // max 2 per round
  embargoWords: EmbargoWord[]; // empty in R1-R2; 3 words in R3-R5
  inspection: InspectionState | null;
  smokeBomb: SmokeBombState | null;
  powers: {
    teacher: PlayerPowers;
    student: PlayerPowers;
  };
  events: RoundEvent[]; // append-only log for round summary and debrief
  expiresAt: string; // ISO timestamp, refreshed to now + 12h on writes
}

export type RoomAction =
  | { type: 'ready'; role: Role }
  | { type: 'toggleSmuggled'; role: Role; roundCardId: string }
  | { type: 'callInspection'; caller: Role }
  | {
      type: 'resolveInspection';
      target: Role;
      verdict: 'seized' | 'clear';
      seizedCardId?: string;
    }
  | { type: 'resolveCustomsStamp'; approved: boolean } // teacher only
  | { type: 'catchEmbargo'; catcher: Role; word: string }
  | { type: 'awardCleanGetaway' } // teacher only
  | { type: 'buyPower'; role: Role; power: PowerType }
  | { type: 'useSmokeBomb'; role: Role }
  | { type: 'pause'; reason: 'manual' | 'disconnect' }
  | { type: 'resume' }
  | { type: 'addTime'; seconds: number }
  | { type: 'endRound' } // moves 'round' -> 'round_summary' and scores unseized smuggled cards
  | { type: 'revealDisputedCard'; roundCardId: string } // teacher only, in 'round_summary'
  | { type: 'advancePhase' } // advances passport -> R1, summary -> next/black_market/last_crossing, black_market -> R4, last_crossing -> debrief
  | { type: 'markFinaleItem'; roundCardId: string; usedBy: Role }; // teacher only

export type AppErrorCode =
  | 'NOT_FOUND'
  | 'ROOM_FULL'
  | 'EXPIRED'
  | 'UNAUTHORIZED'
  | 'INVALID_ACTION'
  | 'INSUFFICIENT_POINTS'
  | 'NETWORK'
  | 'UNKNOWN';
```

#### State machine rules (pure in `roomMachine.ts`, mirrored in SQL)

- Every guard failure is an **idempotent no-op** returning the exact current state unchanged (double clicks and races must be harmless), except `join` on a missing/full/expired room and unauthorized role checks, which throw a typed `RoomError`.
- Every real state change increments `rev` and refreshes `expiresAt = now + 12 hours`.
- **Segment durations (default):**
  - `passport`: `240_000` ms (4 min)
  - `round` (1-5): `480_000` ms (8 min)
  - `black_market`: `180_000` ms (3 min)
  - `last_crossing`: `540_000` ms (9 min)
  - `debrief`: `240_000` ms (4 min, optional informational clock or static)
- **Card counts dealt per round:**
  - Round 1: `2` cards per player
  - Rounds 2-5: `3` cards per player
  - Total per full game: `14` distinct Student cards + `14` distinct Teacher cards (dealt upfront at room creation into `cb_round_cards` for Rounds 1-5 so there is zero mid-game card generation latency, and RLS hides future and opponent rounds!).
- **Key transitions:**
  1. `create(creatorRole)`: `phase = 'lobby'`, sets `joined<Creator> = true`, other `false`, `roundNumber = 1`, `timerStatus = 'idle'`, deals 14 Student cards + 14 Teacher cards across Rounds 1-5 and chooses 5 distinct scenes, 3 distinct embargo sets (for R3-R5), and 1 finale prompt.
  2. `join`: guard `phase === 'lobby'` and opposite role not yet joined. Sets opposite `joined* = true`, moves to `phase = 'passport'`, starts 4:00 timer (`timerStatus = 'running'`, `endsAt = now + 240_000`).
  3. `ready(role)`:
     - In `passport`: marks `ready<Role> = true`. When both ready -> `phase = 'round'`, `roundNumber = 1`, `timerStatus = 'idle'` (reading/briefing), resets ready flags, sets `callsLeftTeacher = 3`, `callsLeftStudent = 4`, `cleanGetawaysUsed = 0`.
     - In `round` while `timerStatus === 'idle'` (reading): marks `ready<Role> = true`. When both ready -> `timerStatus = 'running'`, `endsAt = now + 480_000`, resets ready flags. If `roundNumber === 4`, activates any owned `wiretap` power by marking 1 random unseized opponent Round 4 card `wiretapped = true` and setting that player's `wiretap = 'used'`.
     - In `round_summary`: marks `ready<Role> = true`. When both ready -> runs `advancePhase` transition.
     - In `black_market`: marks `ready<Role> = true`. When both ready -> `phase = 'round'`, `roundNumber = 4`, `timerStatus = 'idle'`, loads Round 4 embargo words, resets calls/flags.
  4. `toggleSmuggled(role, roundCardId)`: guard `phase === 'round'`, card belongs to `role`, `card.roundNumber === room.roundNumber`, `!card.seized`, `inspection === null`. Toggles `card.markedSmuggled`.
  5. `callInspection(caller)`: guard `phase === 'round'`, `timerStatus === 'running'`, `inspection === null`, caller has `callsLeft > 0`. Decrements caller's `callsLeft`, pauses round timer (`timerStatus = 'paused'`, `pauseReason = 'inspection'`, saves `pausedRemainingMs`), sets `inspection = { caller, target: opposite(caller), stage: 'awaiting_verdict', seizedCardId: null, stampEndsAt: null }`.
  6. `resolveInspection(target, verdict, seizedCardId)`: guard `inspection !== null && inspection.stage === 'awaiting_verdict' && inspection.target === target`.
     - If `verdict === 'clear'`: if `caller` has `powers[caller].decoy === 'owned'`, consume Decoy (`'used'`), log `'decoy_saved'` (`0` pts); else subtract `1 * multiplier` from `caller` (floor 0), log `'false_alarm'`. Clear `inspection` and resume round timer (`timerStatus = 'running'`, `endsAt = now + pausedRemainingMs`).
     - If `verdict === 'seized'`: validate `seizedCardId` belongs to `target`, matches `roundNumber`, and `!seized`. Mark `seized = true`, `seizedBy = caller`, `revealedAt = now`. Add `+2 * multiplier` to `caller`, log `'seized'`. Move `inspection` to `stage = 'customs_stamp'`, `seizedCardId`, `stampEndsAt = now + 20_000`. (Round timer stays paused during the 20s Customs Stamp window.)
  7. `resolveCustomsStamp(approved)` (Teacher only): guard `inspection !== null && inspection.stage === 'customs_stamp'`. If `approved`, mark card `customsStamped = true`, add `+1 * multiplier` to `inspection.caller`, log `'customs_stamp'`. Clear `inspection` and resume round timer.
  8. `catchEmbargo(catcher, word)`: guard `phase === 'round'`, `roundNumber >= 3`, `timerStatus === 'running'`, word exists in `embargoWords` and `caughtBy === null`. Set `caughtBy = catcher`, add `+1 * multiplier` to `catcher`, log `'embargo'`.
  9. `awardCleanGetaway()` (Teacher only): guard `phase === 'round'`, `timerStatus !== 'idle'`, `cleanGetawaysUsed < 2`. Increment `cleanGetawaysUsed`, add `+1 * multiplier` to Student, log `'clean_getaway'`.
  10. `buyPower(role, power)`: guard `phase === 'black_market'`, `powers[role][power] === 'none'`, player score >= cost (`wiretap: 4`, `smoke_bomb: 2`, `decoy: 2`). Deduct cost, set `powers[role][power] = 'owned'`, log `'power_bought'`.
  11. `useSmokeBomb(role)`: guard `phase === 'round'`, `roundNumber >= 4`, `timerStatus === 'running'`, `inspection === null`, `powers[role].smoke_bomb === 'owned'`. Set `powers[role].smoke_bomb = 'used'`, `smokeBomb = { activatedBy: role, endsAt: now + 30_000 }`, log `'smoke_bomb'`.
  12. `endRound()`: guard `phase === 'round'`, `timerStatus !== 'idle'`, `inspection === null`. For every card in `roundNumber` where `markedSmuggled && !seized`: set `revealedAt = now`, add `+2 * multiplier` to `ownerRole`, log `'smuggled'`. Set `phase = 'round_summary'`, `timerStatus = 'idle'`, clear `endsAt`/`pausedRemainingMs`/`smokeBomb`, reset ready flags.
  13. `revealDisputedCard(roundCardId)` (Teacher only): guard `phase === 'round_summary'`, card belongs to `roundNumber`. Sets `revealedAt = now` so both players can inspect the card (no score change).
  14. `advancePhase()`:
      - From `passport` -> Round 1 (`phase = 'round'`, `roundNumber = 1`, `timerStatus = 'idle'`).
      - From `round_summary`:
        - `roundNumber === 3` -> `phase = 'black_market'`, `timerStatus = 'running'`, `endsAt = now + 180_000`.
        - `roundNumber === 5` -> `phase = 'last_crossing'`, `timerStatus = 'running'`, `endsAt = now + 540_000`. (If 0 cards were seized across Rounds 1-5, automatically select up to 4 cards from Rounds 1-5 and set `revealedAt = now` as fallback finale items.)
        - Otherwise -> `phase = 'round'`, `roundNumber + 1`, `timerStatus = 'idle'`, load embargo words if `roundNumber + 1 >= 3`, reset calls (`3`/`4`) and `cleanGetawaysUsed = 0`.
      - From `black_market` -> Round 4 (`phase = 'round'`, `roundNumber = 4`, `timerStatus = 'idle'`, load R4 embargo words, reset calls/flags).
      - From `last_crossing` -> `phase = 'debrief'`, `timerStatus = 'idle'`.
  15. `markFinaleItem(roundCardId, usedBy)` (Teacher only): guard `phase === 'last_crossing'`, card is in the finale pool (seized or fallback revealed) and `usedInFinaleBy === null`. Set `usedInFinaleBy = usedBy`, add `+1` to `usedBy`, log `'finale_item'`. If ALL cards in the finale pool now have `usedInFinaleBy !== null`, add `+3` to BOTH `scoreTeacher` and `scoreStudent` and log `'border_breached'`.
  16. `pause(reason)` / `resume()` / `addTime(seconds)`: same clean semantics as Hearsay (`seconds` clamped to `1..600`; `pause` only while `running`; `resume` only while `paused` and `pauseReason !== 'inspection'`).

---

### 4. Backend adapter contract

```ts
// src/api/roomApi.ts
export type Unsubscribe = () => void;
export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'error';

export interface RoomSnapshot {
  room: RoomState;
  cards: RoundCard[]; // ONLY cards this player is authorized to see
}

export interface RoomApi {
  createRoom(creatorRole: Role): Promise<{ snapshot: RoomSnapshot; role: Role }>;
  joinRoom(code: string): Promise<{ snapshot: RoomSnapshot; role: Role }>;
  getRoom(code: string, role: Role): Promise<RoomSnapshot | null>;
  dispatch(code: string, role: Role, action: RoomAction): Promise<RoomSnapshot>;
  subscribe(
    code: string,
    role: Role,
    handlers: {
      onSnapshot(snapshot: RoomSnapshot): void;
      onPartnerPresence(online: boolean): void;
      onStatus(status: ConnectionStatus): void;
    },
  ): Unsubscribe;
  serverNow(): Promise<number>;
}
```

Backend is selected via `VITE_ROOM_BACKEND` (`'local'` default, `'supabase'`).

---

### 5. Target folder structure

```text
src/
  api/
    roomApi.ts
    localRoomApi.ts
    supabaseRoomApi.ts
    index.ts
  components/
    Button.tsx             (already created — extend carefully)
    Card.tsx               (already created — extend carefully)
    layout/
      AppShell.tsx
      Masthead.tsx
      ConnectionBanner.tsx
    room/
      ControlsMenu.tsx
      PartnerStatus.tsx
      TimerDisplay.tsx
      ScoreBoard.tsx
    round/
      ScenePanel.tsx
      ContrabandHand.tsx
      EmbargoBar.tsx
      TeacherPlaybook.tsx
      InspectionModal.tsx
      SmokeBombBanner.tsx
  content/
    scenes.ts
    contraband.ts
    embargo.ts
    finalePrompts.ts
    index.ts
  domain/
    types.ts
    errors.ts
    constants.ts
    roomMachine.ts
    timer.ts
    codes.ts
    disconnectRules.ts
  hooks/
    useCountdown.ts
    useDisconnectGuard.ts
    useFocusOnPhaseChange.ts
  lib/
    route.ts
  screens/
    LandingScreen.tsx
    LobbyScreen.tsx
    PassportControlScreen.tsx
    RoundScreen.tsx
    RoundSummaryScreen.tsx
    BlackMarketScreen.tsx
    LastCrossingScreen.tsx
    DebriefScreen.tsx
    RoomClosedScreen.tsx
  state/
    roomStore.ts
    selectors.ts
  copy.ts                  (all English UI strings)
  index.css                (Smoked Obsidian & Velvet Cherry theme + local fonts)
  App.tsx
  main.tsx
supabase/
  migrations/
    0001_cb_schema_and_rls.sql
    0002_cb_rpc_functions.sql
  tests/
    smoke.sql
docs/
  contraband-roadmap.md
  manual-test.md
  supabase.md
```

---

## TASK 1: Foundation — Config, Local Fonts, Tokens, Primitives & AppShell

**Goal:** A verified, clean project foundation with local fonts, refined smoked-obsidian primitives, Vitest wired, and zero template leftovers.

### Do

1. **Audit and configure tooling:**
   - Update `package.json`:
     - Add `"test": "vitest run"` script.
     - Replace `@fontsource-variable/bricolage-grotesque` and `@fontsource-variable/instrument-sans` with local `@fontsource` packages for **Merriweather** and **Manrope** (verify exact package names and CSS import paths in `node_modules`, e.g., `@fontsource-variable/manrope` and `@fontsource-variable/merriweather` or `@fontsource/merriweather`).
   - Update `vite.config.ts` to include a Vitest `test: { environment: 'node' }` block while keeping `@vitejs/plugin-react`, `@tailwindcss/vite`, and the `@` alias intact.
2. **Clean template leftovers:**
   - Remove unused starter assets in `src/assets/` (`hero.png`, `react.svg`, `vite.svg`) if unused.
3. **Update `src/index.css`:**
   - Remove the external Google Fonts `@import url(...)` so fonts load 100% locally with zero CDN requests.
   - Import the local `@fontsource` Merriweather and Manrope CSS files (either in `src/main.tsx` or `src/index.css` — verify weights 400, 500, 600, 700, 800 for Manrope and 400, 700 for Merriweather).
   - Keep all existing Smoked Obsidian & Velvet Cherry tokens, `.surface-obsidian`, and `:root` `--nc-*` Nucleo Glass variables.
   - Add semantic Nucleo Glass helper classes if helpful (e.g., `.icon-glass-seized`, `.icon-glass-penalty`) that override `--nc-gradient-1-color-1` / `--nc-gradient-1-color-2` using `--color-seized` and `--color-penalty`.
4. **Update `index.html`:**
   - `lang="en"`, `<title>CONTRABAND — The Conversation Heist</title>`, `<meta name="theme-color" content="#0E0B10" />`, `<meta name="color-scheme" content="dark" />`.
5. **Create `src/copy.ts`:**
   - Exported typed object containing all English UI copy needed so far (wordmark `"CONTRABAND"`, subtitle `"The Conversation Heist"`, skip link, placeholder labels). Zero emojis.
6. **Refine `src/components/Button.tsx` and `src/components/Card.tsx`:**
   - Keep the existing smoked-obsidian aesthetic (`rounded-md`, `1px` delicate borders, subtle color-only hover, zero `scale`, `nucleo-glass` icons with `useId()`).
   - Extend `Button.tsx` with clean variants: `primary` (velvet cherry fill `--color-cherry`, hover `--color-cherry-hover`, `1px` subtle highlight border, `text-ink`), `secondary` (existing `.surface-obsidian` smoked obsidian glass), and `ghost` (transparent, subtle `1px` hairline on hover), plus sizes `md` (min-height `44px`) and `lg` (min-height `48px`), React 19 `ref` prop support, and `aria-disabled` handling.
   - Ensure `Card.tsx` supports both its simple default (`title`, `description`, `linkText`, `href`, `icon`) and optional `children` so it can serve as the shared card container across the app.
7. **Create `src/components/layout/AppShell.tsx`:**
   - Full-viewport (`min-h-dvh`) dark obsidian wrapper with a visible-on-focus `"Skip to content"` link (`rounded-md`, `1px` hairline) and `<main id="main" tabIndex={-1}>`.
8. **Temporary visual check in `src/App.tsx`:**
   - Render `AppShell`, display heading, body text, all `Button` variants (`primary`, `secondary`, `ghost`), and a `Card` so tokens, local fonts, and Nucleo Glass icons can be verified visually.
9. Add one minimal smoke test (e.g., `src/domain/smoke.test.ts`, replaced in Task 2) so `npm test` runs green.

### Acceptance criteria

- `npm run lint`, `npm run build`, and `npm test` all pass with zero warnings.
- Zero occurrences of `#fff`, `#ffffff`, `#000`, `#000000`, `white`, `black`, or emojis in `src/`.
- Fonts load locally with zero network requests to Google Fonts or external CDNs.
- Only `rounded-md` and `1px` borders are used; zero `scale` hover classes.

---

## TASK 2: Domain & Content — Types, State Machine, Scoring, Tests & Decks

**Goal:** The pure, framework-free core of CONTRABAND, 100% covered by unit tests, plus rich, verified English lesson content.

### Do

1. **`src/domain/types.ts` & `src/domain/errors.ts` & `src/domain/constants.ts`:**
   - Implement the exact domain contract from the Project Brief.
   - Typed `RoomError extends Error` with `code: AppErrorCode`.
   - Constants for segment durations, call limits (`teacher: 3`, `student: 4`), card counts per round (`[2, 3, 3, 3, 3]`), power costs (`wiretap: 4`, `smoke_bomb: 2`, `decoy: 2`), Customs Stamp window (`20_000` ms), Smoke Bomb window (`30_000` ms), Clean Getaway cap (`2`), and room TTL (`12h`).
2. **`src/domain/roomMachine.ts`:**
   - Pure functions operating on `{ room: RoomState; cards: RoundCard[] }`:
     - `createRoomState(input: { code: string; creatorRole: Role; dealtCards: RoundCard[]; sceneIds: string[]; embargoSets: [string[], string[], string[]]; finalePromptId: string; now: number })`
     - `joinRoomState(state, now)`
     - `applyRoomAction(state, action, now)`
     - `filterVisibleCards(room, cards, viewerRole)` — mirrors the exact Postgres RLS visibility rule!
   - Never call `Date.now()` or `Math.random()` inside the machine; pass `now` (epoch ms) and optional `random` explicitly.
   - Every guard failure returns the exact same state object unchanged.
   - Exhaustive `switch` with `never` check on `action.type`.
3. **`src/domain/timer.ts`:**
   - `remainingMs(timerStatus, endsAt, pausedRemainingMs, serverNowMs)` (never negative, returns `null` when idle).
   - `remainingFromEndsAt(endsAt, serverNowMs)` (for the 20s Customs Stamp and 30s Smoke Bomb timers).
   - `formatClock(ms)` returning `m:ss` (and `0:ss` for short countdowns).
4. **`src/domain/codes.ts`:**
   - `generateRoomCode(random?)` producing `WORD-NN` (e.g. `VELVET-42`) from 128 short, easy-to-pronounce, unambiguous English words (no homophones, no offensive words).
   - `normalizeCode(input)` and `isValidCode(input)`.
5. **`src/domain/disconnectRules.ts`:**
   - Pure decision function for disconnect auto-pause (> 5s offline while `running` -> `pause('disconnect')`; partner returns while paused with `'disconnect'` -> `resume()`).
6. **Content decks in `src/content/`:**
   - `scenes.ts`: **8 scenes** (the 5 sample scenes from the brief + 3 original scenes in the same dry, absurd, adult non-explicit tone; clear grammar focus and strong conversation hook).
   - `contraband.ts`:
     - **25+ Student B2 chunks** (including the 5 sample items). Natural B1-B2 phrasing, concise plain-English definitions (<= 18 words), natural full-sentence examples (<= 22 words).
     - **25+ Teacher native expressions** (including the 5 sample items). Rich idiomatic English, concise plain-English definitions (<= 18 words), natural examples (<= 22 words).
   - `embargo.ts`: **8 distinct sets of 3 common words** (e.g., `["very", "good", "thing"]`, etc.).
   - `finalePrompts.ts`: **8 opening story lines** (starting with `"It was 3 a.m. when the llama finally asked for the keys."`).
   - `index.ts`: deterministic deck-dealing helper `dealGameContent(roomCode, random?)` that selects 5 distinct scenes, 14 distinct Student cards + 14 distinct Teacher cards mapped to Rounds 1-5 (`2, 3, 3, 3, 3`), 3 distinct embargo sets (for R3-R5), and 1 finale prompt.
7. **Vitest unit tests:**
   - `roomMachine.test.ts`: full happy path from `lobby` -> `passport` -> Rounds 1-3 -> `black_market` -> Rounds 4-5 (verifying 2x multiplier!) -> `last_crossing` (including Border Breached +3 bonus AND the 0-seized-cards fallback) -> `debrief`; every guard and idempotent no-op; inspection Seized + 20s Customs Stamp approved/missed; inspection Clear with and without Decoy; Wiretap revealing exactly 1 opponent card in R4; Smoke Bomb 30s trigger; Embargo catch once-per-word; Clean Getaway cap of 2; `filterVisibleCards` verifying opponent's unseized un-wiretapped cards are strictly hidden; `ROOM_FULL`, `EXPIRED`, `UNAUTHORIZED`, `INSUFFICIENT_POINTS`.
   - `timer.test.ts`, `codes.test.ts`, `disconnectRules.test.ts`.
   - `content.test.ts`: validates unique IDs, minimum counts (8 scenes, 25+ student cards, 25+ teacher cards, 8 embargo sets, 8 finale prompts), word limits, zero Polish diacritics (`ąćęłńóśźżĄĆĘŁŃÓŚŹŻ`), and zero emojis.

### Acceptance criteria

- All Vitest suites pass with zero skipped tests.
- `src/domain/` has zero imports from React, Zustand, Supabase, or browser globals.
- Every scoring rule and state-machine transition is explicitly tested.

---

## TASK 3: Store, Local Adapter, Countdowns, Disconnect Guard & Routing

**Goal:** Complete client-side state management and multi-tab local backend so two browser tabs on one machine can play a full 60-minute Contraband session before any Supabase work.

### Do

1. **`src/api/roomApi.ts`:** Export the `RoomApi`, `RoomSnapshot`, `ConnectionStatus`, and `Unsubscribe` contract.
2. **`src/api/localRoomApi.ts`:**
   - Implements `RoomApi` using `roomMachine.ts` and `dealGameContent`.
   - Persists full room + cards state in `localStorage` under `contraband:room:<code>`.
   - Synchronizes tabs with `BroadcastChannel('contraband:room:<code>')`; every read-modify-write re-reads latest state before applying an action.
   - **Simulated RLS:** Every return value and `onSnapshot` callback passes `cards` through `filterVisibleCards(room, cards, role)` so local dev enforces the exact same secrecy contract as Supabase!
   - Presence heartbeat every `2s`; partner marked offline after `6s` without a heartbeat.
   - `serverNow()` returns `Date.now()`. Clean up all intervals and `BroadcastChannel` listeners in `Unsubscribe`.
3. **`src/api/index.ts` & `src/vite-env.d.ts`:**
   - Choose adapter via `import.meta.env.VITE_ROOM_BACKEND` (`'local'` default, `'supabase'` throws `"Supabase backend not implemented yet"` until Task 4).
   - Type `VITE_ROOM_BACKEND`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
4. **`src/state/roomStore.ts` (Zustand):**
   - State: `{ connection, error, role, room, cards, partnerOnline, clockOffsetMs }`.
   - Actions: `createRoom(creatorRole)`, `joinRoom(code)`, `rejoin(code)`, `leave()`, plus clean wrappers for every `RoomAction`.
   - Ignore incoming snapshots with `room.rev < current.rev` (except same-rev card visibility updates if needed — keep `rev` incremented on every write so `rev` monotonicity always holds!).
   - Persist `role` per room in `localStorage` under `contraband:role:<code>` so page reloads reclaim the exact role.
   - Compute `clockOffsetMs` from `serverNow()` using the request/response midpoint.
   - Map errors cleanly to `AppErrorCode`.
5. **`src/state/selectors.ts`:**
   - Pure selectors deriving values instead of duplicating them in state:
     - `selectCurrentScene`, `selectMyCardsForRound`, `selectWiretappedCardsForRound`, `selectSeizedGoods`, `selectFinaleItems`, `selectRoundEvents`, `selectIsReading`, `selectIAmReady`, `selectPartnerReady`, `selectMyScore`, `selectPartnerScore`, `selectMyCallsLeft`, `selectScoreMultiplier`, `selectMyPowers`, `selectCanCallInspection`, `selectIsTeacher`.
6. **`src/hooks/useCountdown.ts`:**
   - Reusable hook for main round/segment clock (`{ remainingMs, ended, finalMinute }`) AND secondary countdowns (20s Customs Stamp, 30s Smoke Bomb), aligned to second boundaries using `clockOffsetMs`. Never stores ticking time in Zustand; cleans up timers on unmount.
7. **`src/hooks/useDisconnectGuard.ts`:**
   - Uses pure `disconnectRules.ts` to auto-pause after 5s offline while running and auto-resume when partner returns.
8. **`src/lib/route.ts`:**
   - Lightweight History API router for `/` and `/room/:code` (`parseRoute`, `navigate`, `useRoute`). No external router library.
9. **Tests & manual checklist:**
   - Unit tests for `selectors.ts`, `roomStore.ts` (mocked or in-memory local adapter), and `route.ts`.
   - Write a step-by-step two-tab smoke test guide in `docs/manual-test.md`.

### Acceptance criteria

- All pure logic and store actions are unit tested; hooks hold no untested business logic.
- No stale closures or leaked listeners/intervals (document how this was verified).
- `npm run lint`, `npm run build`, and `npm test` pass cleanly.

---

## TASK 4: Supabase Backend — Anonymous Auth, `cb_*` Schema, Strict RLS & Atomic RPCs

**Goal:** Production-ready Supabase backend with **real cryptographic secrecy** via Anonymous Sign-Ins, `cb_*` prefixed tables and RPCs (safe to coexist with Hearsay in the same Supabase project), strict Postgres RLS, atomic transitions, and Realtime presence.

### Do

1. **Migration `supabase/migrations/0001_cb_schema_and_rls.sql`:**
   - Table `public.cb_rooms`: mirrors `RoomState` in `snake_case`, plus `teacher_uid uuid` and `student_uid uuid` (from `auth.uid()`), `embargo_sets jsonb` (server-side stash of R3-R5 embargo words), `CHECK` constraints for phases/rounds/enums, `expires_at timestamptz`, `created_at timestamptz default now()`.
   - Table `public.cb_round_cards`:
     - `id uuid primary key default gen_random_uuid()`
     - `room_code text not null references public.cb_rooms(code) on delete cascade`
     - `round_number smallint not null check (round_number between 1 and 5)`
     - `owner_role text not null check (owner_role in ('teacher', 'student'))`
     - `card_id text not null`, `phrase text not null`, `definition text not null`, `example text not null`
     - `marked_smuggled boolean not null default false`
     - `seized boolean not null default false`, `seized_by text check (seized_by in ('teacher', 'student'))`
     - `customs_stamped boolean not null default false`
     - `wiretapped boolean not null default false`
     - `revealed_at timestamptz`
     - `used_in_finale_by text check (used_in_finale_by in ('teacher', 'student'))`
     - Index on `(room_code, round_number, owner_role)`.
   - **Important Supabase Anonymous Auth detail:** Anonymous Sign-Ins receive the `authenticated` Postgres role with a valid `auth.uid()` (not `anon`). Grant RPC execution and `SELECT` policies to `authenticated`.
   - **Strict RLS enabled on both tables:**
     - Zero `INSERT`, `UPDATE`, or `DELETE` policies on either table (all mutations go strictly through `SECURITY DEFINER` RPCs).
     - `cb_rooms` `SELECT` policy: `to authenticated using (auth.uid() = teacher_uid or auth.uid() = student_uid)`.
     - `cb_round_cards` `SELECT` policy: `to authenticated` allowing a row ONLY when:
       1. The caller is the card's owner (`owner_role = 'teacher' and r.teacher_uid = auth.uid()`, or `'student'` + `student_uid`), AND `cb_round_cards.round_number <= r.round_number` (so players cannot even peek ahead at future rounds' hands!), OR
       2. The caller is a member of the room AND (`seized = true` OR `revealed_at is not null` OR `wiretapped = true`).
   - Add `public.cb_rooms` and `public.cb_round_cards` to the `supabase_realtime` publication.

2. **Migration `supabase/migrations/0002_cb_rpc_functions.sql`:**
   - All functions prefixed `cb_`, `SECURITY DEFINER`, `SET search_path = public`, granted to `authenticated`:
     - `cb_server_now()` -> `timestamptz`
     - `cb_create_room(p_code text, p_creator_role text, p_scene_ids text[], p_embargo_sets jsonb, p_finale_prompt_id text, p_cards jsonb)` — lazy-deletes expired `cb_rooms`, inserts room with `teacher_uid`/`student_uid = auth.uid()` based on `p_creator_role`, inserts all 28 dealt cards into `cb_round_cards`, returns room + authorized cards.
     - `cb_join_room(p_code text)` — locks row `FOR UPDATE`, validates exists & not expired & lobby & open slot (or idempotent rejoin if `auth.uid()` already holds a slot!), assigns opposite `*_uid = auth.uid()`, transitions to `passport` with 4:00 timer.
     - `cb_set_ready(p_code text)` — infers caller's role from `auth.uid()`, handles `passport`, `round` reading (activating R4 Wiretap atomically on transition to running!), `round_summary`, and `black_market`.
     - `cb_toggle_smuggled(p_code text, p_round_card_id uuid)` — verifies card belongs to caller's role & current round & not seized.
     - `cb_call_inspection(p_code text)` — verifies caller role, running round, `calls_left > 0`.
     - `cb_resolve_inspection(p_code text, p_verdict text, p_seized_card_id uuid default null)` — verifies `auth.uid()` is the inspection **target**. Handles `'seized'` (reveals card, awards `+2 * m`, starts 20s Customs Stamp) and `'clear'` (applies Decoy or `-1 * m`, resumes timer).
     - `cb_resolve_customs_stamp(p_code text, p_approved boolean)` — verifies `auth.uid() = teacher_uid`.
     - `cb_catch_embargo(p_code text, p_word text)` — verifies R3-R5, uncaught word, awards `+1 * m` to caller.
     - `cb_award_clean_getaway(p_code text)` — verifies `auth.uid() = teacher_uid`, cap 2/round.
     - `cb_buy_power(p_code text, p_power text)` — verifies `black_market`, sufficient points, not already owned.
     - `cb_use_smoke_bomb(p_code text)` — verifies R4-R5, owns `smoke_bomb`, starts 30s Smoke Bomb window.
     - `cb_pause_room(p_code text, p_reason text)`, `cb_resume_room(p_code text)`, `cb_add_time(p_code text, p_seconds integer)`.
     - `cb_end_round(p_code text)` — scores & reveals unseized smuggled cards, moves to `round_summary`.
     - `cb_reveal_disputed_card(p_code text, p_round_card_id uuid)` — verifies `auth.uid() = teacher_uid` in `round_summary`.
     - `cb_advance_phase(p_code text)` — advances across all phases, handles 0-seized-cards fallback entering `last_crossing`.
     - `cb_mark_finale_item(p_code text, p_round_card_id uuid, p_used_by text)` — verifies `auth.uid() = teacher_uid` in `last_crossing`, awards `+1` and automatic `+3` Border Breached bonus to both when all items are used.
   - Every mutating function locks `cb_rooms` with `SELECT ... FOR UPDATE`, increments `rev`, refreshes `expires_at = now() + interval '12 hours'`, and raises `NOT_FOUND`, `ROOM_FULL`, `EXPIRED`, `UNAUTHORIZED`, `INVALID_ACTION`, or `INSUFFICIENT_POINTS` consistently.

3. **`src/api/supabaseRoomApi.ts` & `src/api/index.ts`:**
   - Verify `@supabase/supabase-js` v2 types in `node_modules`.
   - `ensureAnonSession()`: checks `supabase.auth.getSession()`; if none, calls `supabase.auth.signInAnonymously()`.
   - Implements `RoomApi` via the `cb_*` RPCs + `postgres_changes` subscription on `cb_rooms` (filtered by `code`) and `cb_round_cards` (filtered by `room_code`), refetching the authorized snapshot on `(re)SUBSCRIBED` so no updates are missed.
   - Presence channel `cb_room:<code>` keyed by role for `onPartnerPresence`.
   - Wire `VITE_ROOM_BACKEND === 'supabase'` in `src/api/index.ts`.

4. **Verification & docs:**
   - `supabase/tests/smoke.sql`: manual SQL verification script covering create, join, RLS isolation check (simulating Student JWT trying to read Teacher's unseized cards -> 0 rows!), seizure reveal, Wiretap reveal, Black Market, Round 5 double points, Last Crossing, and error cases.
   - `docs/supabase.md`: step-by-step setup (enabling Anonymous Sign-Ins in Supabase Dashboard, applying migrations, `.env.local` setup, security model explanation, and parity checklist proving SQL matches `roomMachine.ts`).

### Acceptance criteria

- Migrations apply cleanly on a fresh or existing (Hearsay-shared) Supabase project with zero collisions.
- Verified that a Student session cannot read unseized Teacher cards via direct PostgREST `SELECT` or Realtime.
- Two browser sessions (e.g., regular + incognito) complete a full game on the Supabase backend; disconnecting one tab for 10s auto-pauses and auto-resumes on reconnect.

---

## TASK 5: Screens Part 1 — Landing, Lobby, Passport Control, Round Screen & Inspection

**Goal:** The core gameplay loop working end-to-end on the local backend, styled in Smoked Obsidian & Velvet Cherry with `nucleo-glass` icons. Static transitions only (Motion is Task 7).

### Do

1. **Shell, routing & chrome:**
   - `src/App.tsx`: wires `useRoute` + `roomStore`; on `/room/:code` attempts `rejoin`, falling back to `joinRoom`; renders the active screen for `room.phase` inside `AppShell`; displays `ConnectionBanner` when `reconnecting` or `error`.
   - `src/components/layout/Masthead.tsx`: wordmark `"CONTRABAND"`, current segment/round label (`.label` uppercase), compact `ScoreBoard` (Teacher & Student scores, `2x` indicator in Round 5), `PartnerStatus`, and `ControlsMenu` (`radix-ui` `DropdownMenu`: Pause/Resume, `+2 minutes`, End Round / Advance Phase, Leave Room). All separated by a delicate `1px` hairline rule.
   - `src/components/room/TimerDisplay.tsx`: crisp `tabular-nums` timer; velvet-cherry emphasis + `"Final minute"` label in the last 60s; accessible `role="timer"` without per-second spam, paired with a visually hidden `aria-live="polite"` region announcing only milestone events (`"Timer started"`, `"One minute left"`, `"Time's up"`, `"Inspection called"`, `"Smoke bomb active"`).
2. **`LandingScreen.tsx`:**
   - Display wordmark, concise tagline, role picker (`"I am the Teacher"` / `"I am the Student"` — `1px` hairline segmented control, `rounded-md`), primary `"Start a room"` button, and a join panel with normalized uppercase code input + secondary `"Join room"` button. Inline error messages in `aria-live="polite"`.
3. **`LobbyScreen.tsx`:**
   - Large display room code, role badge showing who you are and which role you're waiting for, `"Copy invite link"` button with visible `"Copied"` state (`nucleo-glass` icon), and `"Waiting for your partner..."` status.
4. **`PassportControlScreen.tsx`:**
   - 4-minute warm-up timer, concise 3-step visual summary of how a round works (Scene -> Smuggle -> Inspection), Teacher-only collapsible demo cue card (`"Demonstrate one smuggle & one inspection"`), `"Ready for Round 1"` button + partner readiness indicator.
5. **`RoundScreen.tsx`** (Reading/Briefing and Active Playing are one unified screen driven by `timerStatus`):
   - **Desktop two-column layout** (fits `1280x720`, `1366x768`, `1920x1080` with zero vertical page scroll):
     - **Left column — Shared Stage (`ScenePanel` + `EmbargoBar` + `SmokeBombBanner` + Timer/Actions):**
       - Scene title (`font-display`), setting description, both role briefs (highlighting yours), and the opening first line.
       - In Rounds 3-5: `EmbargoBar` showing the 3 banned words as `rounded-md` `1px`-bordered smoked-glass pills; clicking an uncaught word claims `+1` (`+2` in R5) and stamps it caught with `--color-penalty` cue.
       - In Rounds 4-5: active `SmokeBombBanner` when triggered (30s countdown + topic-change prompt) and a `"Smoke Bomb"` trigger button if owned.
       - Bottom action bar:
         - Reading (`timerStatus === 'idle'`): primary `"I'm ready"` button (shows `"Waiting for partner..."` once clicked).
         - Playing (`timerStatus === 'running'`): `TimerDisplay`, primary `"Inspection!"` button showing remaining calls (`3` for Teacher / `4` for Student), and `PartnerStatus`.
         - Paused: `"Paused"` status (with reason) + `"Resume"` button.
     - **Right column — Private Hold (`ContrabandHand` + Teacher-only `TeacherPlaybook`):**
       - Private contraband cards (2 in R1, 3 in R2-R5) rendered as smoked-obsidian cards with phrase, definition, and example.
       - Each unseized card has a quiet private toggle `"Mark as smuggled"` (checked state uses subtle hairline + label; hidden from opponent).
       - Seized cards show a `1px` `--color-seized` hairline and `"Seized"` badge.
       - In Round 4, if the player owns a triggered Wiretap, display the single revealed opponent card in a distinct `"Wiretap Intel"` `1px` cherry-wash panel!
       - Teacher-only compact `TeacherPlaybook` footer card: 2 click-to-tick Pressure Move cues (`"Prove it."`, `"Why would anyone do that?"`, `"What happened next?"`) + `"Clean Getaway (+1)"` award button (shows `0/2`..`2/2`).
6. **`InspectionModal.tsx`** (`radix-ui` `Dialog`, non-dismissible outside during active inspection):
   - Stage 1 (`awaiting_verdict`):
     - Shows the verbal prompt: `"You smuggled ___ when you said ___."`
     - Target sees their unseized cards to pick which one was caught (`"Seized"`) OR `"Clear (False Alarm)"`.
     - Caller sees `"Waiting for partner's verdict..."` (plus Decoy active notice if applicable).
   - Stage 2 (`customs_stamp`):
     - Reveals the seized card (phrase, definition, example) to BOTH players so the caller reads the definition aloud.
     - Live 20-second Customs Stamp countdown.
     - Teacher sees `"Stamp approved (+1)"` (or `+2` in R5) and `"Time expired / Skip"` to conclude the inspection and resume the round clock.
7. **`useFocusOnPhaseChange.ts`:** moves focus to the new screen's `<h1>` (`tabIndex={-1}`) on phase/round transitions.
8. All English UI strings stored in `src/copy.ts`.

### Acceptance criteria

- Two browser tabs on the local backend can create/join, pick roles, play Passport Control, play a full Round with smuggle checkoffs, Inspection (both Clear and Seized + 20s Customs Stamp), Embargo catches, and Clean Getaway with zero console errors.
- No vertical scrolling on `RoundScreen` at `1280x720`, `1366x768`, and `1920x1080`.
- Strict adherence to `rounded-md`, `1px` hairlines, zero `scale`, zero emojis, and `nucleo-glass` icons only.

---

## TASK 6: Screens Part 2 — Round Summary, Black Market, Last Crossing, Debrief & Room Closed

**Goal:** Complete the entire 60-minute game flow from Round 1 all the way through Final Debrief and error recovery screens.

### Do

1. **`RoundSummaryScreen.tsx`:**
   - Displays Round title & multiplier badge (`2x` after Round 5).
   - Two-column reveal of the round's contraband:
     - **Smuggled past customs** (unseized cards marked smuggled, now revealed to both players with `+2` / `+4` badge).
     - **Seized at the border** (cards seized during the round + whether Customs Stamped).
   - Round points breakdown (smuggled, seized, stamps, embargo, clean getaways, false alarms) and running totals.
   - Teacher-only `"Resolve dispute"` control allowing the Teacher to reveal any remaining hidden card from that round if a player asks to verify it.
   - Primary `"Ready for Next Round"` / `"Enter Black Market"` (after R3) / `"Enter The Last Crossing"` (after R5) button + partner ready status.
2. **`BlackMarketScreen.tsx`** (after Round 3):
   - 3-minute timer + your available points.
   - Three smoked-obsidian power cards (`Wiretap — 4 pts`, `Smoke Bomb — 2 pts`, `Decoy — 2 pts`) with `nucleo-glass` icons, clear 1-sentence descriptions, disabled state when unaffordable or already owned, and `"Purchased"` badge once bought.
   - `"Ready for Round 4"` button + partner readiness indicator.
3. **`LastCrossingScreen.tsx`** (Cooperative Finale):
   - 9-minute cooperative countdown + prominent absurd opening story line card (e.g., `"It was 3 a.m. when the llama finally asked for the keys."`).
   - Progress tracker (`X of Y items used` + `"Border Breached (+3 each)"` banner when complete).
   - Grid/list of all **Seized Goods** (or recovered fallback items if 0 were seized): each card shows phrase, definition, and example.
   - Teacher sees two quiet `1px` buttons per unused item (`"Student +1"` / `"Teacher +1"`); once marked, the card updates cleanly with `--color-seized` hairline and speaker attribution.
   - `"Finish & Debrief"` button when all items are used or time ends.
4. **`DebriefScreen.tsx`:**
   - Final scores for Student & Teacher (warm, playful presentation — emphasizes the collected vocabulary).
   - Full **Seized Goods** vocabulary table/list (phrase, plain-English definition, example sentence, customs stamp & finale badges).
   - `"Copy vocabulary list"` button (copies clean formatted Markdown/text summary to clipboard with visible `"Copied"` confirmation).
   - Optional local-only Teacher Feedback scratchpad (3 quick bullets / notes, never written to DB, can be copied alongside vocab).
   - `"Leave room"` button returning cleanly to `/`.
5. **`RoomClosedScreen.tsx`:**
   - Clear, calm states for `NOT_FOUND`, `EXPIRED`, `ROOM_FULL`, and `UNAUTHORIZED` with a primary `"Start a new room"` button.
6. Update `src/App.tsx` and `src/copy.ts` to connect all remaining screens cleanly.

### Acceptance criteria

- A complete two-tab session plays uninterrupted from Landing -> Lobby -> Passport Control -> Rounds 1-3 -> Black Market (purchasing and using Wiretap, Smoke Bomb, and Decoy!) -> Rounds 4-5 (2x scoring!) -> Last Crossing (including Border Breached bonus) -> Debrief (vocabulary copy works) -> Leave room.
- Zero console errors, zero TypeScript/ESLint warnings, all unit tests pass.

---

## TASK 7: Motion & Accessibility Pass

**Goal:** Restraint-first, purposeful motion with `motion/react` (strictly honoring zero `scale` on interactive controls and static calm during live play) plus a full WCAG AA accessibility audit.

### Do

1. **Motion configuration:**
   - Wrap the app in `<MotionConfig reducedMotion="user">` from `motion/react`.
2. **Signature restrained animations (no `scale`, no bouncy springs, opacity/layout only):**
   - **Phase transitions:** `AnimatePresence mode="wait"` with `160ms-200ms` opacity fade only (zero sliding, zero scaling, zero blur animation).
   - **Inspection & Smoke Bomb overlays:** crisp `180ms` opacity fade-in / fade-out with instant fallback under `reducedMotion`.
   - **Seized card & Round Summary reveal:** subtle `220ms` opacity + hairline highlight transition when a card flips from hidden to revealed.
   - **Strict static rule during live play:** when `phase === 'round'`, `timerStatus === 'running'`, and no overlay is active, nothing animates except the timer text.
3. **Full accessibility audit & fixes:**
   - Keyboard-only walkthrough of every screen, `DropdownMenu`, and `InspectionModal` (including focus trapping inside dialogs and focus restoration on close).
   - Single `<h1>` per screen, proper landmark hierarchy (`<header>`, `<main>`, `<section>`), and `useFocusOnPhaseChange`.
   - Verify color is never the sole indicator (every Seized, Penalty, Smuggled, Wiretapped, and Final Minute state pairs color with text label or icon).
   - Compute and report actual WCAG contrast ratios for every text/background pair used in the app.
   - Verify `aria-hidden="true"` on decorative `nucleo-glass` icons and unique SVG IDs across multiple rendered buttons/cards.
   - Check zero layout shift (CLS) when timers, banners, or badges appear.

### Acceptance criteria

- Report lists every animation with duration and reduced-motion behavior.
- Contrast table confirms WCAG AA compliance for all text/background pairs.
- Full keyboard-only session succeeds from Landing to Debrief.

---

## TASK 8: QA, Security/RLS Audit, Hardening & Deployment

**Goal:** Independent review pass assuming bugs exist — find them, fix them, verify Supabase RLS isolation, and prepare production deployment.

### Do

1. **Automated checks:**
   - Run `npm run lint`, `npm run build`, `npm test`, and `npm run preview`; resolve every warning or failure.
2. **Static source audit (report exact search results):**
   - Search `src/` for forbidden colors (`#fff`, `#ffffff`, `#000`, `#000000`, `white`, `black`), Polish diacritics (`ąćęłńóśźżĄĆĘŁŃÓŚŹŻ`), emojis, `lucide-react` remnants, `scale-` classes, `console.log`, `any`, `TODO`, `@ts-ignore`, and unused exports.
3. **Full manual test plan (record results in `docs/manual-test.md`):**
   - Complete 60-minute arc in two tabs on local AND Supabase backends.
   - Simultaneous double-clicks on Ready, Inspection, Buy Power, and Embargo catch.
   - Page reload mid-Passport, mid-Round (reading & playing), mid-Inspection, mid-Black Market, and mid-Last Crossing (verify role & state recovery).
   - Disconnect one tab for 10 seconds while timer runs -> verify auto-pause and auto-resume.
   - Third browser/incognito tab attempting to join a full room -> verify `ROOM_FULL`.
   - **Security test (Supabase):** open DevTools Network tab on Student's browser during a round and confirm Teacher's unseized contraband cards never appear in any HTTP or WebSocket payload; confirm direct `supabase.from('cb_round_cards').select('*')` returns ONLY Student's own cards (plus any seized/wiretapped/revealed cards).
   - Viewport & zoom checks: `1280x720`, `1366x768`, `1920x1080`, `2560x1440`, and `125%` browser zoom.
   - Keyboard-only full playthrough.
4. **Code hardening review:**
   - Audit for stale closures, interval/channel leaks, race conditions around `rev`, error-handling gaps, overly large components, and dead abstractions.
5. **Deployment & documentation:**
   - Add SPA fallback routing for `/room/:code`: `public/_redirects` (`/* /index.html 200` for Netlify/Cloudflare Pages) and `vercel.json` rewrite rule for Vercel.
   - Write `README.md` covering setup, scripts, `.env.local` variables, Supabase Anonymous Auth & migration steps, architecture overview, and how to add new scenes/contraband cards.
6. **Final report:**
   - Defects found and fixed, anything that could not be verified locally, and remaining risks.

### Acceptance criteria

- `npm run lint`, `npm run build`, and `npm test` all pass cleanly.
- `docs/manual-test.md` completed with pass/fail notes.
- RLS secrecy verified on live Supabase project (or explicitly documented if pending user credentials).
