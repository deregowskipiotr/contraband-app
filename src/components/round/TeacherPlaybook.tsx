import { useId, useState } from 'react';
import { IconClipboardCheck } from 'nucleo-glass';

import { copy } from '@/copy';
import {
  MAX_CLEAN_GETAWAYS_PER_ROUND,
  TEACHER_PRESSURE_MOVES,
} from '@/domain/constants';
import type { RoundNumber } from '@/domain/types';

export interface TeacherPlaybookProps {
  roundNumber: RoundNumber;
  cleanGetawaysUsed: number;
  multiplier: number;
  canAwardCleanGetaway: boolean;
  onAwardCleanGetaway: () => void;
}

export const TeacherPlaybook = ({
  roundNumber,
  cleanGetawaysUsed,
  multiplier,
  canAwardCleanGetaway,
  onAwardCleanGetaway,
}: TeacherPlaybookProps) => {
  const iconId = useId().replace(/:/g, '');
  const [checkedByRound, setCheckedByRound] = useState<
    Record<number, readonly string[]>
  >({});

  const checkedMoves = checkedByRound[roundNumber] ?? [];

  const toggleMove = (move: string): void => {
    setCheckedByRound((prev) => {
      const existing = prev[roundNumber] ?? [];
      const next = existing.includes(move)
        ? existing.filter((item) => item !== move)
        : [...existing, move];
      return { ...prev, [roundNumber]: next };
    });
  };

  const getawayCapped = cleanGetawaysUsed >= MAX_CLEAN_GETAWAYS_PER_ROUND;

  return (
    <section
      aria-label={copy.round.teacherPlaybookHeading}
      className="rounded-sm border border-line bg-raised/85 px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="label">{copy.round.teacherPlaybookHeading}</span>

        <button
          type="button"
          disabled={!canAwardCleanGetaway || getawayCapped}
          onClick={onAwardCleanGetaway}
          className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-sm border border-seized/40 bg-seized/10 px-2.5 py-1 text-xs font-semibold text-seized transition-colors duration-150 ease-out hover:border-seized/65 hover:bg-seized/15 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <IconClipboardCheck
            size={14}
            uniqueId={iconId}
            aria-hidden="true"
            className="icon-glass-seized shrink-0"
          />
          <span>
            {copy.round.cleanGetawayButton} (+{multiplier}){' '}
            {copy.round.cleanGetawayCount(
              cleanGetawaysUsed,
              MAX_CLEAN_GETAWAYS_PER_ROUND,
            )}
          </span>
        </button>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="text-xs text-ink-subtle">{copy.round.pressureMovesLabel}:</span>
        {TEACHER_PRESSURE_MOVES.map((move) => {
          const used = checkedMoves.includes(move);
          return (
            <button
              key={move}
              type="button"
              aria-pressed={used}
              onClick={() => toggleMove(move)}
              className={[
                'cursor-pointer rounded-sm border px-2 py-0.5 text-xs transition-colors duration-150 ease-out',
                used
                  ? 'border-line bg-base/40 text-ink-subtle line-through'
                  : 'border-line-strong bg-smoke text-ink-muted hover:border-line-hover hover:text-ink',
              ].join(' ')}
            >
              {move}
            </button>
          );
        })}
      </div>
    </section>
  );
};
