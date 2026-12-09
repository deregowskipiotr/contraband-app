import {
  ADD_TIME_MAX_SECONDS,
  ADD_TIME_MIN_SECONDS,
  CALL_LIMITS,
  CUSTOMS_STAMP_WINDOW_MS,
  FINALE_FALLBACK_CARD_COUNT,
  MAX_CLEAN_GETAWAYS_PER_ROUND,
  POWER_COSTS,
  ROOM_TTL_MS,
  SCORE_VALUES,
  SEGMENT_DURATION_MS,
  SMOKE_BOMB_WINDOW_MS,
  oppositeRole,
  scoreMultiplierForRound,
} from '@/domain/constants';
import { normalizeCode } from '@/domain/codes';
import { RoomError } from '@/domain/errors';
import { remainingFromEndsAt } from '@/domain/timer';
import type {
  EmbargoSets,
  EmbargoWord,
  GameState,
  PlayerPowers,
  Role,
  RoomAction,
  RoomState,
  RoundCard,
  RoundEvent,
  RoundNumber,
} from '@/domain/types';

export interface CreateRoomInput {
  code: string;
  creatorRole: Role;
  dealtCards: RoundCard[];
  sceneIds: string[];
  embargoSets: EmbargoSets;
  finalePromptId: string;
  now: number;
}

const assertNever = (value: never): never => {
  throw new RoomError('INVALID_ACTION', `Unhandled action: ${JSON.stringify(value)}`);
};

const toIso = (epochMs: number): string => new Date(epochMs).toISOString();

const emptyPowers = (): PlayerPowers => ({
  wiretap: 'none',
  smoke_bomb: 'none',
  decoy: 'none',
});

const ensureNotExpired = (room: RoomState, now: number): void => {
  if (now >= Date.parse(room.expiresAt)) {
    throw new RoomError('EXPIRED', 'This room has expired.');
  }
};

const ensureActorMatches = (expected: Role, actual: Role): void => {
  if (expected !== actual) {
    throw new RoomError('UNAUTHORIZED', 'You are not allowed to perform this action.');
  }
};

const ensureTeacher = (actorRole: Role): void => {
  if (actorRole !== 'teacher') {
    throw new RoomError('UNAUTHORIZED', 'Only the teacher can perform this action.');
  }
};

const embargoWordsForRound = (
  embargoSets: EmbargoSets,
  roundNumber: RoundNumber,
): EmbargoWord[] => {
  if (roundNumber < 3) {
    return [];
  }
  const words = embargoSets[roundNumber - 3];
  return words.map((word) => ({ word, caughtBy: null }));
};

const applyScoreDelta = (
  room: RoomState,
  role: Role,
  delta: number,
): Pick<RoomState, 'scoreTeacher' | 'scoreStudent'> => ({
  scoreTeacher:
    role === 'teacher' ? Math.max(0, room.scoreTeacher + delta) : room.scoreTeacher,
  scoreStudent:
    role === 'student' ? Math.max(0, room.scoreStudent + delta) : room.scoreStudent,
});

const makeEvent = (
  room: RoomState,
  suffix: string,
  kind: RoundEvent['kind'],
  actor: RoundEvent['actor'],
  pointsDelta: number,
  label: string,
): RoundEvent => ({
  id: `${room.code}-r${room.rev + 1}-${suffix}`,
  roundNumber: room.roundNumber,
  kind,
  actor,
  pointsDelta,
  label,
});

const commitState = (
  state: GameState,
  roomPatch: Partial<RoomState>,
  cards: RoundCard[],
  now: number,
): GameState => ({
  room: {
    ...state.room,
    ...roomPatch,
    rev: state.room.rev + 1,
    expiresAt: toIso(now + ROOM_TTL_MS),
  },
  cards,
  embargoSets: state.embargoSets,
});

const advancePhaseInternal = (state: GameState, now: number): GameState => {
  const { room, cards, embargoSets } = state;
  const nowIso = toIso(now);

  if (room.phase === 'passport') {
    return commitState(
      state,
      {
        phase: 'round',
        roundNumber: 1,
        timerStatus: 'idle',
        endsAt: null,
        pausedRemainingMs: null,
        pauseReason: null,
        readyTeacher: false,
        readyStudent: false,
        callsLeftTeacher: CALL_LIMITS.teacher,
        callsLeftStudent: CALL_LIMITS.student,
        cleanGetawaysUsed: 0,
        embargoWords: [],
        inspection: null,
        smokeBomb: null,
      },
      cards,
      now,
    );
  }

  if (room.phase === 'round_summary') {
    if (room.roundNumber === 3) {
      return commitState(
        state,
        {
          phase: 'black_market',
          timerStatus: 'running',
          endsAt: toIso(now + SEGMENT_DURATION_MS.black_market),
          pausedRemainingMs: null,
          pauseReason: null,
          readyTeacher: false,
          readyStudent: false,
          inspection: null,
          smokeBomb: null,
        },
        cards,
        now,
      );
    }

    if (room.roundNumber === 5) {
      const seizedCards = cards.filter((card) => card.seized);
      let finaleCardIds: string[];
      let nextCards = cards;

      if (seizedCards.length > 0) {
        finaleCardIds = seizedCards.map((card) => card.id);
      } else {
        const preferred = [
          ...cards.filter((card) => card.markedSmuggled),
          ...cards.filter((card) => !card.markedSmuggled),
        ];
        const fallbackIds = new Set(
          preferred.slice(0, FINALE_FALLBACK_CARD_COUNT).map((card) => card.id),
        );
        finaleCardIds = Array.from(fallbackIds);
        nextCards = cards.map((card) =>
          fallbackIds.has(card.id)
            ? { ...card, revealedAt: card.revealedAt ?? nowIso }
            : card,
        );
      }

      return commitState(
        state,
        {
          phase: 'last_crossing',
          finaleCardIds,
          timerStatus: 'running',
          endsAt: toIso(now + SEGMENT_DURATION_MS.last_crossing),
          pausedRemainingMs: null,
          pauseReason: null,
          readyTeacher: false,
          readyStudent: false,
          inspection: null,
          smokeBomb: null,
        },
        nextCards,
        now,
      );
    }

    const nextRound = (room.roundNumber + 1) as RoundNumber;
    return commitState(
      state,
      {
        phase: 'round',
        roundNumber: nextRound,
        timerStatus: 'idle',
        endsAt: null,
        pausedRemainingMs: null,
        pauseReason: null,
        readyTeacher: false,
        readyStudent: false,
        callsLeftTeacher: CALL_LIMITS.teacher,
        callsLeftStudent: CALL_LIMITS.student,
        cleanGetawaysUsed: 0,
        embargoWords: embargoWordsForRound(embargoSets, nextRound),
        inspection: null,
        smokeBomb: null,
      },
      cards,
      now,
    );
  }

  if (room.phase === 'black_market') {
    return commitState(
      state,
      {
        phase: 'round',
        roundNumber: 4,
        timerStatus: 'idle',
        endsAt: null,
        pausedRemainingMs: null,
        pauseReason: null,
        readyTeacher: false,
        readyStudent: false,
        callsLeftTeacher: CALL_LIMITS.teacher,
        callsLeftStudent: CALL_LIMITS.student,
        cleanGetawaysUsed: 0,
        embargoWords: embargoWordsForRound(embargoSets, 4),
        inspection: null,
        smokeBomb: null,
      },
      cards,
      now,
    );
  }

  if (room.phase === 'last_crossing') {
    return commitState(
      state,
      {
        phase: 'debrief',
        timerStatus: 'idle',
        endsAt: null,
        pausedRemainingMs: null,
        pauseReason: null,
        readyTeacher: false,
        readyStudent: false,
        inspection: null,
        smokeBomb: null,
      },
      cards,
      now,
    );
  }

  return state;
};

export const createRoomState = (input: CreateRoomInput): GameState => {
  const code = normalizeCode(input.code);

  const room: RoomState = {
    code,
    rev: 1,
    phase: 'lobby',
    roundNumber: 1,
    sceneIds: [...input.sceneIds],
    finalePromptId: input.finalePromptId,
    finaleCardIds: [],
    creatorRole: input.creatorRole,
    joinedTeacher: input.creatorRole === 'teacher',
    joinedStudent: input.creatorRole === 'student',
    readyTeacher: false,
    readyStudent: false,
    timerStatus: 'idle',
    endsAt: null,
    pausedRemainingMs: null,
    pauseReason: null,
    scoreTeacher: 0,
    scoreStudent: 0,
    callsLeftTeacher: CALL_LIMITS.teacher,
    callsLeftStudent: CALL_LIMITS.student,
    cleanGetawaysUsed: 0,
    embargoWords: [],
    inspection: null,
    smokeBomb: null,
    powers: {
      teacher: emptyPowers(),
      student: emptyPowers(),
    },
    events: [],
    expiresAt: toIso(input.now + ROOM_TTL_MS),
  };

  return {
    room,
    cards: input.dealtCards.map((card) => ({ ...card, roomCode: code })),
    embargoSets: input.embargoSets,
  };
};

export const joinRoomState = (state: GameState, now: number): GameState => {
  const { room, cards } = state;
  ensureNotExpired(room, now);

  if (room.phase !== 'lobby' || (room.joinedTeacher && room.joinedStudent)) {
    throw new RoomError('ROOM_FULL', 'This room already has two players.');
  }

  return commitState(
    state,
    {
      joinedTeacher: true,
      joinedStudent: true,
      phase: 'passport',
      timerStatus: 'running',
      endsAt: toIso(now + SEGMENT_DURATION_MS.passport),
      pausedRemainingMs: null,
      pauseReason: null,
      readyTeacher: false,
      readyStudent: false,
    },
    cards,
    now,
  );
};

export const filterVisibleCards = (
  room: RoomState,
  cards: readonly RoundCard[],
  viewerRole: Role,
): RoundCard[] => {
  const roundsStarted = room.phase !== 'lobby' && room.phase !== 'passport';

  return cards
    .filter((card) => {
      const isOwnActiveOrPast =
        roundsStarted &&
        card.ownerRole === viewerRole &&
        card.roundNumber <= room.roundNumber;

      if (isOwnActiveOrPast) {
        return true;
      }

      if (card.seized || card.revealedAt !== null) {
        return true;
      }

      if (roundsStarted && card.wiretapped && card.roundNumber <= room.roundNumber) {
        return true;
      }

      return false;
    })
    .map((card) =>
      card.ownerRole === viewerRole && card.wiretapped
        ? { ...card, wiretapped: false }
        : card,
    );
};

export const applyRoomAction = (
  state: GameState,
  action: RoomAction,
  actorRole: Role,
  now: number,
  random: () => number = () => 0,
): GameState => {
  const { room, cards } = state;
  ensureNotExpired(room, now);

  const nowIso = toIso(now);
  const multiplier = scoreMultiplierForRound(room.roundNumber);

  switch (action.type) {
    case 'ready': {
      ensureActorMatches(action.role, actorRole);

      const isReadingRound = room.phase === 'round' && room.timerStatus === 'idle';
      const isReadyPhase =
        room.phase === 'passport' ||
        room.phase === 'round_summary' ||
        room.phase === 'black_market' ||
        isReadingRound;

      if (!isReadyPhase) {
        return state;
      }

      const alreadyReady =
        action.role === 'teacher' ? room.readyTeacher : room.readyStudent;
      if (alreadyReady) {
        return state;
      }

      const nextReadyTeacher = room.readyTeacher || action.role === 'teacher';
      const nextReadyStudent = room.readyStudent || action.role === 'student';

      if (!nextReadyTeacher || !nextReadyStudent) {
        return commitState(
          state,
          {
            readyTeacher: nextReadyTeacher,
            readyStudent: nextReadyStudent,
          },
          cards,
          now,
        );
      }

      if (isReadingRound) {
        let nextCards = cards;
        const nextPowers = {
          teacher: { ...room.powers.teacher },
          student: { ...room.powers.student },
        };

        if (room.roundNumber === 4) {
          const roles: Role[] = ['teacher', 'student'];
          for (const buyer of roles) {
            if (nextPowers[buyer].wiretap === 'owned') {
              const targetRole = oppositeRole(buyer);
              const candidates = nextCards.filter(
                (card) =>
                  card.roundNumber === 4 &&
                  card.ownerRole === targetRole &&
                  !card.seized &&
                  !card.wiretapped,
              );
              if (candidates.length > 0) {
                const index = Math.min(
                  candidates.length - 1,
                  Math.max(0, Math.floor(random() * candidates.length)),
                );
                const chosenId = candidates[index].id;
                nextCards = nextCards.map((card) =>
                  card.id === chosenId ? { ...card, wiretapped: true } : card,
                );
              }
              nextPowers[buyer].wiretap = 'used';
            }
          }
        }

        return commitState(
          state,
          {
            readyTeacher: false,
            readyStudent: false,
            timerStatus: 'running',
            endsAt: toIso(now + SEGMENT_DURATION_MS.round),
            pausedRemainingMs: null,
            pauseReason: null,
            powers: nextPowers,
          },
          nextCards,
          now,
        );
      }

      return advancePhaseInternal(state, now);
    }

    case 'toggleSmuggled': {
      ensureActorMatches(action.role, actorRole);

      if (room.phase !== 'round' || room.inspection !== null) {
        return state;
      }

      const targetCard = cards.find(
        (card) =>
          card.id === action.roundCardId &&
          card.ownerRole === action.role &&
          card.roundNumber === room.roundNumber &&
          !card.seized,
      );

      if (!targetCard) {
        return state;
      }

      const nextCards = cards.map((card) =>
        card.id === targetCard.id
          ? { ...card, markedSmuggled: !card.markedSmuggled }
          : card,
      );

      return commitState(state, {}, nextCards, now);
    }

    case 'callInspection': {
      ensureActorMatches(action.caller, actorRole);

      if (
        room.phase !== 'round' ||
        room.timerStatus !== 'running' ||
        room.inspection !== null
      ) {
        return state;
      }

      const callsLeft =
        action.caller === 'teacher' ? room.callsLeftTeacher : room.callsLeftStudent;
      if (callsLeft <= 0) {
        return state;
      }

      const pausedRemainingMs = remainingFromEndsAt(room.endsAt, now) ?? 0;

      return commitState(
        state,
        {
          timerStatus: 'paused',
          endsAt: null,
          pausedRemainingMs,
          pauseReason: 'inspection',
          callsLeftTeacher:
            action.caller === 'teacher'
              ? room.callsLeftTeacher - 1
              : room.callsLeftTeacher,
          callsLeftStudent:
            action.caller === 'student'
              ? room.callsLeftStudent - 1
              : room.callsLeftStudent,
          inspection: {
            caller: action.caller,
            target: oppositeRole(action.caller),
            stage: 'awaiting_verdict',
            seizedCardId: null,
            stampEndsAt: null,
          },
        },
        cards,
        now,
      );
    }

    case 'resolveInspection': {
      ensureActorMatches(action.target, actorRole);

      if (
        room.phase !== 'round' ||
        room.inspection === null ||
        room.inspection.stage !== 'awaiting_verdict' ||
        room.inspection.target !== action.target
      ) {
        return state;
      }

      const caller = room.inspection.caller;

      if (action.verdict === 'clear') {
        const resumeMs = Math.max(0, room.pausedRemainingMs ?? 0);
        const callerHasDecoy = room.powers[caller].decoy === 'owned';

        if (callerHasDecoy) {
          const nextPowers = {
            teacher: { ...room.powers.teacher },
            student: { ...room.powers.student },
          };
          nextPowers[caller].decoy = 'used';

          const event = makeEvent(
            room,
            'decoy',
            'decoy_saved',
            caller,
            0,
            'Decoy absorbed false alarm',
          );

          return commitState(
            state,
            {
              timerStatus: 'running',
              endsAt: toIso(now + resumeMs),
              pausedRemainingMs: null,
              pauseReason: null,
              inspection: null,
              powers: nextPowers,
              events: [...room.events, event],
            },
            cards,
            now,
          );
        }

        const penalty = SCORE_VALUES.falseAlarmPenalty * multiplier;
        const scores = applyScoreDelta(room, caller, -penalty);
        const event = makeEvent(
          room,
          'false-alarm',
          'false_alarm',
          caller,
          -penalty,
          'False alarm',
        );

        return commitState(
          state,
          {
            ...scores,
            timerStatus: 'running',
            endsAt: toIso(now + resumeMs),
            pausedRemainingMs: null,
            pauseReason: null,
            inspection: null,
            events: [...room.events, event],
          },
          cards,
          now,
        );
      }

      if (!action.seizedCardId) {
        return state;
      }

      const seizedCard = cards.find(
        (card) =>
          card.id === action.seizedCardId &&
          card.ownerRole === action.target &&
          card.roundNumber === room.roundNumber &&
          !card.seized,
      );

      if (!seizedCard) {
        return state;
      }

      const reward = SCORE_VALUES.seized * multiplier;
      const scores = applyScoreDelta(room, caller, reward);
      const nextCards = cards.map((card) =>
        card.id === seizedCard.id
          ? { ...card, seized: true, seizedBy: caller, revealedAt: nowIso }
          : card,
      );
      const event = makeEvent(
        room,
        'seized',
        'seized',
        caller,
        reward,
        seizedCard.phrase,
      );

      return commitState(
        state,
        {
          ...scores,
          inspection: {
            ...room.inspection,
            stage: 'customs_stamp',
            seizedCardId: seizedCard.id,
            stampEndsAt: toIso(now + CUSTOMS_STAMP_WINDOW_MS),
          },
          events: [...room.events, event],
        },
        nextCards,
        now,
      );
    }

    case 'resolveCustomsStamp': {
      ensureTeacher(actorRole);

      if (
        room.phase !== 'round' ||
        room.inspection === null ||
        room.inspection.stage !== 'customs_stamp'
      ) {
        return state;
      }

      const caller = room.inspection.caller;
      const seizedCardId = room.inspection.seizedCardId;
      const resumeMs = Math.max(0, room.pausedRemainingMs ?? 0);

      let nextCards = cards;
      let nextScores = {
        scoreTeacher: room.scoreTeacher,
        scoreStudent: room.scoreStudent,
      };
      let nextEvents = room.events;

      if (action.approved && seizedCardId) {
        const stampedCard = cards.find((card) => card.id === seizedCardId);
        if (stampedCard) {
          const bonus = SCORE_VALUES.customsStamp * multiplier;
          nextScores = applyScoreDelta(room, caller, bonus);
          nextCards = cards.map((card) =>
            card.id === seizedCardId ? { ...card, customsStamped: true } : card,
          );
          nextEvents = [
            ...room.events,
            makeEvent(
              room,
              'stamp',
              'customs_stamp',
              caller,
              bonus,
              stampedCard.phrase,
            ),
          ];
        }
      }

      return commitState(
        state,
        {
          ...nextScores,
          timerStatus: 'running',
          endsAt: toIso(now + resumeMs),
          pausedRemainingMs: null,
          pauseReason: null,
          inspection: null,
          events: nextEvents,
        },
        nextCards,
        now,
      );
    }

    case 'catchEmbargo': {
      ensureActorMatches(action.catcher, actorRole);

      if (
        room.phase !== 'round' ||
        room.roundNumber < 3 ||
        room.timerStatus !== 'running' ||
        room.inspection !== null
      ) {
        return state;
      }

      const normalizedTarget = action.word.trim().toLowerCase();
      const matchIndex = room.embargoWords.findIndex(
        (entry) =>
          entry.word.toLowerCase() === normalizedTarget && entry.caughtBy === null,
      );

      if (matchIndex === -1) {
        return state;
      }

      const matchedWord = room.embargoWords[matchIndex].word;
      const nextEmbargo = room.embargoWords.map((entry, idx) =>
        idx === matchIndex ? { ...entry, caughtBy: action.catcher } : entry,
      );
      const reward = SCORE_VALUES.embargoCatch * multiplier;
      const scores = applyScoreDelta(room, action.catcher, reward);
      const event = makeEvent(
        room,
        `embargo-${matchIndex}`,
        'embargo',
        action.catcher,
        reward,
        matchedWord,
      );

      return commitState(
        state,
        {
          ...scores,
          embargoWords: nextEmbargo,
          events: [...room.events, event],
        },
        cards,
        now,
      );
    }

    case 'awardCleanGetaway': {
      ensureTeacher(actorRole);

      if (
        room.phase !== 'round' ||
        room.timerStatus === 'idle' ||
        room.cleanGetawaysUsed >= MAX_CLEAN_GETAWAYS_PER_ROUND
      ) {
        return state;
      }

      const reward = SCORE_VALUES.cleanGetaway * multiplier;
      const scores = applyScoreDelta(room, 'student', reward);
      const event = makeEvent(
        room,
        'clean-getaway',
        'clean_getaway',
        'student',
        reward,
        'Clean Getaway',
      );

      return commitState(
        state,
        {
          ...scores,
          cleanGetawaysUsed: room.cleanGetawaysUsed + 1,
          events: [...room.events, event],
        },
        cards,
        now,
      );
    }

    case 'buyPower': {
      ensureActorMatches(action.role, actorRole);

      if (
        room.phase !== 'black_market' ||
        room.powers[action.role][action.power] !== 'none'
      ) {
        return state;
      }

      const cost = POWER_COSTS[action.power];
      const availableScore =
        action.role === 'teacher' ? room.scoreTeacher : room.scoreStudent;

      if (availableScore < cost) {
        throw new RoomError(
          'INSUFFICIENT_POINTS',
          'Not enough points to purchase this power.',
        );
      }

      const nextPowers = {
        teacher: { ...room.powers.teacher },
        student: { ...room.powers.student },
      };
      nextPowers[action.role][action.power] = 'owned';

      const scores = applyScoreDelta(room, action.role, -cost);
      const event = makeEvent(
        room,
        `power-${action.power}`,
        'power_bought',
        action.role,
        -cost,
        action.power,
      );

      return commitState(
        state,
        {
          ...scores,
          powers: nextPowers,
          events: [...room.events, event],
        },
        cards,
        now,
      );
    }

    case 'useSmokeBomb': {
      ensureActorMatches(action.role, actorRole);

      if (
        room.phase !== 'round' ||
        room.roundNumber < 4 ||
        room.timerStatus !== 'running' ||
        room.inspection !== null ||
        room.powers[action.role].smoke_bomb !== 'owned'
      ) {
        return state;
      }

      const nextPowers = {
        teacher: { ...room.powers.teacher },
        student: { ...room.powers.student },
      };
      nextPowers[action.role].smoke_bomb = 'used';

      const event = makeEvent(
        room,
        'smoke-bomb',
        'smoke_bomb',
        action.role,
        0,
        'Smoke Bomb deployed',
      );

      return commitState(
        state,
        {
          powers: nextPowers,
          smokeBomb: {
            activatedBy: action.role,
            endsAt: toIso(now + SMOKE_BOMB_WINDOW_MS),
          },
          events: [...room.events, event],
        },
        cards,
        now,
      );
    }

    case 'pause': {
      const pausablePhase =
        room.phase === 'passport' ||
        room.phase === 'round' ||
        room.phase === 'black_market' ||
        room.phase === 'last_crossing';

      if (
        !pausablePhase ||
        room.timerStatus !== 'running' ||
        room.inspection !== null
      ) {
        return state;
      }

      const pausedRemainingMs = remainingFromEndsAt(room.endsAt, now) ?? 0;

      return commitState(
        state,
        {
          timerStatus: 'paused',
          endsAt: null,
          pausedRemainingMs,
          pauseReason: action.reason,
        },
        cards,
        now,
      );
    }

    case 'resume': {
      if (
        room.timerStatus !== 'paused' ||
        room.pauseReason === 'inspection' ||
        room.inspection !== null
      ) {
        return state;
      }

      const resumeMs = Math.max(0, room.pausedRemainingMs ?? 0);

      return commitState(
        state,
        {
          timerStatus: 'running',
          endsAt: toIso(now + resumeMs),
          pausedRemainingMs: null,
          pauseReason: null,
        },
        cards,
        now,
      );
    }

    case 'addTime': {
      if (
        (room.timerStatus !== 'running' && room.timerStatus !== 'paused') ||
        room.inspection !== null
      ) {
        return state;
      }

      const clampedSeconds = Math.min(
        ADD_TIME_MAX_SECONDS,
        Math.max(ADD_TIME_MIN_SECONDS, Math.floor(action.seconds)),
      );
      const addMs = clampedSeconds * 1000;

      if (room.timerStatus === 'running') {
        const currentEnd = room.endsAt ? Date.parse(room.endsAt) : now;
        const base = Number.isNaN(currentEnd) ? now : Math.max(now, currentEnd);
        return commitState(
          state,
          { endsAt: toIso(base + addMs) },
          cards,
          now,
        );
      }

      const currentPaused = Math.max(0, room.pausedRemainingMs ?? 0);
      return commitState(
        state,
        { pausedRemainingMs: currentPaused + addMs },
        cards,
        now,
      );
    }

    case 'endRound': {
      if (
        room.phase !== 'round' ||
        room.timerStatus === 'idle' ||
        room.inspection !== null
      ) {
        return state;
      }

      let scoreTeacher = room.scoreTeacher;
      let scoreStudent = room.scoreStudent;
      const newEvents: RoundEvent[] = [];
      const reward = SCORE_VALUES.smuggled * multiplier;

      const nextCards = cards.map((card, index) => {
        if (
          card.roundNumber === room.roundNumber &&
          card.markedSmuggled &&
          !card.seized
        ) {
          if (card.ownerRole === 'teacher') {
            scoreTeacher += reward;
          } else {
            scoreStudent += reward;
          }
          newEvents.push(
            makeEvent(
              room,
              `smuggled-${index}`,
              'smuggled',
              card.ownerRole,
              reward,
              card.phrase,
            ),
          );
          return { ...card, revealedAt: nowIso };
        }
        return card;
      });

      return commitState(
        state,
        {
          phase: 'round_summary',
          timerStatus: 'idle',
          endsAt: null,
          pausedRemainingMs: null,
          pauseReason: null,
          readyTeacher: false,
          readyStudent: false,
          smokeBomb: null,
          scoreTeacher,
          scoreStudent,
          events: [...room.events, ...newEvents],
        },
        nextCards,
        now,
      );
    }

    case 'revealDisputedCard': {
      ensureTeacher(actorRole);

      if (room.phase !== 'round_summary') {
        return state;
      }

      const targetCard = cards.find(
        (card) =>
          card.id === action.roundCardId &&
          card.roundNumber === room.roundNumber &&
          card.revealedAt === null,
      );

      if (!targetCard) {
        return state;
      }

      const nextCards = cards.map((card) =>
        card.id === targetCard.id ? { ...card, revealedAt: nowIso } : card,
      );

      return commitState(state, {}, nextCards, now);
    }

    case 'advancePhase': {
      return advancePhaseInternal(state, now);
    }

    case 'markFinaleItem': {
      ensureTeacher(actorRole);

      if (
        room.phase !== 'last_crossing' ||
        !room.finaleCardIds.includes(action.roundCardId)
      ) {
        return state;
      }

      const targetCard = cards.find(
        (card) => card.id === action.roundCardId && card.usedInFinaleBy === null,
      );

      if (!targetCard) {
        return state;
      }

      const nextCards = cards.map((card) =>
        card.id === targetCard.id ? { ...card, usedInFinaleBy: action.usedBy } : card,
      );

      let scoreTeacher =
        room.scoreTeacher + (action.usedBy === 'teacher' ? SCORE_VALUES.finaleItem : 0);
      let scoreStudent =
        room.scoreStudent + (action.usedBy === 'student' ? SCORE_VALUES.finaleItem : 0);

      const newEvents: RoundEvent[] = [
        makeEvent(
          room,
          'finale-item',
          'finale_item',
          action.usedBy,
          SCORE_VALUES.finaleItem,
          targetCard.phrase,
        ),
      ];

      const finaleSet = new Set(room.finaleCardIds);
      const allUsed =
        room.finaleCardIds.length > 0 &&
        nextCards
          .filter((card) => finaleSet.has(card.id))
          .every((card) => card.usedInFinaleBy !== null);

      if (allUsed) {
        scoreTeacher += SCORE_VALUES.borderBreachedBonus;
        scoreStudent += SCORE_VALUES.borderBreachedBonus;
        newEvents.push(
          makeEvent(
            room,
            'border-breached',
            'border_breached',
            'both',
            SCORE_VALUES.borderBreachedBonus,
            'Border Breached',
          ),
        );
      }

      return commitState(
        state,
        {
          scoreTeacher,
          scoreStudent,
          events: [...room.events, ...newEvents],
        },
        nextCards,
        now,
      );
    }

    default:
      return assertNever(action);
  }
};
