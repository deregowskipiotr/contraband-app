import { useId, useRef } from 'react';
import { IconArrowBoldRight, IconBookOpen, IconClipboardCheck } from 'nucleo-glass';

import { Button } from '@/components/Button';
import { TimerDisplay } from '@/components/room/TimerDisplay';
import { copy } from '@/copy';
import type { FinalePromptDef, Role, RoomState, RoundCard } from '@/domain/types';
import { useCountdown } from '@/hooks/useCountdown';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';

export interface LastCrossingScreenProps {
  room: RoomState;
  role: Role;
  prompt: FinalePromptDef | null;
  finaleItems: readonly RoundCard[];
  clockOffsetMs: number;
  onMarkFinaleItem: (roundCardId: string, usedBy: Role) => void;
  onResume: () => void;
  onFinish: () => void;
}

export const LastCrossingScreen = ({
  room,
  role,
  prompt,
  finaleItems,
  clockOffsetMs,
  onMarkFinaleItem,
  onResume,
  onFinish,
}: LastCrossingScreenProps) => {
  const baseId = useId().replace(/:/g, '');
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useFocusOnPhaseChange(headingRef, `last-crossing-${room.code}`);

  const { ended } = useCountdown(
    room.timerStatus,
    room.endsAt,
    room.pausedRemainingMs,
    clockOffsetMs,
  );

  const isTeacher = role === 'teacher';
  const usedCount = finaleItems.filter((item) => item.usedInFinaleBy !== null).length;
  const totalCount = finaleItems.length;
  const allUsed = totalCount > 0 && usedCount === totalCount;
  const isFallbackPool = totalCount > 0 && finaleItems.every((item) => !item.seized);

  return (
    <div className="flex flex-1 flex-col justify-between gap-5">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
          <div className="max-w-2xl">
            <p className="label text-cherry-bright">{copy.lastCrossing.eyebrow}</p>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="mt-1 font-display text-title font-bold text-ink outline-none"
            >
              {copy.lastCrossing.heading}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              {copy.lastCrossing.lead}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <TimerDisplay
              timerStatus={room.timerStatus}
              endsAt={room.endsAt}
              pausedRemainingMs={room.pausedRemainingMs}
              pauseReason={room.pauseReason}
              clockOffsetMs={clockOffsetMs}
            />
            {room.timerStatus === 'paused' && room.pauseReason !== 'inspection' && (
              <Button variant="secondary" size="md" icon={null} onClick={onResume}>
                {copy.timer.resumeButton}
              </Button>
            )}
          </div>
        </div>

        {prompt && (
          <section
            aria-label={copy.lastCrossing.openingLineLabel}
            className="rounded-sm border border-cherry-bright/45 bg-cherry-wash/65 px-5 py-4"
          >
            <div className="flex items-center gap-2">
              <IconBookOpen
                size={16}
                uniqueId={`${baseId}-prompt`}
                aria-hidden="true"
                className="shrink-0"
              />
              <span className="label text-cherry-bright">
                {copy.lastCrossing.openingLineLabel}
              </span>
            </div>
            <p className="mt-1.5 font-display text-lg italic leading-relaxed text-ink">
              &ldquo;{prompt.openingLine}&rdquo;
            </p>
          </section>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="label text-ink-muted">
            {copy.lastCrossing.progressLabel(usedCount, totalCount)}
          </span>

          {allUsed && (
            <span
              role="status"
              aria-live="polite"
              className="inline-flex items-center gap-2 rounded-sm border border-seized/45 bg-seized/15 px-3 py-1 text-xs font-semibold text-seized"
            >
              <IconClipboardCheck
                size={15}
                uniqueId={`${baseId}-breached`}
                aria-hidden="true"
                className="icon-glass-seized shrink-0"
              />
              {copy.lastCrossing.borderBreachedBanner}
            </span>
          )}
        </div>

        {isFallbackPool && (
          <p className="rounded-sm border border-line bg-raised px-4 py-2 text-xs text-ink-muted">
            {copy.lastCrossing.fallbackNotice}
          </p>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          {finaleItems.map((card, index) => {
            const isUsed = card.usedInFinaleBy !== null;
            return (
              <article
                key={card.id}
                className={[
                  'surface-obsidian flex flex-col justify-between gap-2.5 rounded-sm p-4',
                  isUsed ? 'surface-obsidian-seized' : '',
                ].join(' ')}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display text-body font-bold text-ink">
                      {card.phrase}
                    </p>
                    {card.usedInFinaleBy && (
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-seized/40 bg-seized/10 px-2 py-0.5 text-[11px] font-semibold text-seized">
                        <IconClipboardCheck
                          size={13}
                          uniqueId={`${baseId}-used-${index}`}
                          aria-hidden="true"
                          className="icon-glass-seized shrink-0"
                        />
                        {copy.lastCrossing.usedBy(card.usedInFinaleBy)}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs leading-snug text-ink-muted">
                    {card.definition}
                  </p>
                  <p className="mt-1 text-xs italic leading-snug text-ink-subtle">
                    &ldquo;{card.example}&rdquo;
                  </p>
                </div>

                {isTeacher && !isUsed && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
                    <button
                      type="button"
                      onClick={() => onMarkFinaleItem(card.id, 'student')}
                      className="min-h-8 cursor-pointer rounded-sm border border-line-strong bg-base/65 px-3 py-1 text-xs font-semibold text-ink transition-colors duration-150 hover:border-seized/60 hover:bg-seized/10 hover:text-seized"
                    >
                      {copy.lastCrossing.markStudent}
                    </button>
                    <button
                      type="button"
                      onClick={() => onMarkFinaleItem(card.id, 'teacher')}
                      className="min-h-8 cursor-pointer rounded-sm border border-line-strong bg-base/65 px-3 py-1 text-xs font-semibold text-ink transition-colors duration-150 hover:border-seized/60 hover:bg-seized/10 hover:text-seized"
                    >
                      {copy.lastCrossing.markTeacher}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>

      <footer className="surface-obsidian flex flex-wrap items-center justify-between gap-4 rounded-sm px-5 py-4">
        <span className="text-sm text-ink-muted">
          {copy.lastCrossing.progressLabel(usedCount, totalCount)}
        </span>

        <Button
          variant={allUsed || ended ? 'primary' : 'secondary'}
          size="md"
          icon={
            <IconArrowBoldRight
              size={18}
              uniqueId={`${baseId}-finish`}
              aria-hidden="true"
              className="shrink-0"
            />
          }
          onClick={onFinish}
        >
          {copy.lastCrossing.finishButton}
        </Button>
      </footer>
    </div>
  );
};
