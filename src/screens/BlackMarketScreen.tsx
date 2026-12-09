import { useId, useRef } from 'react';
import {
  IconArrowBoldRight,
  IconClipboardCheck,
  IconEye,
  IconFlame,
  IconLock,
} from 'nucleo-glass';

import { Button } from '@/components/Button';
import { TimerDisplay } from '@/components/room/TimerDisplay';
import { copy } from '@/copy';
import type { AppErrorCode, PlayerPowers, PowerType, RoomState } from '@/domain/types';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';

export interface BlackMarketScreenProps {
  room: RoomState;
  myScore: number;
  myPowers: PlayerPowers;
  iAmReady: boolean;
  partnerReady: boolean;
  error: AppErrorCode | null;
  clockOffsetMs: number;
  onBuyPower: (power: PowerType) => void;
  onReady: () => void;
  onResume: () => void;
}

const POWER_ORDER: readonly PowerType[] = ['wiretap', 'smoke_bomb', 'decoy'];

export const BlackMarketScreen = ({
  room,
  myScore,
  myPowers,
  iAmReady,
  partnerReady,
  error,
  clockOffsetMs,
  onBuyPower,
  onReady,
  onResume,
}: BlackMarketScreenProps) => {
  const baseId = useId().replace(/:/g, '');
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useFocusOnPhaseChange(headingRef, `black-market-${room.code}`);

  const renderPowerIcon = (power: PowerType) => {
    switch (power) {
      case 'wiretap':
        return (
          <IconEye
            size={22}
            uniqueId={`${baseId}-wiretap`}
            aria-hidden="true"
            className="shrink-0"
          />
        );
      case 'smoke_bomb':
        return (
          <IconFlame
            size={22}
            uniqueId={`${baseId}-smoke`}
            aria-hidden="true"
            className="icon-glass-penalty shrink-0"
          />
        );
      case 'decoy':
        return (
          <IconLock
            size={22}
            uniqueId={`${baseId}-decoy`}
            aria-hidden="true"
            className="icon-glass-seized shrink-0"
          />
        );
    }
  };

  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
          <div className="max-w-2xl">
            <p className="label text-cherry-bright">{copy.blackMarket.eyebrow}</p>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="mt-1 font-display text-title font-bold text-ink outline-none"
            >
              {copy.blackMarket.heading}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {copy.blackMarket.lead}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-sm border border-line-strong bg-raised px-4 py-2 text-right">
              <p className="label">{copy.blackMarket.availablePoints}</p>
              <p className="font-display text-2xl font-bold tabular-nums text-ink">
                {myScore}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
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
        </div>

        {error && (
          <p
            role="status"
            aria-live="polite"
            className="rounded-sm border border-cherry-bright/45 bg-cherry-wash px-4 py-2 text-sm text-ink"
          >
            {copy.errors[error]}
          </p>
        )}

        <div className="grid gap-4 md:grid-cols-3">
          {POWER_ORDER.map((power) => {
            const info = copy.blackMarket.powers[power];
            const status = myPowers[power];
            const owned = status === 'owned' || status === 'used';
            const affordable = myScore >= info.cost;

            return (
              <article
                key={power}
                className={[
                  'surface-obsidian flex flex-col justify-between gap-5 rounded-sm p-5',
                  owned ? 'surface-obsidian-seized' : '',
                ].join(' ')}
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-line bg-base/60">
                      {renderPowerIcon(power)}
                    </div>

                    {owned ? (
                      <span className="inline-flex items-center gap-1.5 rounded-sm border border-seized/40 bg-seized/10 px-2.5 py-1 text-xs font-semibold tracking-[0.06em] uppercase text-seized">
                        <IconClipboardCheck
                          size={14}
                          uniqueId={`${baseId}-owned-${power}`}
                          aria-hidden="true"
                          className="icon-glass-seized shrink-0"
                        />
                        {copy.blackMarket.purchasedBadge}
                      </span>
                    ) : (
                      <span className="rounded-sm border border-line bg-base/60 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink-muted">
                        {info.cost} pts
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-bold text-ink">
                      {info.name}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
                      {info.description}
                    </p>
                  </div>
                </div>

                <Button
                  variant={owned ? 'ghost' : 'secondary'}
                  size="md"
                  icon={null}
                  disabled={owned || !affordable}
                  onClick={() => onBuyPower(power)}
                  className="w-full"
                >
                  {owned
                    ? copy.blackMarket.purchasedBadge
                    : affordable
                      ? copy.blackMarket.buyButton(info.cost)
                      : copy.blackMarket.cannotAfford}
                </Button>
              </article>
            );
          })}
        </div>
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
              uniqueId={`${baseId}-ready-r4`}
              aria-hidden="true"
              className="shrink-0"
            />
          }
          onClick={onReady}
        >
          {iAmReady ? copy.blackMarket.waitingPartner : copy.blackMarket.readyButton}
        </Button>
      </footer>
    </div>
  );
};
