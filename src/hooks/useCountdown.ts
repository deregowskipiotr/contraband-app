import { useEffect, useState } from 'react';

import { FINAL_MINUTE_MS } from '@/domain/constants';
import { remainingFromEndsAt, remainingMs } from '@/domain/timer';
import type { TimerStatus } from '@/domain/types';

export interface CountdownResult {
  remainingMs: number | null;
  ended: boolean;
  finalMinute: boolean;
}

export interface SecondaryCountdownResult {
  remainingMs: number | null;
  ended: boolean;
}

interface RunningSnapshot {
  key: string;
  ms: number;
}

const useRunningEndsAt = (
  active: boolean,
  endsAt: string | null,
  clockOffsetMs: number,
): number | null => {
  const key = active && endsAt ? `${endsAt}|${clockOffsetMs}` : null;
  const [snapshot, setSnapshot] = useState<RunningSnapshot | null>(null);

  useEffect(() => {
    if (!key || !endsAt) {
      return;
    }

    let cancelled = false;
    let timeoutId: ReturnType<typeof globalThis.setTimeout> | null = null;

    const tick = () => {
      if (cancelled) {
        return;
      }
      const left = remainingFromEndsAt(endsAt, Date.now() + clockOffsetMs) ?? 0;
      setSnapshot({ key, ms: left });

      if (left <= 0) {
        return;
      }

      const nextDelay = left % 1000 || 1000;
      timeoutId = globalThis.setTimeout(tick, nextDelay);
    };

    timeoutId = globalThis.setTimeout(tick, 0);

    return () => {
      cancelled = true;
      if (timeoutId !== null) {
        globalThis.clearTimeout(timeoutId);
      }
    };
  }, [key, endsAt, clockOffsetMs]);

  if (!key) {
    return null;
  }

  return snapshot && snapshot.key === key ? snapshot.ms : null;
};

export const useCountdown = (
  timerStatus: TimerStatus,
  endsAt: string | null,
  pausedRemainingMs: number | null,
  clockOffsetMs: number,
): CountdownResult => {
  const runningMs = useRunningEndsAt(
    timerStatus === 'running',
    endsAt,
    clockOffsetMs,
  );

  const currentMs =
    timerStatus === 'running'
      ? runningMs
      : remainingMs(timerStatus, endsAt, pausedRemainingMs, 0);

  const ended = currentMs !== null && currentMs <= 0;
  const finalMinute =
    currentMs !== null && currentMs > 0 && currentMs <= FINAL_MINUTE_MS;

  return {
    remainingMs: currentMs,
    ended,
    finalMinute,
  };
};

export const useEndsAtCountdown = (
  endsAt: string | null,
  clockOffsetMs: number,
): SecondaryCountdownResult => {
  const currentMs = useRunningEndsAt(endsAt !== null, endsAt, clockOffsetMs);
  return {
    remainingMs: currentMs,
    ended: endsAt !== null && currentMs !== null && currentMs <= 0,
  };
};
