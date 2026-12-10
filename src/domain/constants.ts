import type { PowerType, Role, RoundNumber } from '@/domain/types';

export const SEGMENT_DURATION_MS = {
  passport: 240_000,
  round: 480_000,
  black_market: 180_000,
  last_crossing: 540_000,
  debrief: 240_000,
} as const;

export const CUSTOMS_STAMP_WINDOW_MS = 20_000;
export const SMOKE_BOMB_WINDOW_MS = 30_000;
export const FINAL_MINUTE_MS = 60_000;
export const DISCONNECT_PAUSE_DELAY_MS = 5_000;
export const ROOM_TTL_MS = 12 * 60 * 60 * 1000;

export const ADD_TIME_MIN_SECONDS = 1;
export const ADD_TIME_MAX_SECONDS = 600;

export const CALL_LIMITS: Record<Role, number> = {
  teacher: 3,
  student: 4,
};

export const CARDS_PER_ROUND: Record<RoundNumber, number> = {
  1: 3,
  2: 3,
  3: 3,
  4: 3,
  5: 3,
};

export const MAX_CLEAN_GETAWAYS_PER_ROUND = 2;
export const FINALE_FALLBACK_CARD_COUNT = 4;

export const POWER_COSTS: Record<PowerType, number> = {
  wiretap: 4,
  smoke_bomb: 2,
  decoy: 2,
};

export const SCORE_VALUES = {
  smuggled: 2,
  seized: 2,
  customsStamp: 1,
  falseAlarmPenalty: 1,
  embargoCatch: 1,
  cleanGetaway: 1,
  finaleItem: 1,
  borderBreachedBonus: 3,
} as const;

export const ROUND_TITLES: Record<RoundNumber, string> = {
  1: 'First Crossing',
  2: 'Tighter Border',
  3: 'Embargo',
  4: 'Rush Hour',
  5: 'Lockdown',
};

export const TEACHER_PRESSURE_MOVES = [
  'Prove it.',
  'Why would anyone do that?',
  'What happened next?',
] as const;

export const oppositeRole = (role: Role): Role =>
  role === 'teacher' ? 'student' : 'teacher';

export const scoreMultiplierForRound = (roundNumber: RoundNumber): number =>
  roundNumber === 5 ? 2 : 1;
