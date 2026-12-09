import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Dialog } from 'radix-ui';
import { IconClipboardCheck, IconMagnifier, IconTriangleWarning } from 'nucleo-glass';

import { Button } from '@/components/Button';
import { copy } from '@/copy';
import { formatClock } from '@/domain/timer';
import type { InspectionState, Role, RoundCard } from '@/domain/types';
import { useEndsAtCountdown } from '@/hooks/useCountdown';

export interface InspectionModalProps {
  inspection: InspectionState | null;
  myRole: Role;
  multiplier: number;
  callerHasDecoy: boolean;
  myUnseizedCards: readonly RoundCard[];
  seizedCard: RoundCard | null;
  clockOffsetMs: number;
  onResolveVerdict: (verdict: 'seized' | 'clear', seizedCardId?: string) => void;
  onResolveCustomsStamp: (approved: boolean) => void;
}

export const InspectionModal = ({
  inspection,
  myRole,
  multiplier,
  callerHasDecoy,
  myUnseizedCards,
  seizedCard,
  clockOffsetMs,
  onResolveVerdict,
  onResolveCustomsStamp,
}: InspectionModalProps) => {
  const baseId = useId().replace(/:/g, '');
  const prefersReduced = useReducedMotion();
  const { remainingMs, ended } = useEndsAtCountdown(
    inspection?.stage === 'customs_stamp' ? inspection.stampEndsAt : null,
    clockOffsetMs,
  );

  if (!inspection) {
    return null;
  }

  const isTarget = inspection.target === myRole;
  const isCaller = inspection.caller === myRole;
  const isTeacher = myRole === 'teacher';
  const fadeDuration = prefersReduced ? 0 : 0.18;

  return (
    <Dialog.Root open>
      <Dialog.Portal>
        <Dialog.Overlay asChild>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: fadeDuration, ease: 'easeOut' }}
            className="fixed inset-0 z-40 bg-base/80 backdrop-blur-sm"
          />
        </Dialog.Overlay>
        <Dialog.Content
          asChild
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: fadeDuration, ease: 'easeOut' }}
            className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-sm border border-line-strong bg-overlay p-6 shadow-raised outline-none"
          >
            <div className="flex items-center gap-2.5 border-b border-line pb-4">
              <IconMagnifier
                size={22}
                uniqueId={`${baseId}-inspect`}
                aria-hidden="true"
                className="shrink-0"
              />
              <div>
                <p className="label text-cherry-bright">{copy.inspection.eyebrow}</p>
                <Dialog.Title className="mt-0.5 font-display text-xl font-bold text-ink">
                  {inspection.stage === 'awaiting_verdict'
                    ? copy.inspection.verdictTitle(inspection.caller)
                    : copy.inspection.stampTitle}
                </Dialog.Title>
              </div>
            </div>

            {inspection.stage === 'awaiting_verdict' ? (
              <div className="mt-4 flex flex-col gap-4">
                <Dialog.Description className="rounded-sm border border-line bg-base/60 px-4 py-3 text-sm text-ink">
                  {copy.inspection.verbalPrompt}
                </Dialog.Description>

                {isCaller && callerHasDecoy && (
                  <p className="rounded-sm border border-seized/35 bg-seized/10 px-3 py-2 text-xs text-seized">
                    {copy.inspection.decoyNotice}
                  </p>
                )}

                {isTarget ? (
                  <div className="flex flex-col gap-3">
                    <p className="text-sm text-ink-muted">
                      {copy.inspection.targetInstruction}
                    </p>

                    <div className="flex flex-col gap-2">
                      {myUnseizedCards.map((card) => (
                        <div
                          key={card.id}
                          className="flex items-center justify-between gap-3 rounded-sm border border-line bg-raised px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="font-display text-sm font-bold text-ink">
                              {card.phrase}
                            </p>
                            <p className="truncate text-xs text-ink-muted">
                              {card.definition}
                            </p>
                          </div>

                          <Button
                            variant="secondary"
                            size="md"
                            icon={
                              <IconClipboardCheck
                                size={16}
                                uniqueId={`${baseId}-card-${card.id}`}
                                aria-hidden="true"
                                className="icon-glass-seized shrink-0"
                              />
                            }
                            onClick={() => onResolveVerdict('seized', card.id)}
                            className="min-h-9 shrink-0 px-3 py-1.5 text-xs"
                          >
                            {copy.inspection.seizeCardButton} (+{2 * multiplier})
                          </Button>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-line pt-3">
                      <Button
                        variant="primary"
                        size="md"
                        icon={
                          <IconTriangleWarning
                            size={18}
                            uniqueId={`${baseId}-clear`}
                            aria-hidden="true"
                            className="shrink-0"
                          />
                        }
                        onClick={() => onResolveVerdict('clear')}
                        className="w-full"
                      >
                        {copy.inspection.clearButton}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="py-4 text-center text-sm text-ink-muted">
                    {copy.inspection.callerWaiting}
                  </p>
                )}
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-4">
                <Dialog.Description className="text-sm text-ink-muted">
                  {copy.inspection.stampInstruction(inspection.caller)}
                </Dialog.Description>

                {seizedCard && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: prefersReduced ? 0 : 0.2, ease: 'easeOut' }}
                    className="rounded-sm border border-seized/40 bg-base/70 p-4"
                  >
                    <p className="label text-seized">{copy.round.seizedBadge}</p>
                    <p className="mt-1 font-display text-lg font-bold text-ink">
                      {seizedCard.phrase}
                    </p>
                    <p className="mt-1.5 text-sm text-ink-muted">
                      {seizedCard.definition}
                    </p>
                    <p className="mt-1.5 text-xs italic text-ink-subtle">
                      &ldquo;{seizedCard.example}&rdquo;
                    </p>
                  </motion.div>
                )}

                <div className="flex items-center justify-between rounded-sm border border-line bg-raised px-4 py-3">
                  <span className="label">{copy.inspection.stampWindowLabel}</span>
                  <span
                    role="timer"
                    aria-live="off"
                    className={[
                      'font-display text-2xl font-bold tabular-nums',
                      ended ? 'text-cherry-bright' : 'text-seized',
                    ].join(' ')}
                  >
                    {remainingMs !== null ? formatClock(remainingMs) : '0:20'}
                  </span>
                </div>

                {isTeacher ? (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Button
                      variant="primary"
                      size="md"
                      icon={
                        <IconClipboardCheck
                          size={18}
                          uniqueId={`${baseId}-approve`}
                          aria-hidden="true"
                          className="shrink-0"
                        />
                      }
                      onClick={() => onResolveCustomsStamp(true)}
                      className="flex-1"
                    >
                      {copy.inspection.stampApproveButton} (+{multiplier})
                    </Button>
                    <Button
                      variant="secondary"
                      size="md"
                      icon={null}
                      onClick={() => onResolveCustomsStamp(false)}
                    >
                      {copy.inspection.stampSkipButton}
                    </Button>
                  </div>
                ) : (
                  <p className="py-2 text-center text-sm text-ink-muted">
                    {copy.inspection.stampWaitingTeacher}
                  </p>
                )}
              </div>
            )}
          </motion.div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
