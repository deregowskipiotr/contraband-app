import { useId } from 'react';
import { IconFlame } from 'nucleo-glass';

import { copy } from '@/copy';
import { formatClock } from '@/domain/timer';
import type { SmokeBombState } from '@/domain/types';
import { useEndsAtCountdown } from '@/hooks/useCountdown';

export interface SmokeBombBannerProps {
  smokeBomb: SmokeBombState | null;
  clockOffsetMs: number;
}

export const SmokeBombBanner = ({
  smokeBomb,
  clockOffsetMs,
}: SmokeBombBannerProps) => {
  const iconId = useId().replace(/:/g, '');
  const { remainingMs, ended } = useEndsAtCountdown(
    smokeBomb?.endsAt ?? null,
    clockOffsetMs,
  );

  if (!smokeBomb || ended) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-3 rounded-sm border border-penalty/45 bg-penalty/10 px-4 py-2.5"
    >
      <div className="flex items-center gap-2.5">
        <IconFlame
          size={18}
          uniqueId={iconId}
          aria-hidden="true"
          className="icon-glass-penalty shrink-0"
        />
        <div>
          <p className="label text-penalty">{copy.round.smokeBombActiveHeading}</p>
          <p className="text-xs text-ink">
            {copy.round.smokeBombPrompt(smokeBomb.activatedBy)}
          </p>
        </div>
      </div>

      <span className="font-display text-lg font-bold tabular-nums text-penalty">
        {remainingMs !== null ? formatClock(remainingMs) : '0:30'}
      </span>
    </div>
  );
};
