import { describe, expect, it } from 'vitest';

import { dealGameContent } from '@/content';
import {
  CALL_LIMITS,
  CUSTOMS_STAMP_WINDOW_MS,
  ROOM_TTL_MS,
  SEGMENT_DURATION_MS,
  SMOKE_BOMB_WINDOW_MS,
} from '@/domain/constants';
import { RoomError } from '@/domain/errors';
import {
  applyRoomAction,
  createRoomState,
  filterVisibleCards,
  joinRoomState,
} from '@/domain/roomMachine';
import type { GameState, Role } from '@/domain/types';

const START_MS = Date.parse('2026-12-09T15:00:00.000Z');

const createStartedGame = (creatorRole: Role = 'teacher'): GameState => {
  const dealt = dealGameContent('VELVET-42', () => 0.25);
  const created = createRoomState({
    code: 'velvet 42',
    creatorRole,
    dealtCards: dealt.dealtCards,
    sceneIds: dealt.sceneIds,
    embargoSets: dealt.embargoSets,
    finalePromptId: dealt.finalePromptId,
    now: START_MS,
  });
  return joinRoomState(created, START_MS + 10_000);
};

const readyBoth = (
  state: GameState,
  now: number,
  order: readonly [Role, Role] = ['teacher', 'student'],
  random: () => number = () => 0,
): GameState => {
  const first = applyRoomAction(
    state,
    { type: 'ready', role: order[0] },
    order[0],
    now,
    random,
  );
  return applyRoomAction(
    first,
    { type: 'ready', role: order[1] },
    order[1],
    now + 500,
    random,
  );
};

describe('roomMachine', () => {
  it('supports creator choosing student or teacher and assigns joiner to the opposite role', () => {
    const dealt = dealGameContent('AMBER-08', () => 0.1);
    const createdByStudent = createRoomState({
      code: 'AMBER-08',
      creatorRole: 'student',
      dealtCards: dealt.dealtCards,
      sceneIds: dealt.sceneIds,
      embargoSets: dealt.embargoSets,
      finalePromptId: dealt.finalePromptId,
      now: START_MS,
    });

    expect(createdByStudent.room.phase).toBe('lobby');
    expect(createdByStudent.room.joinedStudent).toBe(true);
    expect(createdByStudent.room.joinedTeacher).toBe(false);

    const joined = joinRoomState(createdByStudent, START_MS + 5_000);
    expect(joined.room.phase).toBe('passport');
    expect(joined.room.joinedTeacher).toBe(true);
    expect(joined.room.joinedStudent).toBe(true);
    expect(joined.room.timerStatus).toBe('running');
    expect(joined.room.endsAt).toBe(
      new Date(START_MS + 5_000 + SEGMENT_DURATION_MS.passport).toISOString(),
    );

    expect(() => joinRoomState(joined, START_MS + 6_000)).toThrowError(RoomError);
    try {
      joinRoomState(joined, START_MS + 6_000);
    } catch (err) {
      expect((err as RoomError).code).toBe('ROOM_FULL');
    }
  });

  it('enforces EXPIRED on join and actions past TTL', () => {
    const state = createStartedGame();
    const expiredNow = START_MS + ROOM_TTL_MS + 20_000;

    expect(() =>
      applyRoomAction(state, { type: 'ready', role: 'teacher' }, 'teacher', expiredNow),
    ).toThrowError(RoomError);

    try {
      applyRoomAction(state, { type: 'ready', role: 'teacher' }, 'teacher', expiredNow);
    } catch (err) {
      expect((err as RoomError).code).toBe('EXPIRED');
    }
  });

  it('enforces UNAUTHORIZED when acting as another role or calling teacher-only actions as student', () => {
    let state = createStartedGame();

    expect(() =>
      applyRoomAction(state, { type: 'ready', role: 'teacher' }, 'student', START_MS + 20_000),
    ).toThrowError(RoomError);

    state = readyBoth(state, START_MS + 20_000);
    state = readyBoth(state, START_MS + 30_000);

    try {
      applyRoomAction(state, { type: 'awardCleanGetaway' }, 'student', START_MS + 40_000);
      expect.unreachable('should have thrown UNAUTHORIZED');
    } catch (err) {
      expect((err as RoomError).code).toBe('UNAUTHORIZED');
    }
  });

  it('hides opponent and future-round cards via filterVisibleCards (RLS parity)', () => {
    let state = createStartedGame();

    // Passport Control: zero cards visible to either role
    expect(filterVisibleCards(state.room, state.cards, 'teacher')).toHaveLength(0);
    expect(filterVisibleCards(state.room, state.cards, 'student')).toHaveLength(0);

    // Move to Round 1 briefing
    state = readyBoth(state, START_MS + 20_000);
    const teacherVisible = filterVisibleCards(state.room, state.cards, 'teacher');
    const studentVisible = filterVisibleCards(state.room, state.cards, 'student');

    expect(teacherVisible).toHaveLength(2);
    expect(teacherVisible.every((c) => c.ownerRole === 'teacher' && c.roundNumber === 1)).toBe(true);
    expect(studentVisible).toHaveLength(2);
    expect(studentVisible.every((c) => c.ownerRole === 'student' && c.roundNumber === 1)).toBe(true);
  });

  it('plays a complete 60-minute arc with scoring, powers, Round 5 2x, and Border Breached', () => {
    let t = START_MS + 20_000;
    let state = createStartedGame('teacher');

    // Passport -> Round 1 reading -> Round 1 running (test both ready orders)
    state = readyBoth(state, t, ['student', 'teacher']);
    expect(state.room.phase).toBe('round');
    expect(state.room.roundNumber).toBe(1);
    expect(state.room.timerStatus).toBe('idle');

    t += 15_000;
    state = readyBoth(state, t, ['teacher', 'student']);
    expect(state.room.timerStatus).toBe('running');
    expect(state.room.callsLeftTeacher).toBe(CALL_LIMITS.teacher);
    expect(state.room.callsLeftStudent).toBe(CALL_LIMITS.student);

    // Double ready is an idempotent no-op
    expect(applyRoomAction(state, { type: 'ready', role: 'teacher' }, 'teacher', t + 100)).toBe(
      state,
    );

    // Pause, addTime, resume
    t += 10_000;
    state = applyRoomAction(state, { type: 'pause', reason: 'manual' }, 'teacher', t);
    expect(state.room.timerStatus).toBe('paused');
    const savedPaused = state.room.pausedRemainingMs ?? 0;

    state = applyRoomAction(state, { type: 'addTime', seconds: 999 }, 'teacher', t + 1_000);
    expect(state.room.pausedRemainingMs).toBe(savedPaused + 600_000); // clamped to 600s

    state = applyRoomAction(state, { type: 'resume' }, 'student', t + 2_000);
    expect(state.room.timerStatus).toBe('running');

    // Student marks 1 card smuggled; Teacher marks 1 card smuggled
    const studentR1Cards = state.cards.filter(
      (c) => c.roundNumber === 1 && c.ownerRole === 'student',
    );
    const teacherR1Cards = state.cards.filter(
      (c) => c.roundNumber === 1 && c.ownerRole === 'teacher',
    );
    state = applyRoomAction(
      state,
      { type: 'toggleSmuggled', role: 'student', roundCardId: studentR1Cards[0].id },
      'student',
      t + 3_000,
    );
    state = applyRoomAction(
      state,
      { type: 'toggleSmuggled', role: 'teacher', roundCardId: teacherR1Cards[0].id },
      'teacher',
      t + 4_000,
    );

    // Student calls inspection on Teacher -> Seized + 20s Customs Stamp approved (+2 +1 = +3)
    t += 5_000;
    state = applyRoomAction(state, { type: 'callInspection', caller: 'student' }, 'student', t);
    expect(state.room.callsLeftStudent).toBe(3);
    expect(state.room.timerStatus).toBe('paused');
    expect(state.room.pauseReason).toBe('inspection');
    expect(state.room.inspection?.stage).toBe('awaiting_verdict');

    // Resume blocked while inspection active
    expect(applyRoomAction(state, { type: 'resume' }, 'teacher', t + 500)).toBe(state);

    t += 2_000;
    state = applyRoomAction(
      state,
      {
        type: 'resolveInspection',
        target: 'teacher',
        verdict: 'seized',
        seizedCardId: teacherR1Cards[1].id,
      },
      'teacher',
      t,
    );
    expect(state.room.scoreStudent).toBe(2);
    expect(state.room.inspection?.stage).toBe('customs_stamp');
    expect(state.room.inspection?.stampEndsAt).toBe(
      new Date(t + CUSTOMS_STAMP_WINDOW_MS).toISOString(),
    );
    // Seized card is now visible to Student!
    expect(
      filterVisibleCards(state.room, state.cards, 'student').some(
        (c) => c.id === teacherR1Cards[1].id && c.seized,
      ),
    ).toBe(true);

    t += 5_000;
    state = applyRoomAction(state, { type: 'resolveCustomsStamp', approved: true }, 'teacher', t);
    expect(state.room.scoreStudent).toBe(3);
    expect(state.room.inspection).toBeNull();
    expect(state.room.timerStatus).toBe('running');

    // Teacher awards Clean Getaway x2 (3rd is capped no-op) -> Student +2 (= 5)
    state = applyRoomAction(state, { type: 'awardCleanGetaway' }, 'teacher', t + 1_000);
    state = applyRoomAction(state, { type: 'awardCleanGetaway' }, 'teacher', t + 2_000);
    const capped = applyRoomAction(state, { type: 'awardCleanGetaway' }, 'teacher', t + 3_000);
    expect(capped).toBe(state);
    expect(state.room.scoreStudent).toBe(5);

    // End Round 1 -> Student gets +2 for uncaught smuggled card (total 7), Teacher gets +2 (total 2)
    t += 10_000;
    state = applyRoomAction(state, { type: 'endRound' }, 'teacher', t);
    expect(state.room.phase).toBe('round_summary');
    expect(state.room.scoreStudent).toBe(7);
    expect(state.room.scoreTeacher).toBe(2);

    // Teacher reveals disputed hidden card in round_summary
    const unrevealedStudentCard = studentR1Cards[1].id;
    state = applyRoomAction(
      state,
      { type: 'revealDisputedCard', roundCardId: unrevealedStudentCard },
      'teacher',
      t + 1_000,
    );
    expect(
      filterVisibleCards(state.room, state.cards, 'teacher').some(
        (c) => c.id === unrevealedStudentCard,
      ),
    ).toBe(true);

    // Advance to Round 2 -> quick play -> Round 3 (Embargo active!)
    t += 5_000;
    state = readyBoth(state, t);
    expect(state.room.phase).toBe('round');
    expect(state.room.roundNumber).toBe(2);
    expect(state.room.embargoWords).toHaveLength(0);

    state = readyBoth(state, t + 2_000);
    // Teacher seizes 1 Student card in R2 (+2 -> Teacher = 4)
    const studentR2Card = state.cards.find(
      (c) => c.roundNumber === 2 && c.ownerRole === 'student',
    )!;
    state = applyRoomAction(state, { type: 'callInspection', caller: 'teacher' }, 'teacher', t + 3_000);
    state = applyRoomAction(
      state,
      {
        type: 'resolveInspection',
        target: 'student',
        verdict: 'seized',
        seizedCardId: studentR2Card.id,
      },
      'student',
      t + 4_000,
    );
    state = applyRoomAction(state, { type: 'resolveCustomsStamp', approved: false }, 'teacher', t + 5_000);
    expect(state.room.scoreTeacher).toBe(4);

    state = applyRoomAction(state, { type: 'endRound' }, 'teacher', t + 6_000);
    state = readyBoth(state, t + 7_000);

    // Round 3: Embargo
    expect(state.room.roundNumber).toBe(3);
    expect(state.room.embargoWords).toHaveLength(3);
    state = readyBoth(state, t + 8_000);

    const embargoWord = state.room.embargoWords[0].word;
    state = applyRoomAction(
      state,
      { type: 'catchEmbargo', catcher: 'teacher', word: embargoWord.toUpperCase() },
      'teacher',
      t + 9_000,
    );
    expect(state.room.scoreTeacher).toBe(5);
    // Catching same embargo word twice is a no-op
    expect(
      applyRoomAction(
        state,
        { type: 'catchEmbargo', catcher: 'student', word: embargoWord },
        'student',
        t + 9_500,
      ),
    ).toBe(state);

    // End Round 3 -> Black Market
    state = applyRoomAction(state, { type: 'endRound' }, 'teacher', t + 10_000);
    state = readyBoth(state, t + 11_000);
    expect(state.room.phase).toBe('black_market');

    // Student has 7 pts: buys Wiretap (4) + Decoy (2) = 6 pts spent -> 1 pt left
    state = applyRoomAction(state, { type: 'buyPower', role: 'student', power: 'wiretap' }, 'student', t + 12_000);
    state = applyRoomAction(state, { type: 'buyPower', role: 'student', power: 'decoy' }, 'student', t + 12_500);
    expect(state.room.scoreStudent).toBe(1);

    // Student cannot afford Smoke Bomb (2 pts) -> INSUFFICIENT_POINTS
    try {
      applyRoomAction(state, { type: 'buyPower', role: 'student', power: 'smoke_bomb' }, 'student', t + 13_000);
      expect.unreachable('should have thrown INSUFFICIENT_POINTS');
    } catch (err) {
      expect((err as RoomError).code).toBe('INSUFFICIENT_POINTS');
    }

    // Teacher has 5 pts: buys Smoke Bomb (2) -> 3 pts left
    state = applyRoomAction(state, { type: 'buyPower', role: 'teacher', power: 'smoke_bomb' }, 'teacher', t + 13_500);
    expect(state.room.scoreTeacher).toBe(3);

    // Ready in Black Market -> Round 4 reading -> running (triggers Student's Wiretap!)
    state = readyBoth(state, t + 14_000);
    expect(state.room.phase).toBe('round');
    expect(state.room.roundNumber).toBe(4);
    state = readyBoth(state, t + 15_000, ['teacher', 'student'], () => 0.5);

    expect(state.room.powers.student.wiretap).toBe('used');
    const studentVisibleR4 = filterVisibleCards(state.room, state.cards, 'student').filter(
      (c) => c.roundNumber === 4 && c.ownerRole === 'teacher',
    );
    expect(studentVisibleR4).toHaveLength(1);
    expect(studentVisibleR4[0].wiretapped).toBe(true);

    // Teacher does NOT see that their own card is wiretapped
    const teacherVisibleR4 = filterVisibleCards(state.room, state.cards, 'teacher').filter(
      (c) => c.roundNumber === 4 && c.ownerRole === 'teacher',
    );
    expect(teacherVisibleR4.every((c) => !c.wiretapped)).toBe(true);

    // Teacher triggers Smoke Bomb (30s)
    const bombAt = t + 16_000;
    state = applyRoomAction(state, { type: 'useSmokeBomb', role: 'teacher' }, 'teacher', bombAt);
    expect(state.room.powers.teacher.smoke_bomb).toBe('used');
    expect(state.room.smokeBomb?.endsAt).toBe(
      new Date(bombAt + SMOKE_BOMB_WINDOW_MS).toISOString(),
    );

    // Student calls false alarm -> Decoy absorbs penalty (score stays 1, decoy becomes 'used')
    state = applyRoomAction(state, { type: 'callInspection', caller: 'student' }, 'student', t + 17_000);
    state = applyRoomAction(
      state,
      { type: 'resolveInspection', target: 'teacher', verdict: 'clear' },
      'teacher',
      t + 18_000,
    );
    expect(state.room.scoreStudent).toBe(1);
    expect(state.room.powers.student.decoy).toBe('used');

    // End Round 4 -> Round 5 (Lockdown: 2x points!)
    state = applyRoomAction(state, { type: 'endRound' }, 'teacher', t + 19_000);
    state = readyBoth(state, t + 20_000);
    expect(state.room.roundNumber).toBe(5);
    state = readyBoth(state, t + 21_000);

    // Teacher false alarm in Round 5 -> -2 pts (3 -> 1)
    state = applyRoomAction(state, { type: 'callInspection', caller: 'teacher' }, 'teacher', t + 22_000);
    state = applyRoomAction(
      state,
      { type: 'resolveInspection', target: 'student', verdict: 'clear' },
      'student',
      t + 23_000,
    );
    expect(state.room.scoreTeacher).toBe(1);

    // Student smuggles 1 card in Round 5 -> +4 pts on endRound (1 -> 5)
    const studentR5Card = state.cards.find(
      (c) => c.roundNumber === 5 && c.ownerRole === 'student',
    )!;
    state = applyRoomAction(
      state,
      { type: 'toggleSmuggled', role: 'student', roundCardId: studentR5Card.id },
      'student',
      t + 24_000,
    );
    state = applyRoomAction(state, { type: 'endRound' }, 'teacher', t + 25_000);
    expect(state.room.scoreStudent).toBe(5);

    // Advance from Round 5 summary -> Last Crossing (2 seized items total)
    state = readyBoth(state, t + 26_000);
    expect(state.room.phase).toBe('last_crossing');
    expect(state.room.finaleCardIds).toHaveLength(2);

    // Mark both seized items used -> +1 each + Border Breached (+3 to BOTH!)
    state = applyRoomAction(
      state,
      { type: 'markFinaleItem', roundCardId: state.room.finaleCardIds[0], usedBy: 'student' },
      'teacher',
      t + 27_000,
    );
    expect(state.room.scoreStudent).toBe(6);
    expect(state.room.scoreTeacher).toBe(1);

    state = applyRoomAction(
      state,
      { type: 'markFinaleItem', roundCardId: state.room.finaleCardIds[1], usedBy: 'teacher' },
      'teacher',
      t + 28_000,
    );
    // Teacher: 1 + 1 + 3 = 5; Student: 6 + 3 = 9
    expect(state.room.scoreTeacher).toBe(5);
    expect(state.room.scoreStudent).toBe(9);
    expect(state.room.events.some((e) => e.kind === 'border_breached')).toBe(true);

    // Advance to Debrief
    state = applyRoomAction(state, { type: 'advancePhase' }, 'teacher', t + 29_000);
    expect(state.room.phase).toBe('debrief');
    expect(state.room.timerStatus).toBe('idle');
  });

  it('uses fallback recovered goods in Last Crossing when 0 cards were seized', () => {
    let t = START_MS + 10_000;
    let state = createStartedGame('teacher');

    // Fast-forward through all 5 rounds with zero seizures
    state = applyRoomAction(state, { type: 'advancePhase' }, 'teacher', t); // passport -> R1
    for (let r = 1; r <= 5; r += 1) {
      t += 5_000;
      state = readyBoth(state, t); // reading -> running
      t += 5_000;
      state = applyRoomAction(state, { type: 'endRound' }, 'teacher', t); // -> round_summary
      t += 5_000;
      state = applyRoomAction(state, { type: 'advancePhase' }, 'teacher', t); // next / black_market / last_crossing
      if (state.room.phase === 'black_market') {
        t += 5_000;
        state = applyRoomAction(state, { type: 'advancePhase' }, 'teacher', t); // -> R4
      }
    }

    expect(state.room.phase).toBe('last_crossing');
    expect(state.room.finaleCardIds).toHaveLength(4);
    for (const id of state.room.finaleCardIds) {
      expect(
        filterVisibleCards(state.room, state.cards, 'student').some((c) => c.id === id),
      ).toBe(true);
      expect(
        filterVisibleCards(state.room, state.cards, 'teacher').some((c) => c.id === id),
      ).toBe(true);
    }
  });
});
