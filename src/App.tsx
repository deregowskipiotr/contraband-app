import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';

import { AppShell } from '@/components/layout/AppShell';
import { ConnectionBanner } from '@/components/layout/ConnectionBanner';
import { Masthead } from '@/components/layout/Masthead';
import type { Role } from '@/domain/types';
import { useDisconnectGuard } from '@/hooks/useDisconnectGuard';
import { navigate, roomPath, useRoute } from '@/lib/route';
import { BlackMarketScreen } from '@/screens/BlackMarketScreen';
import { DebriefScreen } from '@/screens/DebriefScreen';
import { LandingScreen } from '@/screens/LandingScreen';
import { LastCrossingScreen } from '@/screens/LastCrossingScreen';
import { LobbyScreen } from '@/screens/LobbyScreen';
import { PassportControlScreen } from '@/screens/PassportControlScreen';
import { RoomClosedScreen } from '@/screens/RoomClosedScreen';
import { RoundScreen } from '@/screens/RoundScreen';
import { RoundSummaryScreen } from '@/screens/RoundSummaryScreen';
import { useRoomStore } from '@/state/roomStore';
import {
  selectActiveInspectionCard,
  selectCanCallInspection,
  selectCurrentScene,
  selectFinaleItems,
  selectFinalePrompt,
  selectIAmReady,
  selectMyCallsLeft,
  selectMyCardsForRound,
  selectMyPowers,
  selectMyScore,
  selectPartnerReady,
  selectRoundEvents,
  selectSeizedGoods,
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
  const buyPower = useRoomStore((s) => s.buyPower);
  const deploySmokeBomb = useRoomStore((s) => s.useSmokeBomb);
  const pause = useRoomStore((s) => s.pause);
  const resume = useRoomStore((s) => s.resume);
  const addTime = useRoomStore((s) => s.addTime);
  const endRound = useRoomStore((s) => s.endRound);
  const revealDisputedCard = useRoomStore((s) => s.revealDisputedCard);
  const advancePhase = useRoomStore((s) => s.advancePhase);
  const markFinaleItem = useRoomStore((s) => s.markFinaleItem);

  const routeCode = route.kind === 'room' ? route.code : null;
  const loadedCode = room?.code ?? null;
  const prevRouteKindRef = useRef(route.kind);

  useEffect(() => {
    const prevKind = prevRouteKindRef.current;
    prevRouteKindRef.current = route.kind;

    if (prevKind === 'room' && route.kind === 'landing') {
      leave();
    }
  }, [route.kind, leave]);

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
      <MotionConfig reducedMotion="user">
        <AppShell>
          <LandingScreen
            error={error}
            busy={busy}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onClearError={clearError}
          />
        </AppShell>
      </MotionConfig>
    );
  }

  if (!room || !role) {
    if (error) {
      return (
        <MotionConfig reducedMotion="user">
          <AppShell className="justify-center">
            <RoomClosedScreen error={error} onStartNew={handleLeaveRoom} />
          </AppShell>
        </MotionConfig>
      );
    }

    return (
      <MotionConfig reducedMotion="user">
        <AppShell className="justify-center">
          <p role="status" aria-live="polite" className="text-center text-sm text-ink-muted">
            Connecting to room {route.code}...
          </p>
        </AppShell>
      </MotionConfig>
    );
  }

  const scene = selectCurrentScene({ room });
  const finalePrompt = selectFinalePrompt({ room });
  const myCards = selectMyCardsForRound({ room, cards, role });
  const wiretappedCards = selectWiretappedCardsForRound({ room, cards, role });
  const activeInspectionCard = selectActiveInspectionCard({ room, cards });
  const seizedGoods = selectSeizedGoods({ cards });
  const finaleItems = selectFinaleItems({ room, cards });
  const roundEvents = selectRoundEvents({ room });
  const iAmReady = selectIAmReady({ room, role });
  const partnerReady = selectPartnerReady({ room, role });
  const myScore = selectMyScore({ room, role });
  const myPowers = selectMyPowers({ room, role });
  const myCallsLeft = selectMyCallsLeft({ room, role });
  const canCallInspection = selectCanCallInspection({ room, role });

  const phaseKey = `${room.phase}-${room.roundNumber}`;

  return (
    <MotionConfig reducedMotion="user">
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

        <AnimatePresence mode="wait">
          <motion.div
            key={phaseKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="flex flex-1 flex-col"
          >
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

            {room.phase === 'round_summary' && (
              <RoundSummaryScreen
                room={room}
                role={role}
                cards={cards}
                roundEvents={roundEvents}
                iAmReady={iAmReady}
                partnerReady={partnerReady}
                onRevealDisputedCard={(id) => void revealDisputedCard(id)}
                onReady={() => void ready()}
              />
            )}

            {room.phase === 'black_market' && (
              <BlackMarketScreen
                room={room}
                myScore={myScore}
                myPowers={myPowers}
                iAmReady={iAmReady}
                partnerReady={partnerReady}
                error={error}
                clockOffsetMs={clockOffsetMs}
                onBuyPower={(power) => void buyPower(power)}
                onReady={() => void ready()}
                onResume={() => void resume()}
              />
            )}

            {room.phase === 'last_crossing' && (
              <LastCrossingScreen
                room={room}
                role={role}
                prompt={finalePrompt}
                finaleItems={finaleItems}
                clockOffsetMs={clockOffsetMs}
                onMarkFinaleItem={(id, usedBy) => void markFinaleItem(id, usedBy)}
                onResume={() => void resume()}
                onFinish={() => void advancePhase()}
              />
            )}

            {room.phase === 'debrief' && (
              <DebriefScreen
                room={room}
                role={role}
                seizedGoods={seizedGoods}
                finaleItems={finaleItems}
                onLeave={handleLeaveRoom}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </AppShell>
    </MotionConfig>
  );
};

export default App;
