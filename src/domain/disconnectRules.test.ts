import { describe, expect, it } from 'vitest';

import { DISCONNECT_PAUSE_DELAY_MS } from '@/domain/constants';
import { evaluateDisconnectTransition } from '@/domain/disconnectRules';

describe('disconnect rules', () => {
  it('pauses when partner has been offline at least 5 seconds during a running timer', () => {
    expect(
      evaluateDisconnectTransition({
        phase: 'round',
        timerStatus: 'running',
        pauseReason: null,
        partnerOnline: false,
        offlineForMs: DISCONNECT_PAUSE_DELAY_MS - 1,
      }),
    ).toBe('none');

    expect(
      evaluateDisconnectTransition({
        phase: 'round',
        timerStatus: 'running',
        pauseReason: null,
        partnerOnline: false,
        offlineForMs: DISCONNECT_PAUSE_DELAY_MS,
      }),
    ).toBe('pause');
  });

  it('resumes only when paused due to disconnect and partner returns', () => {
    expect(
      evaluateDisconnectTransition({
        phase: 'round',
        timerStatus: 'paused',
        pauseReason: 'disconnect',
        partnerOnline: true,
        offlineForMs: 0,
      }),
    ).toBe('resume');

    expect(
      evaluateDisconnectTransition({
        phase: 'round',
        timerStatus: 'paused',
        pauseReason: 'manual',
        partnerOnline: true,
        offlineForMs: 0,
      }),
    ).toBe('none');

    expect(
      evaluateDisconnectTransition({
        phase: 'round',
        timerStatus: 'paused',
        pauseReason: 'inspection',
        partnerOnline: true,
        offlineForMs: 0,
      }),
    ).toBe('none');
  });

  it('does nothing in non-pausable phases', () => {
    expect(
      evaluateDisconnectTransition({
        phase: 'lobby',
        timerStatus: 'running',
        pauseReason: null,
        partnerOnline: false,
        offlineForMs: 10_000,
      }),
    ).toBe('none');

    expect(
      evaluateDisconnectTransition({
        phase: 'debrief',
        timerStatus: 'paused',
        pauseReason: 'disconnect',
        partnerOnline: true,
        offlineForMs: 0,
      }),
    ).toBe('none');
  });
});
