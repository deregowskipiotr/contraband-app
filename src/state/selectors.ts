import { getFinalePrompt, getScene } from '@/content';
import { scoreMultiplierForRound } from '@/domain/constants';
import type {
  FinalePromptDef,
  PlayerPowers,
  Role,
  RoomState,
  RoundCard,
  RoundEvent,
  SceneDef,
} from '@/domain/types';

export interface SelectorInput {
  room: RoomState | null;
  cards: readonly RoundCard[];
  role: Role | null;
}

const EMPTY_POWERS: PlayerPowers = {
  wiretap: 'none',
  smoke_bomb: 'none',
  decoy: 'none',
};

export const selectIsTeacher = ({ role }: Pick<SelectorInput, 'role'>): boolean =>
  role === 'teacher';

export const selectCurrentScene = ({
  room,
}: Pick<SelectorInput, 'room'>): SceneDef | null => {
  if (!room) {
    return null;
  }
  const sceneId = room.sceneIds[room.roundNumber - 1];
  if (!sceneId) {
    return null;
  }
  try {
    return getScene(sceneId);
  } catch {
    return null;
  }
};

export const selectFinalePrompt = ({
  room,
}: Pick<SelectorInput, 'room'>): FinalePromptDef | null => {
  if (!room) {
    return null;
  }
  try {
    return getFinalePrompt(room.finalePromptId);
  } catch {
    return null;
  }
};

export const selectMyCardsForRound = ({
  room,
  cards,
  role,
}: SelectorInput): RoundCard[] => {
  if (!room || !role) {
    return [];
  }
  return cards.filter(
    (card) => card.roundNumber === room.roundNumber && card.ownerRole === role,
  );
};

export const selectWiretappedCardsForRound = ({
  room,
  cards,
  role,
}: SelectorInput): RoundCard[] => {
  if (!room || !role) {
    return [];
  }
  return cards.filter(
    (card) =>
      card.roundNumber === room.roundNumber &&
      card.ownerRole !== role &&
      card.wiretapped &&
      !card.seized,
  );
};

export const selectSeizedGoods = ({
  cards,
}: Pick<SelectorInput, 'cards'>): RoundCard[] =>
  cards.filter((card) => card.seized);

export const selectFinaleItems = ({
  room,
  cards,
}: Pick<SelectorInput, 'room' | 'cards'>): RoundCard[] => {
  if (!room || room.finaleCardIds.length === 0) {
    return [];
  }
  const byId = new Map(cards.map((card) => [card.id, card]));
  return room.finaleCardIds
    .map((id) => byId.get(id))
    .filter((card): card is RoundCard => card !== undefined);
};

export const selectRoundEvents = ({
  room,
}: Pick<SelectorInput, 'room'>): RoundEvent[] => {
  if (!room) {
    return [];
  }
  return room.events.filter((event) => event.roundNumber === room.roundNumber);
};

export const selectIsReading = ({ room }: Pick<SelectorInput, 'room'>): boolean =>
  Boolean(room && room.phase === 'round' && room.timerStatus === 'idle');

export const selectIAmReady = ({
  room,
  role,
}: Pick<SelectorInput, 'room' | 'role'>): boolean => {
  if (!room || !role) {
    return false;
  }
  return role === 'teacher' ? room.readyTeacher : room.readyStudent;
};

export const selectPartnerReady = ({
  room,
  role,
}: Pick<SelectorInput, 'room' | 'role'>): boolean => {
  if (!room || !role) {
    return false;
  }
  return role === 'teacher' ? room.readyStudent : room.readyTeacher;
};

export const selectMyScore = ({
  room,
  role,
}: Pick<SelectorInput, 'room' | 'role'>): number => {
  if (!room || !role) {
    return 0;
  }
  return role === 'teacher' ? room.scoreTeacher : room.scoreStudent;
};

export const selectPartnerScore = ({
  room,
  role,
}: Pick<SelectorInput, 'room' | 'role'>): number => {
  if (!room || !role) {
    return 0;
  }
  return role === 'teacher' ? room.scoreStudent : room.scoreTeacher;
};

export const selectMyCallsLeft = ({
  room,
  role,
}: Pick<SelectorInput, 'room' | 'role'>): number => {
  if (!room || !role) {
    return 0;
  }
  return role === 'teacher' ? room.callsLeftTeacher : room.callsLeftStudent;
};

export const selectScoreMultiplier = ({
  room,
}: Pick<SelectorInput, 'room'>): number => {
  if (!room) {
    return 1;
  }
  return scoreMultiplierForRound(room.roundNumber);
};

export const selectMyPowers = ({
  room,
  role,
}: Pick<SelectorInput, 'room' | 'role'>): PlayerPowers => {
  if (!room || !role) {
    return EMPTY_POWERS;
  }
  return room.powers[role];
};

export const selectCanCallInspection = ({
  room,
  role,
}: Pick<SelectorInput, 'room' | 'role'>): boolean => {
  if (!room || !role) {
    return false;
  }
  if (room.phase !== 'round' || room.timerStatus !== 'running' || room.inspection !== null) {
    return false;
  }
  return selectMyCallsLeft({ room, role }) > 0;
};

export const selectActiveInspectionCard = ({
  room,
  cards,
}: Pick<SelectorInput, 'room' | 'cards'>): RoundCard | null => {
  const cardId = room?.inspection?.seizedCardId;
  if (!cardId) {
    return null;
  }
  return cards.find((card) => card.id === cardId) ?? null;
};
