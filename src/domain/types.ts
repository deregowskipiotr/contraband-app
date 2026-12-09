export type Role = 'teacher' | 'student';

export type Phase =
  | 'lobby'
  | 'passport'
  | 'round'
  | 'round_summary'
  | 'black_market'
  | 'last_crossing'
  | 'debrief';

export type RoundNumber = 1 | 2 | 3 | 4 | 5;
export type TimerStatus = 'idle' | 'running' | 'paused';
export type PauseReason = 'manual' | 'disconnect' | 'inspection';
export type PowerType = 'wiretap' | 'smoke_bomb' | 'decoy';
export type PowerStatus = 'none' | 'owned' | 'used';

export interface ContrabandCardDef {
  id: string;
  role: Role;
  phrase: string;
  definition: string;
  example: string;
}

export interface SceneDef {
  id: string;
  title: string;
  setting: string;
  roles: {
    teacher: string;
    student: string;
  };
  openingLine: string;
  grammarFocus: string;
}

export interface FinalePromptDef {
  id: string;
  openingLine: string;
}

export interface RoundCard {
  id: string;
  roomCode: string;
  roundNumber: RoundNumber;
  ownerRole: Role;
  cardId: string;
  phrase: string;
  definition: string;
  example: string;
  markedSmuggled: boolean;
  seized: boolean;
  seizedBy: Role | null;
  customsStamped: boolean;
  wiretapped: boolean;
  revealedAt: string | null;
  usedInFinaleBy: Role | null;
}

export interface EmbargoWord {
  word: string;
  caughtBy: Role | null;
}

export interface InspectionState {
  caller: Role;
  target: Role;
  stage: 'awaiting_verdict' | 'customs_stamp';
  seizedCardId: string | null;
  stampEndsAt: string | null;
}

export interface SmokeBombState {
  activatedBy: Role;
  endsAt: string;
}

export interface PlayerPowers {
  wiretap: PowerStatus;
  smoke_bomb: PowerStatus;
  decoy: PowerStatus;
}

export type RoundEventKind =
  | 'smuggled'
  | 'seized'
  | 'customs_stamp'
  | 'false_alarm'
  | 'decoy_saved'
  | 'embargo'
  | 'clean_getaway'
  | 'power_bought'
  | 'smoke_bomb'
  | 'finale_item'
  | 'border_breached';

export interface RoundEvent {
  id: string;
  roundNumber: RoundNumber;
  kind: RoundEventKind;
  actor: Role | 'both';
  pointsDelta: number;
  label: string;
}

export interface RoomState {
  code: string;
  rev: number;
  phase: Phase;
  roundNumber: RoundNumber;
  sceneIds: string[];
  finalePromptId: string;
  finaleCardIds: string[];
  creatorRole: Role;
  joinedTeacher: boolean;
  joinedStudent: boolean;
  readyTeacher: boolean;
  readyStudent: boolean;
  timerStatus: TimerStatus;
  endsAt: string | null;
  pausedRemainingMs: number | null;
  pauseReason: PauseReason | null;
  scoreTeacher: number;
  scoreStudent: number;
  callsLeftTeacher: number;
  callsLeftStudent: number;
  cleanGetawaysUsed: number;
  embargoWords: EmbargoWord[];
  inspection: InspectionState | null;
  smokeBomb: SmokeBombState | null;
  powers: {
    teacher: PlayerPowers;
    student: PlayerPowers;
  };
  events: RoundEvent[];
  expiresAt: string;
}

export type EmbargoSets = readonly [
  readonly [string, string, string],
  readonly [string, string, string],
  readonly [string, string, string],
];

export interface GameState {
  room: RoomState;
  cards: RoundCard[];
  embargoSets: EmbargoSets;
}

export type RoomAction =
  | { type: 'ready'; role: Role }
  | { type: 'toggleSmuggled'; role: Role; roundCardId: string }
  | { type: 'callInspection'; caller: Role }
  | {
      type: 'resolveInspection';
      target: Role;
      verdict: 'seized' | 'clear';
      seizedCardId?: string;
    }
  | { type: 'resolveCustomsStamp'; approved: boolean }
  | { type: 'catchEmbargo'; catcher: Role; word: string }
  | { type: 'awardCleanGetaway' }
  | { type: 'buyPower'; role: Role; power: PowerType }
  | { type: 'useSmokeBomb'; role: Role }
  | { type: 'pause'; reason: 'manual' | 'disconnect' }
  | { type: 'resume' }
  | { type: 'addTime'; seconds: number }
  | { type: 'endRound' }
  | { type: 'revealDisputedCard'; roundCardId: string }
  | { type: 'advancePhase' }
  | { type: 'markFinaleItem'; roundCardId: string; usedBy: Role };

export type AppErrorCode =
  | 'NOT_FOUND'
  | 'ROOM_FULL'
  | 'EXPIRED'
  | 'UNAUTHORIZED'
  | 'INVALID_ACTION'
  | 'INSUFFICIENT_POINTS'
  | 'NETWORK'
  | 'UNKNOWN';
