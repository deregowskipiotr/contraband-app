import { useEffect, useRef, useState } from 'react';

import { copy } from '@/copy';
import { formatClock } from '@/domain/timer';
import type { PauseReason, TimerStatus } from '@/domain/types';
import { useCountdown } from '@/hooks/useCountdown';

export interface TimerDisplayProps {
  timerStatus: TimerStatus;
  endsAt: string | null;
  pausedRemainingMs: number | null;
  pauseReason: PauseReason | null;
  clockOffsetMs: number;
  compact?: boolean;
}

export const TimerDisplay = ({
  timerStatus,
  endsAt,
  pausedRemainingMs,
  pauseReason,
  clockOffsetMs,
  compact = false,
}: TimerDisplayProps) => {
  const { remainingMs, ended, finalMinute } = useCountdown(
    timerStatus,
    endsAt,
    pausedRemainingMs,
    clockOffsetMs,
  );

  const [announcement, setAnnouncement] = useState('');
  const prevStatusRef = useRef<TimerStatus>(timerStatus);
  const announcedFinalRef = useRef(false);
  const announcedEndRef = useRef(false);

  useEffect(() => {
    let nextMessage: string | null = null;

    if (prevStatusRef.current !== 'running' && timerStatus === 'running') {
      announcedFinalRef.current = false;
      announcedEndRef.current = false;
      nextMessage = copy.a11y.timerStarted;
    } else if (finalMinute && !announcedFinalRef.current) {
      announcedFinalRef.current = true;
      nextMessage = copy.a11y.oneMinuteLeft;
    } else if (ended && timerStatus === 'running' && !announcedEndRef.current) {
      announcedEndRef.current = true;
      nextMessage = copy.a11y.timesUp;
    }

    prevStatusRef.current = timerStatus;

    if (nextMessage !== null) {
      const msg = nextMessage;
      const id = globalThis.setTimeout(() => setAnnouncement(msg), 0);
      return () => globalThis.clearTimeout(id);
    }
  }, [timerStatus, finalMinute, ended]);

  const clockText = remainingMs !== null ? formatClock(remainingMs) : '--:--';
  const isUrgent = timerStatus === 'running' && (finalMinute || ended);

  return (
    <div className="flex items-center gap-3">
      <div
        role="timer"
        aria-live="off"
        className={[
          'font-display font-bold tracking-[-0.02em] tabular-nums',
          compact ? 'text-2xl' : 'text-3xl',
          isUrgent ? 'text-cherry-bright' : 'text-ink',
        ].join(' ')}
      >
        {clockText}
      </div>

      {timerStatus === 'running' && ended && (
        <span className="rounded-sm border border-cherry-bright/45 bg-cherry-wash px-2 py-0.5 text-xs font-semibold tracking-[0.08em] uppercase text-cherry-bright">
          {copy.timer.timesUp}
        </span>
      )}

      {timerStatus === 'running' && !ended && finalMinute && (
        <span className="rounded-sm border border-cherry-bright/45 bg-cherry-wash px-2 py-0.5 text-xs font-semibold tracking-[0.08em] uppercase text-cherry-bright">
          {copy.timer.finalMinute}
        </span>
      )}

      {timerStatus === 'paused' && pauseReason && (
        <span className="rounded-sm border border-penalty/40 bg-penalty/10 px-2 py-0.5 text-xs font-semibold text-penalty">
          {copy.timer.pausedBy[pauseReason]}
        </span>
      )}

      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
};
