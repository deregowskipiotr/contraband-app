import type { TimerStatus } from '@/domain/types';

export const remainingFromEndsAt = (
  endsAt: string | null,
  serverNowMs: number,
): number | null => {
  if (endsAt === null) {
    return null;
  }
  const endMs = Date.parse(endsAt);
  if (Number.isNaN(endMs)) {
    return null;
  }
  return Math.max(0, endMs - serverNowMs);
};

export const remainingMs = (
  timerStatus: TimerStatus,
  endsAt: string | null,
  pausedRemainingMs: number | null,
  serverNowMs: number,
): number | null => {
  if (timerStatus === 'running') {
    return remainingFromEndsAt(endsAt, serverNowMs);
  }
  if (timerStatus === 'paused') {
    if (pausedRemainingMs === null) {
      return 0;
    }
    return Math.max(0, pausedRemainingMs);
  }
  return null;
};

export const formatClock = (ms: number): string => {
  const safeMs = Math.max(0, ms);
  const totalSeconds = Math.ceil(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
};
