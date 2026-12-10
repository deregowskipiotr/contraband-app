import { describe, expect, it } from 'vitest';

import {
  EMBARGO_SETS,
  FINALE_PROMPTS,
  SCENES,
  STUDENT_CONTRABAND,
  TEACHER_CONTRABAND,
  dealGameContent,
  getFinalePrompt,
  getScene,
} from '@/content';
import { CARDS_PER_ROUND } from '@/domain/constants';
import { RoomError } from '@/domain/errors';
import type { RoundNumber } from '@/domain/types';

const POLISH_DIACRITICS = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
const EMOJI_PATTERN = /\p{Extended_Pictographic}/u;

const wordCount = (value: string): number =>
  value
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

const collectStrings = (obj: unknown): string[] => {
  if (typeof obj === 'string') {
    return [obj];
  }
  if (Array.isArray(obj)) {
    return obj.flatMap(collectStrings);
  }
  if (obj && typeof obj === 'object') {
    return Object.values(obj).flatMap(collectStrings);
  }
  return [];
};

describe('content decks', () => {
  it('meets minimum deck sizes and unique IDs', () => {
    expect(SCENES.length).toBeGreaterThanOrEqual(8);
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(SCENES.length);

    expect(STUDENT_CONTRABAND.length).toBeGreaterThanOrEqual(25);
    expect(new Set(STUDENT_CONTRABAND.map((c) => c.id)).size).toBe(
      STUDENT_CONTRABAND.length,
    );
    expect(STUDENT_CONTRABAND.every((c) => c.role === 'student')).toBe(true);

    expect(TEACHER_CONTRABAND.length).toBeGreaterThanOrEqual(25);
    expect(new Set(TEACHER_CONTRABAND.map((c) => c.id)).size).toBe(
      TEACHER_CONTRABAND.length,
    );
    expect(TEACHER_CONTRABAND.every((c) => c.role === 'teacher')).toBe(true);

    expect(EMBARGO_SETS.length).toBeGreaterThanOrEqual(8);
    for (const set of EMBARGO_SETS) {
      expect(set).toHaveLength(3);
      expect(new Set(set).size).toBe(3);
    }

    expect(FINALE_PROMPTS.length).toBeGreaterThanOrEqual(8);
    expect(new Set(FINALE_PROMPTS.map((p) => p.id)).size).toBe(FINALE_PROMPTS.length);
  });

  it('obeys word limits and contains zero Polish diacritics or emojis', () => {
    const allCards = [...STUDENT_CONTRABAND, ...TEACHER_CONTRABAND];
    for (const card of allCards) {
      expect(wordCount(card.definition)).toBeLessThanOrEqual(18);
      expect(wordCount(card.example)).toBeLessThanOrEqual(22);
    }

    const allText = [
      ...collectStrings(SCENES),
      ...collectStrings(STUDENT_CONTRABAND),
      ...collectStrings(TEACHER_CONTRABAND),
      ...collectStrings(EMBARGO_SETS),
      ...collectStrings(FINALE_PROMPTS),
    ];

    for (const text of allText) {
      expect(text).not.toMatch(POLISH_DIACRITICS);
      expect(text).not.toMatch(EMOJI_PATTERN);
    }
  });

  it('deals 5 distinct scenes, 28 distinct cards across Rounds 1-5, 3 embargo sets, and 1 finale prompt', () => {
    const dealt = dealGameContent('VELVET-42', () => 0.35);

    expect(dealt.sceneIds).toHaveLength(5);
    expect(new Set(dealt.sceneIds).size).toBe(5);
    for (const id of dealt.sceneIds) {
      expect(getScene(id).id).toBe(id);
    }

    expect(dealt.dealtCards).toHaveLength(30);
    expect(new Set(dealt.dealtCards.map((c) => c.cardId)).size).toBe(30);

    const rounds: RoundNumber[] = [1, 2, 3, 4, 5];
    for (const round of rounds) {
      const studentCount = dealt.dealtCards.filter(
        (c) => c.roundNumber === round && c.ownerRole === 'student',
      ).length;
      const teacherCount = dealt.dealtCards.filter(
        (c) => c.roundNumber === round && c.ownerRole === 'teacher',
      ).length;
      expect(studentCount).toBe(CARDS_PER_ROUND[round]);
      expect(teacherCount).toBe(CARDS_PER_ROUND[round]);
    }

    expect(dealt.embargoSets).toHaveLength(3);
    expect(getFinalePrompt(dealt.finalePromptId).id).toBe(dealt.finalePromptId);
  });

  it('throws NOT_FOUND on unknown scene or finale prompt IDs', () => {
    expect(() => getScene('missing')).toThrow(RoomError);
    expect(() => getFinalePrompt('missing')).toThrow(RoomError);
  });
});
