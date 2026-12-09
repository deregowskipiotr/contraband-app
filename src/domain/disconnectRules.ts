import { DISCONNECT_PAUSE_DELAY_MS } from '@/domain/constants';
import type { PauseReason, Phase, TimerStatus } from '@/domain/types';

export type DisconnectDecision = 'pause' | 'resume' | 'none';

export interface DisconnectEvalInput {
  phase: Phase;
  timerStatus: TimerStatus;
  pauseReason: PauseReason | null;
  partnerOnline: boolean;
  offlineForMs: number;
}

const PAUSABLE_PHASES: ReadonlySet<Phase> = new Set([
  'passport',
  'round',
  'black_market',
  'last_crossing',
]);

export const evaluateDisconnectTransition = (
  input: DisconnectEvalInput,
): DisconnectDecision => {
  if (!PAUSABLE_PHASES.has(input.phase)) {
    return 'none';
  }

  if (
    !input.partnerOnline &&
    input.timerStatus === 'running' &&
    input.offlineForMs >= DISCONNECT_PAUSE_DELAY_MS
  ) {
    return 'pause';
  }

  if (
    input.partnerOnline &&
    input.timerStatus === 'paused' &&
    input.pauseReason === 'disconnect'
  ) {
    return 'resume';
  }

  return 'none';
};
