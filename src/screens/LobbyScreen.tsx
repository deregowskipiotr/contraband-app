import { useId, useRef, useState } from 'react';
import { IconClipboardCheck, IconLink } from 'nucleo-glass';

import { Button } from '@/components/Button';
import { copy } from '@/copy';
import { oppositeRole } from '@/domain/constants';
import type { Role, RoomState } from '@/domain/types';
import { useFocusOnPhaseChange } from '@/hooks/useFocusOnPhaseChange';
import { roomPath } from '@/lib/route';

export interface LobbyScreenProps {
  room: RoomState;
  role: Role;
  onLeave: () => void;
}

export const LobbyScreen = ({ room, role, onLeave }: LobbyScreenProps) => {
  const baseId = useId().replace(/:/g, '');
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const [copied, setCopied] = useState(false);

  useFocusOnPhaseChange(headingRef, `lobby-${room.code}`);

  const partnerRole = oppositeRole(role);

  const handleCopyInvite = async () => {
    const inviteUrl = `${window.location.origin}${roomPath(room.code)}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      globalThis.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback: select room code manually if clipboard permission is unavailable.
    }
  };

  return (
    <div className="my-auto flex flex-col items-center py-6">
      <section className="surface-obsidian flex w-full max-w-xl flex-col items-center gap-6 rounded-sm p-8 text-center">
        <div className="flex flex-col items-center gap-2">
          <p className="label">{copy.lobby.eyebrow}</p>
          <h1
            ref={headingRef}
            tabIndex={-1}
            className="font-display text-2xl font-bold text-ink outline-none"
          >
            {copy.lobby.heading}
          </h1>
        </div>

        <div className="w-full rounded-sm border border-line-strong bg-base/70 px-6 py-5">
          <p className="label">{copy.lobby.codeLabel}</p>
          <p className="mt-2 font-display text-4xl font-bold tracking-[0.14em] text-ink">
            {room.code}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <span className="rounded-sm border border-line bg-raised px-3 py-1 text-xs font-semibold text-ink-muted">
            {copy.lobby.yourRole}:{' '}
            <span className="text-ink">{copy.roles[role]}</span>
          </span>
        </div>

        <p className="max-w-md text-sm leading-relaxed text-ink-muted">
          {copy.lobby.waitingFor(partnerRole)}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button
            variant="primary"
            size="md"
            icon={
              copied ? (
                <IconClipboardCheck
                  size={18}
                  uniqueId={`${baseId}-copied`}
                  aria-hidden="true"
                  className="shrink-0"
                />
              ) : (
                <IconLink
                  size={18}
                  uniqueId={`${baseId}-copy`}
                  aria-hidden="true"
                  className="shrink-0"
                />
              )
            }
            onClick={() => void handleCopyInvite()}
          >
            {copied ? copy.lobby.copied : copy.lobby.copyLink}
          </Button>

          <Button variant="ghost" size="md" icon={null} onClick={onLeave}>
            {copy.lobby.leaveRoom}
          </Button>
        </div>
      </section>
    </div>
  );
};
