import { CARDS_PER_ROUND } from '@/domain/constants';
import { RoomError } from '@/domain/errors';
import type {
  ContrabandCardDef,
  EmbargoSets,
  FinalePromptDef,
  RoundCard,
  RoundNumber,
  SceneDef,
} from '@/domain/types';

import { STUDENT_CONTRABAND, TEACHER_CONTRABAND } from '@/content/contraband';
import { EMBARGO_SETS } from '@/content/embargo';
import { FINALE_PROMPTS } from '@/content/finalePrompts';
import { SCENES } from '@/content/scenes';

export { EMBARGO_SETS, FINALE_PROMPTS, SCENES, STUDENT_CONTRABAND, TEACHER_CONTRABAND };

const shuffle = <T>(items: readonly T[], random: () => number): T[] => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
    const temp = copy[i];
    copy[i] = copy[j];
    copy[j] = temp;
  }
  return copy;
};

export const getScene = (id: string): SceneDef => {
  const scene = SCENES.find((entry) => entry.id === id);
  if (!scene) {
    throw new RoomError('NOT_FOUND', `Unknown scene id: ${id}`);
  }
  return scene;
};

export const getFinalePrompt = (id: string): FinalePromptDef => {
  const prompt = FINALE_PROMPTS.find((entry) => entry.id === id);
  if (!prompt) {
    throw new RoomError('NOT_FOUND', `Unknown finale prompt id: ${id}`);
  }
  return prompt;
};

export interface DealtGameContent {
  sceneIds: string[];
  dealtCards: RoundCard[];
  embargoSets: EmbargoSets;
  finalePromptId: string;
}

const buildRoundCardsForDeck = (
  roomCode: string,
  deck: readonly ContrabandCardDef[],
): RoundCard[] => {
  const rounds: RoundNumber[] = [1, 2, 3, 4, 5];
  const result: RoundCard[] = [];
  let cursor = 0;

  for (const roundNumber of rounds) {
    const count = CARDS_PER_ROUND[roundNumber];
    for (let slot = 0; slot < count; slot += 1) {
      const def = deck[cursor];
      cursor += 1;
      result.push({
        id: `${roomCode}-r${roundNumber}-${def.role}-${slot + 1}`,
        roomCode,
        roundNumber,
        ownerRole: def.role,
        cardId: def.id,
        phrase: def.phrase,
        definition: def.definition,
        example: def.example,
        markedSmuggled: false,
        seized: false,
        seizedBy: null,
        customsStamped: false,
        wiretapped: false,
        revealedAt: null,
        usedInFinaleBy: null,
      });
    }
  }

  return result;
};

export const dealGameContent = (
  roomCode: string,
  random: () => number = Math.random,
): DealtGameContent => {
  const totalPerRole = Object.values(CARDS_PER_ROUND).reduce(
    (sum, count) => sum + count,
    0,
  );
  const pickedScenes = shuffle(SCENES, random).slice(0, 5);
  const pickedStudent = shuffle(STUDENT_CONTRABAND, random).slice(0, totalPerRole);
  const pickedTeacher = shuffle(TEACHER_CONTRABAND, random).slice(0, totalPerRole);
  const pickedEmbargo = shuffle(EMBARGO_SETS, random).slice(0, 3);
  const pickedFinale = shuffle(FINALE_PROMPTS, random)[0];

  return {
    sceneIds: pickedScenes.map((scene) => scene.id),
    dealtCards: [
      ...buildRoundCardsForDeck(roomCode, pickedStudent),
      ...buildRoundCardsForDeck(roomCode, pickedTeacher),
    ],
    embargoSets: [pickedEmbargo[0], pickedEmbargo[1], pickedEmbargo[2]],
    finalePromptId: pickedFinale.id,
  };
};
