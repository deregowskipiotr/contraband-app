# CONTRABAND — Manual Verification Guide

This checklist is updated as screens and backends are added (Tasks 3 through 8).

## Local Backend Two-Tab Smoke Procedure

1. Ensure `.env.local` is unset or has `VITE_ROOM_BACKEND=local`.
2. Start the dev server: `npm run dev`.
3. Open the app URL in **Tab A** (Teacher) and **Tab B** (Student).
4. **Create & Join:**
   - In Tab A, choose **Teacher** and start a room. Copy the room code/link.
   - In Tab B, join with the room code.
   - Confirm both tabs transition to **Passport Control** with the 4:00 timer running and both show partner online.
5. **Reload Recovery:**
   - Reload Tab B mid-Passport Control; confirm it automatically reclaims the **Student** role via `localStorage` (`contraband:role:<code>`).
6. **Secrecy & Inspection:**
   - Advance to Round 1 (`First Crossing`). Confirm Tab A sees only Teacher cards (2) and Tab B sees only Student cards (2).
   - Both click Ready to start the 8:00 timer.
   - Tab B marks a card smuggled privately; verify Tab A does not see it.
   - Tab B calls **Inspection!** -> timer pauses -> Tab A selects a card as **Seized** -> card reveals on both tabs and 20s Customs Stamp countdown begins -> Tab A approves stamp -> timer resumes.
7. **Disconnect Auto-Pause:**
   - Close Tab B for 10 seconds while the round timer runs.
   - Confirm Tab A detects partner offline after 6s and auto-pauses 5s later (`pauseReason: 'disconnect'`).
   - Reopen the room URL in Tab B and confirm the round timer auto-resumes.
8. **Progression through Finale:**
   - Play through Round 3 (Embargo catches), Black Market (purchase Wiretap / Smoke Bomb / Decoy), Round 4 (Wiretap reveals 1 opponent card; Smoke Bomb 30s banner; Decoy absorbs false alarm), Round 5 (verify 2x points), Last Crossing (reuse seized items + Border Breached +3 bonus), and Debrief (copy Seized Goods vocabulary list).
