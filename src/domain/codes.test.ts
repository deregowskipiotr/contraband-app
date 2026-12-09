import { describe, expect, it } from 'vitest';

import {
  ROOM_CODE_WORDS,
  generateRoomCode,
  isValidCode,
  normalizeCode,
} from '@/domain/codes';

describe('room codes', () => {
  it('provides 128 distinct uppercase words', () => {
    expect(ROOM_CODE_WORDS.length).toBe(128);
    expect(new Set(ROOM_CODE_WORDS).size).toBe(128);
    for (const word of ROOM_CODE_WORDS) {
      expect(word).toMatch(/^[A-Z]{4,8}$/);
    }
  });

  it('normalizes whitespace, case, underscores, and missing hyphens', () => {
    expect(normalizeCode(' velvet 42 ')).toBe('VELVET-42');
    expect(normalizeCode('velvet__42')).toBe('VELVET-42');
    expect(normalizeCode('velvet42')).toBe('VELVET-42');
    expect(normalizeCode('VELVET---07')).toBe('VELVET-07');
  });

  it('validates normalized room codes accurately', () => {
    expect(isValidCode('VELVET-42')).toBe(true);
    expect(isValidCode('amber 09')).toBe(true);
    expect(isValidCode('AB-12')).toBe(false);
    expect(isValidCode('VELVET-123')).toBe(false);
    expect(isValidCode('')).toBe(false);
  });

  it('generates deterministic codes with an injected random generator', () => {
    const seq = [0, 0.42];
    let idx = 0;
    const code = generateRoomCode(() => seq[idx++] ?? 0);
    expect(code).toBe(`${ROOM_CODE_WORDS[0]}-42`);
    expect(isValidCode(code)).toBe(true);
  });
});
