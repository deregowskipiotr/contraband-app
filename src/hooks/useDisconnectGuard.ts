import { useEffect } from 'react';

import { DISCONNECT_PAUSE_DELAY_MS } from '@/domain/constants';
import { evaluateDisconnectTransition } from '@/domain/disconnectRules';
import type { PauseReason, Phase, TimerStatus } from '@/domain/types';

export interface UseDisconnectGuardOptions {
  phase: Phase | null;
  timerStatus: TimerStatus | null;
  pauseReason: PauseReason | null;
  partnerOnline: boolean;
  onPauseDisconnect: () => void;
  onResumeDisconnect: () => void;
}

export const useDisconnectGuard = ({
  phase,
  timerStatus,
  pauseReason,
  partnerOnline,
  onPauseDisconnect,
  onResumeDisconnect,
}: UseDisconnectGuardOptions): void => {
  useEffect(() => {
    if (!phase || !timerStatus) {
      return;
    }

    const immediateDecision = evaluateDisconnectTransition({
      phase,
      timerStatus,
      pauseReason,
      partnerOnline,
      offlineForMs: 0,
    });

    if (immediateDecision === 'resume') {
      onResumeDisconnect();
      return;
    }

    if (partnerOnline || timerStatus !== 'running') {
      return;
    }

    const delayedDecision = evaluateDisconnectTransition({
      phase,
      timerStatus,
      pauseReason,
      partnerOnline,
      offlineForMs: DISCONNECT_PAUSE_DELAY_MS,
    });

    if (delayedDecision !== 'pause') {
      return;
    }

    const timerId = globalThis.setTimeout(() => {
      onPauseDisconnect();
    }, DISCONNECT_PAUSE_DELAY_MS);

    return () => {
      globalThis.clearTimeout(timerId);
    };
  }, [
    phase,
    timerStatus,
    pauseReason,
    partnerOnline,
    onPauseDisconnect,
    onResumeDisconnect,
  ]);
};
