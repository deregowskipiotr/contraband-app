import { useId, useRef } from 'react';
import { IconLock } from 'nucleo-glass';

import { Button } from '@/components/Button';
import { copy } from '@/copy';
import type { AppErrorCode } from '@/domain/types';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';

export interface RoomClosedScreenProps {
  error: AppErrorCode;
  onStartNew: () => void;
}

export const RoomClosedScreen = ({ error, onStartNew }: RoomClosedScreenProps) => {
  const iconId = useId().replace(/:/g, '');
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useFocusOnPhaseChange(headingRef, `closed-${error}`);

  return (
    <div className="my-auto flex flex-col items-center py-8">
      <section className="surface-obsidian flex w-full max-w-md flex-col items-center gap-4 rounded-sm p-8 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-sm border border-line bg-base/60">
          <IconLock
            size={22}
            uniqueId={iconId}
            aria-hidden="true"
            className="shrink-0"
          />
        </div>

        <p className="label text-cherry-bright">{copy.closed.eyebrow}</p>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="font-display text-2xl font-bold text-ink outline-none"
        >
          {copy.closed.heading}
        </h1>
        <p className="text-sm leading-relaxed text-ink-muted">{copy.errors[error]}</p>

        <Button
          variant="primary"
          size="md"
          icon={null}
          onClick={onStartNew}
          className="mt-2"
        >
          {copy.closed.backHome}
        </Button>
      </section>
    </div>
  );
};
