import { describe, expect, it } from 'vitest';

import { formatClock, remainingFromEndsAt, remainingMs } from '@/domain/timer';

describe('timer utilities', () => {
  it('computes non-negative remaining time from ISO endsAt', () => {
    const now = 1_700_000_000_000;
    const endsAt = new Date(now + 45_200).toISOString();
    expect(remainingFromEndsAt(endsAt, now)).toBe(45_200);
    expect(remainingFromEndsAt(endsAt, now + 60_000)).toBe(0);
    expect(remainingFromEndsAt(null, now)).toBeNull();
    expect(remainingFromEndsAt('not-a-date', now)).toBeNull();
  });

  it('computes remainingMs across idle, running, and paused states', () => {
    const now = 1_700_000_000_000;
    const endsAt = new Date(now + 120_000).toISOString();

    expect(remainingMs('idle', endsAt, 10_000, now)).toBeNull();
    expect(remainingMs('running', endsAt, null, now)).toBe(120_000);
    expect(remainingMs('paused', null, 85_000, now)).toBe(85_000);
    expect(remainingMs('paused', null, -500, now)).toBe(0);
    expect(remainingMs('paused', null, null, now)).toBe(0);
  });

  it('formats milliseconds into m:ss rounded up cleanly', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(-1000)).toBe('0:00');
    expect(formatClock(1)).toBe('0:01');
    expect(formatClock(20_000)).toBe('0:20');
    expect(formatClock(60_000)).toBe('1:00');
    expect(formatClock(61_001)).toBe('1:02');
    expect(formatClock(480_000)).toBe('8:00');
  });
});
