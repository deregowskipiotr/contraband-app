import { useId, useRef, useState } from 'react';
import { IconArrowBoldRight, IconBookOpen } from 'nucleo-glass';

import { Button } from '@/components/Button';
import { TimerDisplay } from '@/components/room/TimerDisplay';
import { copy } from '@/copy';
import type { Role, RoomState } from '@/domain/types';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';

export interface PassportControlScreenProps {
  room: RoomState;
  role: Role;
  iAmReady: boolean;
  partnerReady: boolean;
  clockOffsetMs: number;
  onReady: () => void;
  onResume: () => void;
}

export const PassportControlScreen = ({
  room,
  role,
  iAmReady,
  partnerReady,
  clockOffsetMs,
  onReady,
  onResume,
}: PassportControlScreenProps) => {
  const baseId = useId().replace(/:/g, '');
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const [showDemo, setShowDemo] = useState(true);

  useFocusOnPhaseChange(headingRef, `passport-${room.code}`);

  return (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
          <div className="max-w-2xl">
            <p className="label">{copy.passport.eyebrow}</p>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="mt-1 font-display text-[length:var(--text-title)] font-bold text-ink outline-none"
            >
              {copy.passport.heading}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              {copy.passport.lead}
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

        <div className="grid gap-4 md:grid-cols-3">
          {copy.passport.steps.map((step) => (
            <article
              key={step.title}
              className="surface-obsidian flex flex-col gap-2 rounded-sm p-5"
            >
              <h2 className="font-display text-base font-bold text-ink">
                {step.title}
              </h2>
              <p className="text-sm leading-relaxed text-ink-muted">{step.body}</p>
            </article>
          ))}
        </div>

        {role === 'teacher' && (
          <section className="rounded-sm border border-line bg-raised px-5 py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <IconBookOpen
                  size={18}
                  uniqueId={`${baseId}-demo`}
                  aria-hidden="true"
                  className="shrink-0"
                />
                <span className="label text-ink-muted">
                  {copy.passport.teacherDemoTitle}
                </span>
              </div>
              <button
                type="button"
                aria-expanded={showDemo}
                onClick={() => setShowDemo((prev) => !prev)}
                className="cursor-pointer rounded-sm border border-line px-2.5 py-1 text-xs text-ink-muted transition-colors duration-150 hover:border-line-hover hover:text-ink"
              >
                {showDemo
                  ? copy.passport.teacherDemoToggleHide
                  : copy.passport.teacherDemoToggleShow}
              </button>
            </div>
            {showDemo && (
              <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">
                {copy.passport.teacherDemoBody}
              </p>
            )}
          </section>
        )}
      </section>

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
              uniqueId={`${baseId}-ready`}
              aria-hidden="true"
              className="shrink-0"
            />
          }
          onClick={onReady}
        >
          {iAmReady ? copy.passport.waitingPartner : copy.passport.readyButton}
        </Button>
      </footer>
    </div>
  );
};
