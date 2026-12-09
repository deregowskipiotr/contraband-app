import { useId, useRef } from 'react';
import { IconArrowBoldRight, IconClipboardCheck, IconEye, IconLock } from 'nucleo-glass';

import { Button } from '@/components/Button';
import { copy } from '@/copy';
import { ROUND_TITLES, scoreMultiplierForRound } from '@/domain/constants';
import type { Role, RoomState, RoundCard, RoundEvent } from '@/domain/types';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';

export interface RoundSummaryScreenProps {
  room: RoomState;
  role: Role;
  cards: readonly RoundCard[];
  roundEvents: readonly RoundEvent[];
  iAmReady: boolean;
  partnerReady: boolean;
  onRevealDisputedCard: (roundCardId: string) => void;
  onReady: () => void;
}

const formatDelta = (delta: number): string =>
  delta > 0 ? `+${delta}` : String(delta);

export const RoundSummaryScreen = ({
  room,
  role,
  cards,
  roundEvents,
  iAmReady,
  partnerReady,
  onRevealDisputedCard,
  onReady,
}: RoundSummaryScreenProps) => {
  const baseId = useId().replace(/:/g, '');
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useFocusOnPhaseChange(headingRef, `summary-${room.roundNumber}-${room.code}`);

  const multiplier = scoreMultiplierForRound(room.roundNumber);
  const roundCards = cards.filter((card) => card.roundNumber === room.roundNumber);
  const smuggledCards = roundCards.filter(
    (card) => card.markedSmuggled && !card.seized && card.revealedAt !== null,
  );
  const seizedCards = roundCards.filter((card) => card.seized);
  const unrevealedCards = roundCards.filter((card) => card.revealedAt === null);

  const nextLabel =
    room.roundNumber === 3
      ? copy.roundSummary.readyBlackMarket
      : room.roundNumber === 5
        ? copy.roundSummary.readyLastCrossing
        : copy.roundSummary.readyNextRound(room.roundNumber + 1);

  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
          <div>
            <p className="label">{copy.roundSummary.eyebrow(room.roundNumber)}</p>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="mt-1 font-display text-title font-bold text-ink outline-none"
            >
              {copy.roundSummary.heading(ROUND_TITLES[room.roundNumber])}
            </h1>
          </div>

          {multiplier > 1 && (
            <span className="rounded-sm border border-cherry-bright/45 bg-cherry-wash px-3 py-1 text-xs font-semibold tracking-widest uppercase text-cherry-bright">
              {copy.masthead.multiplierBadge}
            </span>
          )}
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <section
            aria-label={copy.roundSummary.smuggledHeading}
            className="surface-obsidian flex flex-col gap-3 rounded-sm p-5"
          >
            <div className="flex items-center gap-2 border-b border-line pb-3">
              <IconLock
                size={18}
                uniqueId={`${baseId}-smuggled`}
                aria-hidden="true"
                className="shrink-0"
              />
              <h2 className="font-display text-body font-bold text-ink">
                {copy.roundSummary.smuggledHeading}
              </h2>
            </div>

            {smuggledCards.length === 0 ? (
              <p className="text-sm text-ink-muted">{copy.roundSummary.smuggledEmpty}</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {smuggledCards.map((card) => (
                  <article
                    key={card.id}
                    className="rounded-sm border border-line bg-base/55 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-sm font-bold text-ink">
                        {card.phrase}
                      </p>
                      <span className="shrink-0 rounded-sm border border-seized/40 bg-seized/10 px-2 py-0.5 text-[11px] font-semibold text-seized">
                        +{2 * multiplier}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">{card.definition}</p>
                    <p className="mt-1.5 text-[11px] text-ink-subtle">
                      {copy.roundSummary.carriedBy(card.ownerRole)}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section
            aria-label={copy.roundSummary.seizedHeading}
            className="surface-obsidian flex flex-col gap-3 rounded-sm p-5"
          >
            <div className="flex items-center gap-2 border-b border-line pb-3">
              <IconClipboardCheck
                size={18}
                uniqueId={`${baseId}-seized`}
                aria-hidden="true"
                className="icon-glass-seized shrink-0"
              />
              <h2 className="font-display text-body font-bold text-ink">
                {copy.roundSummary.seizedHeading}
              </h2>
            </div>

            {seizedCards.length === 0 ? (
              <p className="text-sm text-ink-muted">{copy.roundSummary.seizedEmpty}</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {seizedCards.map((card) => (
                  <article
                    key={card.id}
                    className="rounded-sm border border-seized/35 bg-base/55 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display text-sm font-bold text-ink">
                        {card.phrase}
                      </p>
                      {card.customsStamped && (
                        <span className="shrink-0 rounded-sm border border-seized/45 bg-seized/15 px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] uppercase text-seized">
                          {copy.round.stampedBadge}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">{card.definition}</p>
                    {card.seizedBy && (
                      <p className="mt-1.5 text-[11px] text-seized">
                        {copy.roundSummary.seizedBy(card.seizedBy)}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <section
          aria-label={copy.roundSummary.ledgerHeading}
          className="rounded-sm border border-line bg-raised px-5 py-4"
        >
          <p className="label">{copy.roundSummary.ledgerHeading}</p>
          {roundEvents.length === 0 ? (
            <p className="mt-2 text-sm text-ink-muted">{copy.roundSummary.ledgerEmpty}</p>
          ) : (
            <ul className="mt-2.5 flex flex-wrap gap-2">
              {roundEvents.map((event) => (
                <li
                  key={event.id}
                  className={[
                    'inline-flex items-center gap-2 rounded-sm border px-2.5 py-1 text-xs',
                    event.pointsDelta > 0
                      ? 'border-seized/35 bg-seized/10 text-seized'
                      : event.pointsDelta < 0
                        ? 'border-penalty/40 bg-penalty/10 text-penalty'
                        : 'border-line bg-base/50 text-ink-muted',
                  ].join(' ')}
                >
                  <span className="font-semibold">
                    {event.actor === 'both'
                      ? 'Both'
                      : copy.roles[event.actor]}
                  </span>
                  <span className="text-ink">{event.label}</span>
                  {event.pointsDelta !== 0 && (
                    <span className="font-bold tabular-nums">
                      {formatDelta(event.pointsDelta)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {role === 'teacher' && unrevealedCards.length > 0 && (
          <section
            aria-label={copy.roundSummary.disputeHeading}
            className="rounded-sm border border-line bg-raised/70 px-5 py-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="label">{copy.roundSummary.disputeHeading}</p>
                <p className="text-xs text-ink-subtle">
                  {copy.roundSummary.disputeHint}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {unrevealedCards.map((card, index) => (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => onRevealDisputedCard(card.id)}
                    className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-sm border border-line-strong bg-smoke px-2.5 py-1 text-xs text-ink-muted transition-colors duration-150 hover:border-line-hover hover:text-ink"
                  >
                    <IconEye
                      size={14}
                      uniqueId={`${baseId}-dispute-${index}`}
                      aria-hidden="true"
                      className="shrink-0"
                    />
                    <span>
                      {copy.roundSummary.revealButton}: {card.phrase}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      <footer className="surface-obsidian flex flex-wrap items-center justify-between gap-4 rounded-sm px-5 py-4">
        <span className="text-sm text-ink-muted">
          {partnerReady ? copy.passport.partnerReady : copy.passport.partnerNotReady}
        </span>

        <Button
          variant="primary"
          size="md"
          disabled={iAmReady}
          icon={
            <IconArrowBoldRight
              size={18}
              uniqueId={`${baseId}-next`}
              aria-hidden="true"
              className="shrink-0"
            />
          }
          onClick={onReady}
        >
          {iAmReady ? copy.roundSummary.waitingPartner : nextLabel}
        </Button>
      </footer>
    </div>
  );
};
