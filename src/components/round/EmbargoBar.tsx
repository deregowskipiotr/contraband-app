import { useId } from 'react';
import { IconBan } from 'nucleo-glass';

import { copy } from '@/copy';
import type { EmbargoWord } from '@/domain/types';

export interface EmbargoBarProps {
  words: readonly EmbargoWord[];
  disabled: boolean;
  onCatch: (word: string) => void;
}

export const EmbargoBar = ({ words, disabled, onCatch }: EmbargoBarProps) => {
  const iconId = useId().replace(/:/g, '');

  if (words.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={copy.round.embargoHeading}
      className="surface-obsidian flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3"
    >
      <div className="flex items-center gap-2.5">
        <IconBan
          size={18}
          uniqueId={iconId}
          aria-hidden="true"
          className="icon-glass-penalty shrink-0"
        />
        <div>
          <p className="label text-penalty">{copy.round.embargoHeading}</p>
          <p className="text-xs text-ink-subtle">{copy.round.embargoHint}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {words.map((entry) => {
          const isCaught = entry.caughtBy !== null;
          return (
            <button
              key={entry.word}
              type="button"
              disabled={disabled || isCaught}
              onClick={() => onCatch(entry.word)}
              className={[
                'inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-sm border px-3 py-1 text-xs font-semibold transition-colors duration-150 ease-out',
                'disabled:cursor-not-allowed',
                isCaught
                  ? 'border-penalty/30 bg-penalty/10 text-penalty/80 line-through'
                  : 'border-line-strong bg-base/60 text-ink hover:border-penalty/60 hover:bg-penalty/10 hover:text-penalty',
              ].join(' ')}
            >
              <span>{entry.word}</span>
              {entry.caughtBy && (
                <span className="no-underline text-[10px] tracking-[0.06em] uppercase text-penalty">
                  {copy.round.embargoCaughtBy(entry.caughtBy)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
};
