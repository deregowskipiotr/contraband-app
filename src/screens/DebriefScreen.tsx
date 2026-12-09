import { useId, useRef, useState } from 'react';
import { IconClipboardCheck, IconFile } from 'nucleo-glass';

import { Button } from '@/components/Button';
import { copy } from '@/copy';
import type { Role, RoomState, RoundCard } from '@/domain/types';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';

export interface DebriefScreenProps {
  room: RoomState;
  role: Role;
  seizedGoods: readonly RoundCard[];
  finaleItems: readonly RoundCard[];
  onLeave: () => void;
}

const buildVocabExportText = (
  room: RoomState,
  items: readonly RoundCard[],
  feedbackNotes: string,
): string => {
  const lines: string[] = [
    `CONTRABAND — Session Vocabulary (${room.code})`,
    `Final Score: Student ${room.scoreStudent} | Teacher ${room.scoreTeacher}`,
    '',
    'Seized Goods:',
  ];

  if (items.length === 0) {
    lines.push('- No vocabulary items recorded.');
  } else {
    for (const item of items) {
      const tags: string[] = [];
      if (item.customsStamped) {
        tags.push('Customs Stamped');
      }
      if (item.usedInFinaleBy) {
        tags.push(`Reused in Last Crossing by ${item.usedInFinaleBy}`);
      }
      const tagSuffix = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
      lines.push(`- ${item.phrase}${tagSuffix}`);
      lines.push(`  Meaning: ${item.definition}`);
      lines.push(`  Example: "${item.example}"`);
    }
  }

  const trimmedNotes = feedbackNotes.trim();
  if (trimmedNotes) {
    lines.push('', 'Teacher Feedback:', trimmedNotes);
  }

  return lines.join('\n');
};

export const DebriefScreen = ({
  room,
  role,
  seizedGoods,
  finaleItems,
  onLeave,
}: DebriefScreenProps) => {
  const baseId = useId().replace(/:/g, '');
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const [feedback, setFeedback] = useState('');
  const [copied, setCopied] = useState(false);

  useFocusOnPhaseChange(headingRef, `debrief-${room.code}`);

  const displayItems = seizedGoods.length > 0 ? seizedGoods : finaleItems;
  const listHeading =
    seizedGoods.length > 0
      ? copy.debrief.seizedGoodsHeading
      : copy.debrief.seizedGoodsFallbackHeading;

  const handleCopyVocab = async () => {
    const text = buildVocabExportText(room, displayItems, feedback);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      globalThis.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
          <div className="max-w-2xl">
            <p className="label text-seized">{copy.debrief.eyebrow}</p>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="mt-1 font-display text-title font-bold text-ink outline-none"
            >
              {copy.debrief.heading}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {copy.debrief.lead}
            </p>
          </div>

          <section
            aria-label={copy.debrief.finalScoresHeading}
            className="surface-obsidian flex items-center gap-5 rounded-sm px-5 py-3"
          >
            <div>
              <p className="label">{copy.roles.student}</p>
              <p className="font-display text-3xl font-bold tabular-nums text-ink">
                {room.scoreStudent}
              </p>
            </div>
            <span aria-hidden="true" className="h-9 w-px bg-line-strong" />
            <div>
              <p className="label">{copy.roles.teacher}</p>
              <p className="font-display text-3xl font-bold tabular-nums text-ink">
                {room.scoreTeacher}
              </p>
            </div>
          </section>
        </div>

        <section
          aria-label={listHeading}
          className="surface-obsidian flex flex-col gap-4 rounded-sm p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div className="flex items-center gap-2.5">
              <IconFile
                size={18}
                uniqueId={`${baseId}-goods`}
                aria-hidden="true"
                className="shrink-0"
              />
              <h2 className="font-display text-lg font-bold text-ink">
                {listHeading} ({displayItems.length})
              </h2>
            </div>

            <Button
              variant="secondary"
              size="md"
              disabled={displayItems.length === 0}
              icon={
                copied ? (
                  <IconClipboardCheck
                    size={16}
                    uniqueId={`${baseId}-copied`}
                    aria-hidden="true"
                    className="icon-glass-seized shrink-0"
                  />
                ) : (
                  <IconFile
                    size={16}
                    uniqueId={`${baseId}-copy`}
                    aria-hidden="true"
                    className="shrink-0"
                  />
                )
              }
              onClick={() => void handleCopyVocab()}
              className="min-h-9 px-3.5 py-1.5 text-xs"
            >
              {copied ? copy.debrief.copiedVocabButton : copy.debrief.copyVocabButton}
            </Button>
          </div>

          {displayItems.length === 0 ? (
            <p className="text-sm text-ink-muted">{copy.debrief.seizedGoodsEmpty}</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {displayItems.map((item) => (
                <article
                  key={item.id}
                  className="rounded-sm border border-line bg-base/55 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-display text-body font-bold text-ink">
                      {item.phrase}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {item.customsStamped && (
                        <span className="rounded-sm border border-seized/40 bg-seized/10 px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] uppercase text-seized">
                          {copy.round.stampedBadge}
                        </span>
                      )}
                      {item.usedInFinaleBy && (
                        <span className="rounded-sm border border-line-strong bg-raised px-2 py-0.5 text-[10px] font-semibold tracking-[0.06em] uppercase text-ink-muted">
                          {copy.debrief.reusedInFinale}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                    {item.definition}
                  </p>
                  <p className="mt-1 text-xs italic leading-relaxed text-ink-subtle">
                    &ldquo;{item.example}&rdquo;
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        {role === 'teacher' && (
          <section
            aria-label={copy.debrief.feedbackHeading}
            className="rounded-sm border border-line bg-raised p-5"
          >
            <label htmlFor={`${baseId}-feedback`} className="label block">
              {copy.debrief.feedbackHeading}
            </label>
            <textarea
              id={`${baseId}-feedback`}
              rows={3}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              placeholder={copy.debrief.feedbackPlaceholder}
              className="mt-2.5 w-full rounded-sm border border-line-strong bg-base/70 p-3 font-sans text-sm text-ink placeholder:text-ink-subtle/70 focus:border-rule"
            />
          </section>
        )}
      </div>

      <footer className="surface-obsidian flex items-center justify-end gap-3 rounded-sm px-5 py-4">
        <Button variant="primary" size="md" icon={null} onClick={onLeave}>
          {copy.debrief.leaveRoom}
        </Button>
      </footer>
    </div>
  );
};
