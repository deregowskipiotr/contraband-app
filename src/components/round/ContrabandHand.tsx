import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { IconClipboardCheck, IconEye, IconLock } from 'nucleo-glass';

import { copy } from '@/copy';
import type { RoundCard } from '@/domain/types';

export interface ContrabandHandProps {
  cards: readonly RoundCard[];
  wiretappedCards: readonly RoundCard[];
  canToggleSmuggled: boolean;
  onToggleSmuggled: (roundCardId: string) => void;
}

export const ContrabandHand = ({
  cards,
  wiretappedCards,
  canToggleSmuggled,
  onToggleSmuggled,
}: ContrabandHandProps) => {
  const baseId = useId().replace(/:/g, '');
  const prefersReduced = useReducedMotion();

  return (
    <section
      aria-label={copy.round.privateHoldHeading}
      className="flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconLock
            size={18}
            uniqueId={`${baseId}-hold`}
            aria-hidden="true"
            className="shrink-0"
          />
          <h2 className="font-display text-body font-bold text-ink">
            {copy.round.privateHoldHeading}
          </h2>
        </div>
        <span className="text-xs text-ink-subtle">
          {copy.round.privateHoldSubtext}
        </span>
      </div>

      <div className="flex flex-col gap-2.5">
        {cards.map((card, index) => {
          const isSeized = card.seized;
          const isSmuggled = card.markedSmuggled && !isSeized;

          return (
            <article
              key={card.id}
              className={[
                'surface-obsidian flex flex-col gap-1.5 rounded-sm px-4 py-3',
                isSeized
                  ? 'surface-obsidian-seized'
                  : isSmuggled
                    ? 'surface-obsidian-strong'
                    : '',
              ].join(' ')}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="font-display text-body font-bold leading-snug text-ink">
                  {card.phrase}
                </p>

                {isSeized ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-seized/40 bg-seized/10 px-2 py-0.5 text-[11px] font-semibold tracking-[0.08em] uppercase text-seized">
                    <IconClipboardCheck
                      size={14}
                      uniqueId={`${baseId}-seized-${index}`}
                      aria-hidden="true"
                      className="icon-glass-seized shrink-0"
                    />
                    {card.customsStamped
                      ? `${copy.round.seizedBadge} / ${copy.round.stampedBadge}`
                      : copy.round.seizedBadge}
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canToggleSmuggled}
                    aria-pressed={isSmuggled}
                    onClick={() => onToggleSmuggled(card.id)}
                    className={[
                      'inline-flex min-h-8 shrink-0 cursor-pointer items-center rounded-sm border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ease-out',
                      'disabled:cursor-not-allowed disabled:opacity-45',
                      isSmuggled
                        ? 'border-seized/45 bg-seized/12 text-seized hover:border-seized/65'
                        : 'border-line bg-base/55 text-ink-muted hover:border-line-hover hover:text-ink',
                    ].join(' ')}
                  >
                    {isSmuggled ? copy.round.markedSmuggled : copy.round.markSmuggled}
                  </button>
                )}
              </div>

              <p className="text-xs leading-snug text-ink-muted">{card.definition}</p>
              <p className="text-xs italic leading-snug text-ink-subtle">
                &ldquo;{card.example}&rdquo;
              </p>
            </article>
          );
        })}
      </div>

      {wiretappedCards.length > 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: prefersReduced ? 0 : 0.2, ease: 'easeOut' }}
          className="rounded-sm border border-cherry-bright/45 bg-cherry-wash/75 px-4 py-3"
        >
          <div className="mb-1.5 flex items-center gap-2">
            <IconEye
              size={16}
              uniqueId={`${baseId}-wiretap`}
              aria-hidden="true"
              className="shrink-0"
            />
            <span className="label text-cherry-bright">
              {copy.round.wiretapHeading}
            </span>
            <span className="text-xs text-ink-muted">
              — {copy.round.wiretapSubtext}
            </span>
          </div>

          {wiretappedCards.map((card) => (
            <div key={card.id} className="mt-1">
              <p className="font-display text-sm font-bold text-ink">{card.phrase}</p>
              <p className="text-xs text-ink-muted">{card.definition}</p>
            </div>
          ))}
        </motion.div>
      )}
    </section>
  );
};
