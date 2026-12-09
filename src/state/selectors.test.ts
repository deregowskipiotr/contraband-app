import { describe, expect, it } from 'vitest';

import { dealGameContent } from '@/content';
import {
  applyRoomAction,
  createRoomState,
  filterVisibleCards,
  joinRoomState,
} from '@/domain/roomMachine';
import {
  selectActiveInspectionCard,
  selectCanCallInspection,
  selectCurrentScene,
  selectFinaleItems,
  selectFinalePrompt,
  selectIAmReady,
  selectIsReading,
  selectIsTeacher,
  selectMyCallsLeft,
  selectMyCardsForRound,
  selectMyScore,
  selectPartnerReady,
  selectPartnerScore,
  selectScoreMultiplier,
  selectSeizedGoods,
} from '@/state/selectors';

const START_MS = Date.parse('2026-12-09T15:00:00.000Z');

describe('selectors', () => {
  it('derives scene, private cards, readiness, inspection state, and finale items cleanly', () => {
    const dealt = dealGameContent('VELVET-42', () => 0.2);
    let state = createRoomState({
      code: 'VELVET-42',
      creatorRole: 'teacher',
      dealtCards: dealt.dealtCards,
      sceneIds: dealt.sceneIds,
      embargoSets: dealt.embargoSets,
      finalePromptId: dealt.finalePromptId,
      now: START_MS,
    });
    state = joinRoomState(state, START_MS + 1_000);
    state = applyRoomAction(state, { type: 'advancePhase' }, 'teacher', START_MS + 2_000);

    const studentCards = filterVisibleCards(state.room, state.cards, 'student');
    const studentView = {
      room: state.room,
      cards: studentCards,
      role: 'student' as const,
    };

    expect(selectIsTeacher(studentView)).toBe(false);
    expect(selectIsReading(studentView)).toBe(true);
    expect(selectCurrentScene(studentView)?.id).toBe(state.room.sceneIds[0]);
    expect(selectFinalePrompt(studentView)?.id).toBe(state.room.finalePromptId);
    expect(selectMyCardsForRound(studentView)).toHaveLength(2);
    expect(selectMyCallsLeft(studentView)).toBe(4);
    expect(selectCanCallInspection(studentView)).toBe(false); // reading, not running
    expect(selectScoreMultiplier(studentView)).toBe(1);

    // Teacher marks ready
    state = applyRoomAction(
      state,
      { type: 'ready', role: 'teacher' },
      'teacher',
      START_MS + 3_000,
    );
    expect(
      selectPartnerReady({ room: state.room, role: 'student' }),
    ).toBe(true);
    expect(
      selectIAmReady({ room: state.room, role: 'student' }),
    ).toBe(false);

    // Student marks ready -> round running -> student calls inspection & seizes a teacher card
    state = applyRoomAction(
      state,
      { type: 'ready', role: 'student' },
      'student',
      START_MS + 4_000,
    );
    expect(
      selectCanCallInspection({
        room: state.room,
        role: 'student',
      }),
    ).toBe(true);

    const teacherCard = state.cards.find(
      (c) => c.roundNumber === 1 && c.ownerRole === 'teacher',
    )!;
    state = applyRoomAction(
      state,
      { type: 'callInspection', caller: 'student' },
      'student',
      START_MS + 5_000,
    );
    state = applyRoomAction(
      state,
      {
        type: 'resolveInspection',
        target: 'teacher',
        verdict: 'seized',
        seizedCardId: teacherCard.id,
      },
      'teacher',
      START_MS + 6_000,
    );

    const visibleAfterSeizure = filterVisibleCards(state.room, state.cards, 'student');
    expect(selectMyScore({ room: state.room, role: 'student' })).toBe(2);
    expect(selectPartnerScore({ room: state.room, role: 'student' })).toBe(0);
    expect(selectSeizedGoods({ cards: visibleAfterSeizure })).toHaveLength(1);
    expect(
      selectActiveInspectionCard({
        room: state.room,
        cards: visibleAfterSeizure,
      })?.id,
    ).toBe(teacherCard.id);
    expect(
      selectFinaleItems({ room: state.room, cards: visibleAfterSeizure }),
    ).toHaveLength(0);
  });
});
