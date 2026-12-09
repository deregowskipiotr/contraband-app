# CONTRABAND — Manual QA & Security Verification Checklist

Use this checklist for end-to-end verification in a live browser (both `local` two-tab mode and `supabase` regular + incognito mode).

## Automated Checks (Completed in Task 8)

- [x] `npx eslint . --max-warnings=0` — passed (0 errors, 0 warnings)
- [x] `npm run build` (`tsc -b && vite build`) — passed
- [x] `npm test` (`vitest run`) — passed (10 test files, 31 tests)
- [x] `npm run preview` — verified serving `/` (HTTP 200)
- [x] Static source audit — 0 forbidden colors, 0 `lucide-react` imports, 0 `scale-` classes, 0 `console.log`, 0 TypeScript `any`, 0 `TODO`/`@ts-ignore`, 0 emojis, 0 Polish diacritics in UI/content

## Live Browser & Supabase Verification (Run Locally with Your Browser)

### 1. Full 60-Minute Arc (Local & Supabase)
- [ ] Open Tab A (Teacher) and Tab B (Student — use an incognito window when testing Supabase so each gets a distinct anonymous `auth.uid()`).
- [ ] Tab A selects **Teacher** -> **Start a room** -> copies invite link -> Tab B opens `/room/<code>` and lands in **Passport Control** as **Student** with 4:00 timer running.
- [ ] Both ready -> **Round 1 (First Crossing)**: Tab A sees 2 Teacher cards; Tab B sees 2 Student cards.
- [ ] Mark a card smuggled privately -> confirm partner does not see it.
- [ ] Call **Inspection!** -> timer pauses -> target selects **Seized** -> card reveals on both screens -> 20s Customs Stamp countdown runs -> Teacher approves stamp (+1) -> timer resumes.
- [ ] Play through **Round 3 (Embargo)** -> catch a banned word (+1, cannot be caught twice).
- [ ] **The Black Market**: buy **Wiretap (4 pts)**, **Smoke Bomb (2 pts)**, and/or **Decoy (2 pts)** -> confirm points deduct cleanly and unaffordable items are disabled.
- [ ] **Round 4 (Rush Hour)**: verify Wiretap reveals 1 opponent card only to the buyer; deploy Smoke Bomb (30s banner on both screens); trigger false alarm with Decoy armed (0 penalty, Decoy consumed).
- [ ] **Round 5 (Lockdown)**: verify `2x Points` badge and doubled scoring (`+4` smuggled/seized, `+2` stamp/embargo/clean getaway, `-2` false alarm).
- [ ] **The Last Crossing**: mark seized items used (`+1` speaker) -> mark final item and confirm **Border Breached (+3 each)** triggers automatically.
- [ ] **Debrief**: verify final tally, click **Copy vocabulary list**, confirm clean formatted text on clipboard, click **Leave room**.

### 2. Concurrency, Reload & Disconnect Resilience
- [ ] Double-click Ready, Inspection, Embargo catch, and Buy Power buttons rapidly -> no duplicate scoring or crashes.
- [ ] Reload mid-Passport, mid-Round (Briefing and Live), mid-Inspection, mid-Black Market, and mid-Last Crossing -> role and state restore cleanly.
- [ ] Press browser **Back** from `/room/:code` to `/` -> confirm room unsubscribes cleanly with no background disconnect pause.
- [ ] Close Tab B for 10+ seconds while round timer runs -> Tab A shows partner offline and auto-pauses (`pauseReason: 'disconnect'`); reopen Tab B and confirm timer auto-resumes.
- [ ] Open a 3rd incognito tab to the active room URL -> confirm **RoomClosedScreen** displays `ROOM_FULL`.

### 3. Supabase RLS Secrecy Audit (DevTools)
- [ ] Apply `0001_cb_schema_and_rls.sql` and `0002_cb_rpc_functions.sql` and run `supabase/tests/smoke.sql`.
- [ ] On the Student's browser during Round 1, inspect DevTools **Network** (Fetch/XHR + WS) and confirm none of the Teacher's unseized cards appear in any response or Realtime frame.
- [ ] Confirm a seized card appears in the Student's payload only **after** `cb_resolve_inspection` marks `seized = true`.

### 4. Viewports, Zoom & Keyboard-Only Play
- [ ] Check `RoundScreen` with zero vertical page scroll at `1280x720`, `1366x768`, `1920x1080`, and `2560x1440`.
- [ ] Check `125%` browser zoom for clean wrapping and zero overlap.
- [ ] Complete Landing -> Round -> Inspection -> Controls Menu -> Debrief using keyboard only (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Arrow` keys, `Escape`), verifying visible `2px` ink focus rings and focus restoration after closing menus/dialogs.
