import { useId, useRef } from 'react';
import { IconArrowBoldRight, IconFlame, IconMagnifier } from 'nucleo-glass';

import { Button } from '@/components/Button';
import { TimerDisplay } from '@/components/room/TimerDisplay';
import { ContrabandHand } from '@/components/round/ContrabandHand';
import { EmbargoBar } from '@/components/round/EmbargoBar';
import { InspectionModal } from '@/components/round/InspectionModal';
import { ScenePanel } from '@/components/round/ScenePanel';
import { SmokeBombBanner } from '@/components/round/SmokeBombBanner';
import { TeacherPlaybook } from '@/components/round/TeacherPlaybook';
import { copy } from '@/copy';
import { scoreMultiplierForRound } from '@/domain/constants';
import type { Role, RoomState, RoundCard, SceneDef } from '@/domain/types';
import { useCountdown } from '@/hooks/useCountdown';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';

export interface RoundScreenProps {
  room: RoomState;
  role: Role;
  scene: SceneDef;
  myCards: readonly RoundCard[];
  wiretappedCards: readonly RoundCard[];
  activeInspectionCard: RoundCard | null;
  iAmReady: boolean;
  partnerReady: boolean;
  myCallsLeft: number;
  canCallInspection: boolean;
  clockOffsetMs: number;
  onReady: () => void;
  onToggleSmuggled: (roundCardId: string) => void;
  onCallInspection: () => void;
  onResolveInspection: (verdict: 'seized' | 'clear', seizedCardId?: string) => void;
  onResolveCustomsStamp: (approved: boolean) => void;
  onCatchEmbargo: (word: string) => void;
  onAwardCleanGetaway: () => void;
  onUseSmokeBomb: () => void;
  onResume: () => void;
  onEndRound: () => void;
}

export const RoundScreen = ({
  room,
  role,
  scene,
  myCards,
  wiretappedCards,
  activeInspectionCard,
  iAmReady,
  partnerReady,
  myCallsLeft,
  canCallInspection,
  clockOffsetMs,
  onReady,
  onToggleSmuggled,
  onCallInspection,
  onResolveInspection,
  onResolveCustomsStamp,
  onCatchEmbargo,
  onAwardCleanGetaway,
  onUseSmokeBomb,
  onResume,
  onEndRound,
}: RoundScreenProps) => {
  const baseId = useId().replace(/:/g, '');
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useFocusOnPhaseChange(headingRef, `round-${room.roundNumber}-${room.code}`);

  const { ended } = useCountdown(
    room.timerStatus,
    room.endsAt,
    room.pausedRemainingMs,
    clockOffsetMs,
  );

  const isReading = room.timerStatus === 'idle';
  const isPaused = room.timerStatus === 'paused';
  const isRunning = room.timerStatus === 'running';
  const multiplier = scoreMultiplierForRound(room.roundNumber);
  const myPowers = room.powers[role];
  const canUseSmokeBomb =
    room.roundNumber >= 4 &&
    isRunning &&
    room.inspection === null &&
    myPowers.smoke_bomb === 'owned';

  const myUnseizedCards = myCards.filter((card) => !card.seized);
  const callerHasDecoy = room.inspection
    ? room.powers[room.inspection.caller].decoy === 'owned'
    : false;

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="grid flex-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-3.5 lg:col-span-6">
          <div className="flex flex-col gap-3.5">
            <ScenePanel scene={scene} myRole={role} headingRef={headingRef} />

            <SmokeBombBanner
              smokeBomb={room.smokeBomb}
              clockOffsetMs={clockOffsetMs}
            />

            <EmbargoBar
              words={room.embargoWords}
              disabled={!isRunning || room.inspection !== null}
              onCatch={onCatchEmbargo}
            />
          </div>

          <section
            aria-label="Round timer and actions"
            className="surface-obsidian flex flex-col gap-3 rounded-sm px-4 py-3.5"
          >
            {isReading ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <span className="label text-cherry-bright">
                    {copy.round.briefingBadge}
                  </span>
                  <span className="text-xs text-ink-muted">
                    {partnerReady
                      ? copy.round.partnerReadyNote
                      : copy.passport.partnerNotReady}
                  </span>
                </div>

                <Button
                  variant="primary"
                  size="md"
                  disabled={iAmReady}
                  icon={
                    <IconArrowBoldRight
                      size={18}
                      uniqueId={`${baseId}-ready`}
                      aria-hidden="true"
                      className="shrink-0"
                    />
                  }
                  onClick={onReady}
                >
                  {iAmReady ? copy.round.waitingForPartner : copy.round.readyButton}
                </Button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <TimerDisplay
                  timerStatus={room.timerStatus}
                  endsAt={room.endsAt}
                  pausedRemainingMs={room.pausedRemainingMs}
                  pauseReason={room.pauseReason}
                  clockOffsetMs={clockOffsetMs}
                  compact
                />

                <div className="flex flex-wrap items-center gap-2.5">
                  {isPaused && room.pauseReason !== 'inspection' && (
                    <Button variant="secondary" size="md" icon={null} onClick={onResume}>
                      {copy.timer.resumeButton}
                    </Button>
                  )}

                  {canUseSmokeBomb && (
                    <Button
                      variant="secondary"
                      size="md"
                      icon={
                        <IconFlame
                          size={18}
                          uniqueId={`${baseId}-bomb`}
                          aria-hidden="true"
                          className="icon-glass-penalty shrink-0"
                        />
                      }
                      onClick={onUseSmokeBomb}
                    >
                      {copy.round.smokeBombButton}
                    </Button>
                  )}

                  {ended ? (
                    <Button
                      variant="primary"
                      size="md"
                      icon={
                        <IconArrowBoldRight
                          size={18}
                          uniqueId={`${baseId}-end`}
                          aria-hidden="true"
                          className="shrink-0"
                        />
                      }
                      onClick={onEndRound}
                    >
                      {copy.round.endRoundButton}
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="md"
                      disabled={!canCallInspection}
                      icon={
                        <IconMagnifier
                          size={18}
                          uniqueId={`${baseId}-inspect`}
                          aria-hidden="true"
                          className="shrink-0"
                        />
                      }
                      onClick={onCallInspection}
                    >
                      {copy.round.inspectionButton} ({copy.round.callsRemaining(myCallsLeft)})
                    </Button>
                  )}
                </div>
              </div>
            )}

            {myPowers.decoy === 'owned' && (
              <p className="border-t border-line pt-2 text-xs text-seized">
                {copy.round.decoyOwnedNote}
              </p>
            )}
          </section>
        </div>

        <div className="flex flex-col justify-between gap-3.5 lg:col-span-6">
          <ContrabandHand
            cards={myCards}
            wiretappedCards={wiretappedCards}
            canToggleSmuggled={room.inspection === null}
            onToggleSmuggled={onToggleSmuggled}
          />

          {role === 'teacher' && (
            <TeacherPlaybook
              roundNumber={room.roundNumber}
              cleanGetawaysUsed={room.cleanGetawaysUsed}
              multiplier={multiplier}
              canAwardCleanGetaway={!isReading && room.inspection === null}
              onAwardCleanGetaway={onAwardCleanGetaway}
            />
          )}
        </div>
      </div>

      <span className="sr-only" aria-live="polite">
        {room.inspection
          ? copy.a11y.inspectionCalled
          : room.smokeBomb
            ? copy.a11y.smokeBombActive
            : ''}
      </span>

      <InspectionModal
        inspection={room.inspection}
        myRole={role}
        multiplier={multiplier}
        callerHasDecoy={callerHasDecoy}
        myUnseizedCards={myUnseizedCards}
        seizedCard={activeInspectionCard}
        clockOffsetMs={clockOffsetMs}
        onResolveVerdict={onResolveInspection}
        onResolveCustomsStamp={onResolveCustomsStamp}
      />
    </div>
  );
};
