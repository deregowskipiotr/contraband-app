import { copy } from '@/copy';
import type { Role } from '@/domain/types';

export interface ScoreBoardProps {
  scoreTeacher: number;
  scoreStudent: number;
  myRole: Role;
  multiplier: number;
}

export const ScoreBoard = ({
  scoreTeacher,
  scoreStudent,
  myRole,
  multiplier,
}: ScoreBoardProps) => (
  <div
    aria-label="Scores"
    className="flex items-center gap-2 rounded-sm border border-line bg-smoke px-3 py-1.5 text-xs"
  >
    <div className="flex items-center gap-1.5">
      <span className="text-ink-subtle">{copy.roles.student}</span>
      {myRole === 'student' && (
        <span className="text-[10px] font-bold tracking-[0.08em] uppercase text-cherry-bright">
          ({copy.masthead.youBadge})
        </span>
      )}
      <span className="font-display text-sm font-bold text-ink">{scoreStudent}</span>
    </div>

    <span aria-hidden="true" className="h-3.5 w-px bg-line-strong" />

    <div className="flex items-center gap-1.5">
      <span className="text-ink-subtle">{copy.roles.teacher}</span>
      {myRole === 'teacher' && (
        <span className="text-[10px] font-bold tracking-[0.08em] uppercase text-cherry-bright">
          ({copy.masthead.youBadge})
        </span>
      )}
      <span className="font-display text-sm font-bold text-ink">{scoreTeacher}</span>
    </div>

    {multiplier > 1 && (
      <>
        <span aria-hidden="true" className="h-3.5 w-px bg-line-strong" />
        <span className="rounded-sm border border-cherry-bright/45 bg-cherry-wash px-1.5 py-0.5 text-[10px] font-bold tracking-[0.1em] uppercase text-cherry-bright">
          {copy.masthead.multiplierBadge}
        </span>
      </>
    )}
  </div>
);
