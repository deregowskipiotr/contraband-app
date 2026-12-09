import { useId } from 'react';
import { DropdownMenu } from 'radix-ui';
import {
  IconArrowBoldRight,
  IconBolt,
  IconDeleteX,
  IconDotsVertical,
  IconRefresh,
} from 'nucleo-glass';

import { copy } from '@/copy';
import type { RoomState } from '@/domain/types';

export interface ControlsMenuProps {
  room: RoomState;
  onPause: () => void;
  onResume: () => void;
  onAddTime: () => void;
  onEndRound: () => void;
  onAdvancePhase: () => void;
  onLeave: () => void;
}

const itemClassName = [
  'flex w-full cursor-pointer items-center gap-2.5 rounded-sm px-3 py-2 text-left text-sm text-ink-muted outline-none',
  'transition-colors duration-150 ease-out',
  'data-[highlighted]:bg-smoke-hover data-[highlighted]:text-ink',
  'data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
].join(' ');

export const ControlsMenu = ({
  room,
  onPause,
  onResume,
  onAddTime,
  onEndRound,
  onAdvancePhase,
  onLeave,
}: ControlsMenuProps) => {
  const baseId = useId().replace(/:/g, '');
  const hasInspection = room.inspection !== null;
  const canPause =
    !hasInspection &&
    room.timerStatus === 'running' &&
    room.phase !== 'lobby' &&
    room.phase !== 'round_summary' &&
    room.phase !== 'debrief';
  const canResume =
    !hasInspection &&
    room.timerStatus === 'paused' &&
    room.pauseReason !== 'inspection';
  const canAddTime =
    !hasInspection &&
    (room.timerStatus === 'running' || room.timerStatus === 'paused');
  const canEndRound =
    !hasInspection && room.phase === 'round' && room.timerStatus !== 'idle';
  const canAdvance =
    room.phase === 'passport' ||
    room.phase === 'round_summary' ||
    room.phase === 'black_market' ||
    room.phase === 'last_crossing';

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={copy.a11y.controlsMenuLabel}
          className="surface-obsidian inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-sm px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink"
        >
          <IconDotsVertical
            size={16}
            uniqueId={`${baseId}-trigger`}
            aria-hidden="true"
            className="shrink-0"
          />
          <span>{copy.masthead.controls.trigger}</span>
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-50 min-w-52 rounded-sm border border-line-strong bg-overlay p-1.5 shadow-raised"
        >
          {canPause && (
            <DropdownMenu.Item className={itemClassName} onSelect={onPause}>
              <IconRefresh
                size={16}
                uniqueId={`${baseId}-pause`}
                aria-hidden="true"
                className="shrink-0"
              />
              <span>{copy.masthead.controls.pause}</span>
            </DropdownMenu.Item>
          )}

          {canResume && (
            <DropdownMenu.Item className={itemClassName} onSelect={onResume}>
              <IconRefresh
                size={16}
                uniqueId={`${baseId}-resume`}
                aria-hidden="true"
                className="icon-glass-seized shrink-0"
              />
              <span>{copy.masthead.controls.resume}</span>
            </DropdownMenu.Item>
          )}

          {canAddTime && (
            <DropdownMenu.Item className={itemClassName} onSelect={onAddTime}>
              <IconBolt
                size={16}
                uniqueId={`${baseId}-add`}
                aria-hidden="true"
                className="shrink-0"
              />
              <span>{copy.masthead.controls.addTwoMinutes}</span>
            </DropdownMenu.Item>
          )}

          {canEndRound && (
            <DropdownMenu.Item className={itemClassName} onSelect={onEndRound}>
              <IconArrowBoldRight
                size={16}
                uniqueId={`${baseId}-end`}
                aria-hidden="true"
                className="shrink-0"
              />
              <span>{copy.masthead.controls.endRound}</span>
            </DropdownMenu.Item>
          )}

          {canAdvance && (
            <DropdownMenu.Item className={itemClassName} onSelect={onAdvancePhase}>
              <IconArrowBoldRight
                size={16}
                uniqueId={`${baseId}-advance`}
                aria-hidden="true"
                className="shrink-0"
              />
              <span>{copy.masthead.controls.advancePhase}</span>
            </DropdownMenu.Item>
          )}

          {(canPause || canResume || canAddTime || canEndRound || canAdvance) && (
            <DropdownMenu.Separator className="my-1.5 h-px bg-line" />
          )}

          <DropdownMenu.Item className={itemClassName} onSelect={onLeave}>
            <IconDeleteX
              size={16}
              uniqueId={`${baseId}-leave`}
              aria-hidden="true"
              className="icon-glass-penalty shrink-0"
            />
            <span>{copy.masthead.controls.leaveRoom}</span>
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
};
