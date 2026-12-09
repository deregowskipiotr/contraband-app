import { copy } from '@/copy';
import { ROUND_TITLES, scoreMultiplierForRound } from '@/domain/constants';
import type { Role, RoomState } from '@/domain/types';

import { ControlsMenu } from '@/components/room/ControlsMenu';
import { PartnerStatus } from '@/components/room/PartnerStatus';
import { ScoreBoard } from '@/components/room/ScoreBoard';

export interface MastheadProps {
  room: RoomState;
  role: Role;
  partnerOnline: boolean;
  onPause: () => void;
  onResume: () => void;
  onAddTime: () => void;
  onEndRound: () => void;
  onAdvancePhase: () => void;
  onLeave: () => void;
}

const segmentLabel = (room: RoomState): string => {
  switch (room.phase) {
    case 'lobby':
      return copy.lobby.eyebrow;
    case 'passport':
      return copy.passport.eyebrow;
    case 'round':
      return copy.round.phaseLabel(room.roundNumber, ROUND_TITLES[room.roundNumber]);
    case 'round_summary':
      return `Round ${room.roundNumber} Summary`;
    case 'black_market':
      return 'The Black Market';
    case 'last_crossing':
      return 'The Last Crossing';
    case 'debrief':
      return 'Debrief';
  }
};

export const Masthead = ({
  room,
  role,
  partnerOnline,
  onPause,
  onResume,
  onAddTime,
  onEndRound,
  onAdvancePhase,
  onLeave,
}: MastheadProps) => {
  const multiplier =
    room.phase === 'round' || room.phase === 'round_summary'
      ? scoreMultiplierForRound(room.roundNumber)
      : 1;

  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="font-display text-lg font-bold tracking-[-0.01em] text-ink">
          {copy.brand.wordmark}
        </span>
        <span aria-hidden="true" className="h-3.5 w-px bg-line-strong" />
        <span className="label text-ink-muted">{segmentLabel(room)}</span>
        <span className="rounded-sm border border-line bg-raised px-2 py-0.5 text-[11px] font-semibold tracking-[0.12em] text-ink-subtle">
          {room.code}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {room.phase !== 'lobby' && (
          <ScoreBoard
            scoreTeacher={room.scoreTeacher}
            scoreStudent={room.scoreStudent}
            myRole={role}
            multiplier={multiplier}
          />
        )}
        <PartnerStatus online={partnerOnline} />
        <ControlsMenu
          room={room}
          onPause={onPause}
          onResume={onResume}
          onAddTime={onAddTime}
          onEndRound={onEndRound}
          onAdvancePhase={onAdvancePhase}
          onLeave={onLeave}
        />
      </div>
    </header>
  );
};
