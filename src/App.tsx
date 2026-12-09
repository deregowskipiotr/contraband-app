import { useCallback, useEffect, useState } from 'react';

import { Button } from '@/components/Button';
import { AppShell } from '@/components/layout/AppShell';
import { ConnectionBanner } from '@/components/layout/ConnectionBanner';
import { Masthead } from '@/components/layout/Masthead';
import { copy } from '@/copy';
import type { Role } from '@/domain/types';
import { useDisconnectGuard } from '@/hooks/useDisconnectGuard';
import { navigate, roomPath, useRoute } from '@/lib/route';
import { LandingScreen } from '@/screens/LandingScreen';
import { LobbyScreen } from '@/screens/LobbyScreen';
import { PassportControlScreen } from '@/screens/PassportControlScreen';
import { RoundScreen } from '@/screens/RoundScreen';
import { useRoomStore } from '@/state/roomStore';
import {
  selectActiveInspectionCard,
  selectCanCallInspection,
  selectCurrentScene,
  selectIAmReady,
  selectMyCallsLeft,
  selectMyCardsForRound,
  selectPartnerReady,
  selectWiretappedCardsForRound,
} from '@/state/selectors';

export const App = () => {
  const route = useRoute();
  const [busy, setBusy] = useState(false);

  const connection = useRoomStore((s) => s.connection);
  const error = useRoomStore((s) => s.error);
  const role = useRoomStore((s) => s.role);
  const room = useRoomStore((s) => s.room);
  const cards = useRoomStore((s) => s.cards);
  const partnerOnline = useRoomStore((s) => s.partnerOnline);
  const clockOffsetMs = useRoomStore((s) => s.clockOffsetMs);

  const createRoom = useRoomStore((s) => s.createRoom);
  const joinRoom = useRoomStore((s) => s.joinRoom);
  const rejoin = useRoomStore((s) => s.rejoin);
  const leave = useRoomStore((s) => s.leave);
  const clearError = useRoomStore((s) => s.clearError);
  const ready = useRoomStore((s) => s.ready);
  const toggleSmuggled = useRoomStore((s) => s.toggleSmuggled);
  const callInspection = useRoomStore((s) => s.callInspection);
  const resolveInspection = useRoomStore((s) => s.resolveInspection);
  const resolveCustomsStamp = useRoomStore((s) => s.resolveCustomsStamp);
  const catchEmbargo = useRoomStore((s) => s.catchEmbargo);
  const awardCleanGetaway = useRoomStore((s) => s.awardCleanGetaway);
  const deploySmokeBomb = useRoomStore((s) => s.useSmokeBomb);
  const pause = useRoomStore((s) => s.pause);
  const resume = useRoomStore((s) => s.resume);
  const addTime = useRoomStore((s) => s.addTime);
  const endRound = useRoomStore((s) => s.endRound);
  const advancePhase = useRoomStore((s) => s.advancePhase);

  const routeCode = route.kind === 'room' ? route.code : null;
  const loadedCode = room?.code ?? null;

  useEffect(() => {
    if (!routeCode || loadedCode === routeCode) {
      return;
    }

    let cancelled = false;

    const connectToRoom = async () => {
      const reclaimed = await rejoin(routeCode);
      if (cancelled || reclaimed) {
        return;
      }
      const currentErr = useRoomStore.getState().error;
      if (currentErr === 'EXPIRED' || currentErr === 'NOT_FOUND') {
        return;
      }
      await joinRoom(routeCode);
    };

    void connectToRoom();

    return () => {
      cancelled = true;
    };
  }, [routeCode, loadedCode, rejoin, joinRoom]);

  const handlePauseDisconnect = useCallback(() => {
    void pause('disconnect');
  }, [pause]);

  const handleResumeDisconnect = useCallback(() => {
    void resume();
  }, [resume]);

  useDisconnectGuard({
    phase: room?.phase ?? null,
    timerStatus: room?.timerStatus ?? null,
    pauseReason: room?.pauseReason ?? null,
    partnerOnline,
    onPauseDisconnect: handlePauseDisconnect,
    onResumeDisconnect: handleResumeDisconnect,
  });

  const handleCreateRoom = async (creatorRole: Role) => {
    setBusy(true);
    try {
      const created = await createRoom(creatorRole);
      if (created) {
        navigate(roomPath(created.code));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (code: string) => {
    setBusy(true);
    try {
      const joined = await joinRoom(code);
      if (joined) {
        navigate(roomPath(joined.code));
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveRoom = () => {
    leave();
    navigate('/');
  };

  if (route.kind === 'landing') {
    return (
      <AppShell>
        <LandingScreen
          error={error}
          busy={busy}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onClearError={clearError}
        />
      </AppShell>
    );
  }

  if (!room || !role) {
    if (error) {
      return (
        <AppShell className="justify-center">
          <section className="surface-obsidian mx-auto flex w-full max-w-md flex-col gap-4 rounded-sm p-8 text-center">
            <p className="label text-cherry-bright">{copy.closed.eyebrow}</p>
            <h1 className="font-display text-2xl font-bold text-ink">
              {copy.closed.heading}
            </h1>
            <p className="text-sm text-ink-muted">{copy.errors[error]}</p>
            <Button
              variant="primary"
              size="md"
              icon={null}
              onClick={handleLeaveRoom}
              className="mt-2 self-center"
            >
              {copy.closed.backHome}
            </Button>
          </section>
        </AppShell>
      );
    }

    return (
      <AppShell className="justify-center">
        <p className="text-center text-sm text-ink-muted">
          Connecting to room {route.code}...
        </p>
      </AppShell>
    );
  }

  const scene = selectCurrentScene({ room });
  const myCards = selectMyCardsForRound({ room, cards, role });
  const wiretappedCards = selectWiretappedCardsForRound({ room, cards, role });
  const activeInspectionCard = selectActiveInspectionCard({ room, cards });
  const iAmReady = selectIAmReady({ room, role });
  const partnerReady = selectPartnerReady({ room, role });
  const myCallsLeft = selectMyCallsLeft({ room, role });
  const canCallInspection = selectCanCallInspection({ room, role });

  return (
    <AppShell>
      <ConnectionBanner status={connection} />

      <Masthead
        room={room}
        role={role}
        partnerOnline={partnerOnline}
        onPause={() => void pause('manual')}
        onResume={() => void resume()}
        onAddTime={() => void addTime(120)}
        onEndRound={() => void endRound()}
        onAdvancePhase={() => void advancePhase()}
        onLeave={handleLeaveRoom}
      />

      {room.phase === 'lobby' && (
        <LobbyScreen room={room} role={role} onLeave={handleLeaveRoom} />
      )}

      {room.phase === 'passport' && (
        <PassportControlScreen
          room={room}
          role={role}
          iAmReady={iAmReady}
          partnerReady={partnerReady}
          clockOffsetMs={clockOffsetMs}
          onReady={() => void ready()}
          onResume={() => void resume()}
        />
      )}

      {room.phase === 'round' && scene && (
        <RoundScreen
          room={room}
          role={role}
          scene={scene}
          myCards={myCards}
          wiretappedCards={wiretappedCards}
          activeInspectionCard={activeInspectionCard}
          iAmReady={iAmReady}
          partnerReady={partnerReady}
          myCallsLeft={myCallsLeft}
          canCallInspection={canCallInspection}
          clockOffsetMs={clockOffsetMs}
          onReady={() => void ready()}
          onToggleSmuggled={(id) => void toggleSmuggled(id)}
          onCallInspection={() => void callInspection()}
          onResolveInspection={(verdict, cardId) =>
            void resolveInspection(verdict, cardId)
          }
          onResolveCustomsStamp={(approved) => void resolveCustomsStamp(approved)}
          onCatchEmbargo={(word) => void catchEmbargo(word)}
          onAwardCleanGetaway={() => void awardCleanGetaway()}
          onUseSmokeBomb={() => void deploySmokeBomb()}
          onResume={() => void resume()}
          onEndRound={() => void endRound()}
        />
      )}

      {(room.phase === 'round_summary' ||
        room.phase === 'black_market' ||
        room.phase === 'last_crossing' ||
        room.phase === 'debrief') && (
        <section className="surface-obsidian mx-auto my-auto flex w-full max-w-lg flex-col gap-4 rounded-sm p-8 text-center">
          <p className="label">Task 6 Preview</p>
          <h1 className="font-display text-2xl font-bold text-ink">
            {copy.pendingTask6.heading(room.phase)}
          </h1>
          <p className="text-sm text-ink-muted">{copy.pendingTask6.body}</p>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            {room.phase !== 'debrief' && (
              <Button
                variant="primary"
                size="md"
                icon={null}
                onClick={() => void advancePhase()}
              >
                {copy.pendingTask6.continueButton}
              </Button>
            )}
            <Button
              variant="secondary"
              size="md"
              icon={null}
              onClick={handleLeaveRoom}
            >
              {copy.pendingTask6.leaveButton}
            </Button>
          </div>
        </section>
      )}
    </AppShell>
  );
};

export default App;
