import {
  createClient,
  REALTIME_SUBSCRIBE_STATES,
  type PostgrestError,
  type RealtimeChannel,
  type SupabaseClient,
} from '@supabase/supabase-js';

import { dealGameContent } from '@/content';
import { generateRoomCode, normalizeCode } from '@/domain/codes';
import { oppositeRole } from '@/domain/constants';
import { RoomError } from '@/domain/errors';
import type {
  AppErrorCode,
  EmbargoWord,
  InspectionState,
  PauseReason,
  Phase,
  PlayerPowers,
  Role,
  RoomAction,
  RoomState,
  RoundCard,
  RoundEvent,
  RoundNumber,
  SmokeBombState,
  TimerStatus,
} from '@/domain/types';

import type {
  RoomApi,
  RoomSnapshot,
  RoomSubscriptionHandlers,
  Unsubscribe,
} from '@/api/roomApi';

const MAX_CODE_RETRIES = 10;

interface RawRoomRow {
  code: string;
  rev: number;
  phase: Phase;
  round_number: RoundNumber;
  scene_ids: string[];
  finale_prompt_id: string;
  finale_card_ids: string[];
  creator_role: Role;
  joined_teacher: boolean;
  joined_student: boolean;
  ready_teacher: boolean;
  ready_student: boolean;
  timer_status: TimerStatus;
  ends_at: string | null;
  paused_remaining_ms: number | null;
  pause_reason: PauseReason | null;
  score_teacher: number;
  score_student: number;
  calls_left_teacher: number;
  calls_left_student: number;
  clean_getaways_used: number;
  embargo_words: EmbargoWord[];
  inspection: InspectionState | null;
  smoke_bomb: SmokeBombState | null;
  powers: {
    teacher: PlayerPowers;
    student: PlayerPowers;
  };
  events: RoundEvent[];
  expires_at: string;
}

interface RawRoundCardRow {
  id: string;
  room_code: string;
  round_number: RoundNumber;
  owner_role: Role;
  card_id: string;
  phrase: string;
  definition: string;
  example: string;
  marked_smuggled: boolean;
  seized: boolean;
  seized_by: Role | null;
  customs_stamped: boolean;
  wiretapped: boolean;
  revealed_at: string | null;
  used_in_finale_by: Role | null;
}

export interface RawRpcSnapshot {
  role: Role;
  room: RawRoomRow;
  cards: RawRoundCardRow[];
}

const KNOWN_ERROR_CODES: readonly AppErrorCode[] = [
  'NOT_FOUND',
  'ROOM_FULL',
  'EXPIRED',
  'UNAUTHORIZED',
  'INVALID_ACTION',
  'INSUFFICIENT_POINTS',
];

const assertNever = (value: never): never => {
  throw new RoomError('INVALID_ACTION', `Unhandled action: ${JSON.stringify(value)}`);
};

export const mapRawRoom = (raw: RawRoomRow): RoomState => ({
  code: raw.code,
  rev: raw.rev,
  phase: raw.phase,
  roundNumber: raw.round_number,
  sceneIds: raw.scene_ids ?? [],
  finalePromptId: raw.finale_prompt_id,
  finaleCardIds: raw.finale_card_ids ?? [],
  creatorRole: raw.creator_role,
  joinedTeacher: raw.joined_teacher,
  joinedStudent: raw.joined_student,
  readyTeacher: raw.ready_teacher,
  readyStudent: raw.ready_student,
  timerStatus: raw.timer_status,
  endsAt: raw.ends_at,
  pausedRemainingMs: raw.paused_remaining_ms,
  pauseReason: raw.pause_reason,
  scoreTeacher: raw.score_teacher,
  scoreStudent: raw.score_student,
  callsLeftTeacher: raw.calls_left_teacher,
  callsLeftStudent: raw.calls_left_student,
  cleanGetawaysUsed: raw.clean_getaways_used,
  embargoWords: raw.embargo_words ?? [],
  inspection: raw.inspection ?? null,
  smokeBomb: raw.smoke_bomb ?? null,
  powers: raw.powers,
  events: raw.events ?? [],
  expiresAt: raw.expires_at,
});

export const mapRawCard = (raw: RawRoundCardRow): RoundCard => ({
  id: raw.id,
  roomCode: raw.room_code,
  roundNumber: raw.round_number,
  ownerRole: raw.owner_role,
  cardId: raw.card_id,
  phrase: raw.phrase,
  definition: raw.definition,
  example: raw.example,
  markedSmuggled: raw.marked_smuggled,
  seized: raw.seized,
  seizedBy: raw.seized_by,
  customsStamped: raw.customs_stamped,
  wiretapped: raw.wiretapped,
  revealedAt: raw.revealed_at,
  usedInFinaleBy: raw.used_in_finale_by,
});

export const mapRpcSnapshot = (
  raw: RawRpcSnapshot,
): { snapshot: RoomSnapshot; role: Role } => ({
  role: raw.role,
  snapshot: {
    room: mapRawRoom(raw.room),
    cards: (raw.cards ?? []).map(mapRawCard),
  },
});

export const mapSupabaseError = (error: PostgrestError | Error | unknown): RoomError => {
  if (error instanceof RoomError) {
    return error;
  }

  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error);

  for (const code of KNOWN_ERROR_CODES) {
    if (message.includes(code)) {
      return new RoomError(code, message);
    }
  }

  if (
    error instanceof TypeError ||
    /failed to fetch|networkerror|load failed/i.test(message)
  ) {
    return new RoomError('NETWORK', message);
  }

  return new RoomError('UNKNOWN', message);
};

export interface SupabaseRoomApiOptions {
  url?: string;
  anonKey?: string;
  client?: SupabaseClient;
  random?: () => number;
}

export const createSupabaseRoomApi = (
  options: SupabaseRoomApiOptions = {},
): RoomApi => {
  const random = options.random ?? (() => Math.random());

  let client: SupabaseClient;
  if (options.client) {
    client = options.client;
  } else {
    const url = options.url ?? import.meta.env.VITE_SUPABASE_URL;
    const anonKey = options.anonKey ?? import.meta.env.VITE_SUPABASE_ANON_KEY;

    if (!url || !anonKey) {
      throw new Error(
        'Missing Supabase configuration. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local (or set VITE_ROOM_BACKEND=local).',
      );
    }

    client = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }

  let pendingAuth: Promise<void> | null = null;

  const ensureAnonSession = async (): Promise<void> => {
    const { data: sessionData, error: sessionError } =
      await client.auth.getSession();
    if (sessionError) {
      throw mapSupabaseError(sessionError);
    }
    if (sessionData.session) {
      return;
    }

    if (!pendingAuth) {
      pendingAuth = (async () => {
        const { error } = await client.auth.signInAnonymously();
        if (error) {
          throw new RoomError(
            'UNAUTHORIZED',
            `Anonymous sign-in failed. Enable Anonymous Sign-Ins in Supabase Authentication settings (${error.message}).`,
          );
        }
      })().finally(() => {
        pendingAuth = null;
      });
    }

    await pendingAuth;
  };

  const invokeRpc = async <T>(
    fn: string,
    args?: Record<string, unknown>,
  ): Promise<T> => {
    await ensureAnonSession();
    const { data, error } = await client.rpc(fn, args);
    if (error) {
      throw mapSupabaseError(error);
    }
    return data as T;
  };

  return {
    async createRoom(creatorRole: Role) {
      await ensureAnonSession();

      for (let attempt = 0; attempt < MAX_CODE_RETRIES; attempt += 1) {
        const code = generateRoomCode(random);
        const dealt = dealGameContent(code, random);

        const cardsPayload = dealt.dealtCards.map((card) => ({
          roundNumber: card.roundNumber,
          ownerRole: card.ownerRole,
          cardId: card.cardId,
          phrase: card.phrase,
          definition: card.definition,
          example: card.example,
        }));

        const { data, error } = await client.rpc('cb_create_room', {
          p_code: code,
          p_creator_role: creatorRole,
          p_scene_ids: dealt.sceneIds,
          p_embargo_sets: dealt.embargoSets,
          p_finale_prompt_id: dealt.finalePromptId,
          p_cards: cardsPayload,
        });

        if (error) {
          if (error.code === '23505') {
            continue;
          }
          throw mapSupabaseError(error);
        }

        return mapRpcSnapshot(data as RawRpcSnapshot);
      }

      throw new RoomError('UNKNOWN', 'Could not allocate a unique room code.');
    },

    async joinRoom(rawCode: string) {
      const code = normalizeCode(rawCode);
      const data = await invokeRpc<RawRpcSnapshot>('cb_join_room', {
        p_code: code,
      });
      return mapRpcSnapshot(data);
    },

    async getRoom(rawCode: string) {
      const code = normalizeCode(rawCode);
      const data = await invokeRpc<RawRpcSnapshot | null>('cb_get_room', {
        p_code: code,
      });
      if (!data) {
        return null;
      }
      return mapRpcSnapshot(data).snapshot;
    },

    async dispatch(rawCode: string, _role: Role, action: RoomAction) {
      const code = normalizeCode(rawCode);
      let data: RawRpcSnapshot;

      switch (action.type) {
        case 'ready':
          data = await invokeRpc<RawRpcSnapshot>('cb_set_ready', {
            p_code: code,
          });
          break;
        case 'toggleSmuggled':
          data = await invokeRpc<RawRpcSnapshot>('cb_toggle_smuggled', {
            p_code: code,
            p_round_card_id: action.roundCardId,
          });
          break;
        case 'callInspection':
          data = await invokeRpc<RawRpcSnapshot>('cb_call_inspection', {
            p_code: code,
          });
          break;
        case 'resolveInspection':
          data = await invokeRpc<RawRpcSnapshot>('cb_resolve_inspection', {
            p_code: code,
            p_verdict: action.verdict,
            p_seized_card_id: action.seizedCardId ?? null,
          });
          break;
        case 'resolveCustomsStamp':
          data = await invokeRpc<RawRpcSnapshot>('cb_resolve_customs_stamp', {
            p_code: code,
            p_approved: action.approved,
          });
          break;
        case 'catchEmbargo':
          data = await invokeRpc<RawRpcSnapshot>('cb_catch_embargo', {
            p_code: code,
            p_word: action.word,
          });
          break;
        case 'awardCleanGetaway':
          data = await invokeRpc<RawRpcSnapshot>('cb_award_clean_getaway', {
            p_code: code,
          });
          break;
        case 'buyPower':
          data = await invokeRpc<RawRpcSnapshot>('cb_buy_power', {
            p_code: code,
            p_power: action.power,
          });
          break;
        case 'useSmokeBomb':
          data = await invokeRpc<RawRpcSnapshot>('cb_use_smoke_bomb', {
            p_code: code,
          });
          break;
        case 'pause':
          data = await invokeRpc<RawRpcSnapshot>('cb_pause_room', {
            p_code: code,
            p_reason: action.reason,
          });
          break;
        case 'resume':
          data = await invokeRpc<RawRpcSnapshot>('cb_resume_room', {
            p_code: code,
          });
          break;
        case 'addTime':
          data = await invokeRpc<RawRpcSnapshot>('cb_add_time', {
            p_code: code,
            p_seconds: action.seconds,
          });
          break;
        case 'endRound':
          data = await invokeRpc<RawRpcSnapshot>('cb_end_round', {
            p_code: code,
          });
          break;
        case 'revealDisputedCard':
          data = await invokeRpc<RawRpcSnapshot>('cb_reveal_disputed_card', {
            p_code: code,
            p_round_card_id: action.roundCardId,
          });
          break;
        case 'advancePhase':
          data = await invokeRpc<RawRpcSnapshot>('cb_advance_phase', {
            p_code: code,
          });
          break;
        case 'markFinaleItem':
          data = await invokeRpc<RawRpcSnapshot>('cb_mark_finale_item', {
            p_code: code,
            p_round_card_id: action.roundCardId,
            p_used_by: action.usedBy,
          });
          break;
        default:
          return assertNever(action);
      }

      return mapRpcSnapshot(data).snapshot;
    },

    subscribe(
      rawCode: string,
      role: Role,
      handlers: RoomSubscriptionHandlers,
    ): Unsubscribe {
      const code = normalizeCode(rawCode);
      const partnerRole = oppositeRole(role);

      let closed = false;
      let channel: RealtimeChannel | null = null;
      let lastPartnerOnline: boolean | null = null;
      let refetchInFlight = false;
      let refetchQueued = false;

      const emitPresence = (activeChannel: RealtimeChannel): void => {
        if (closed) {
          return;
        }
        const presence = activeChannel.presenceState();
        const partnerEntries = presence[partnerRole];
        const online = Array.isArray(partnerEntries) && partnerEntries.length > 0;
        if (online !== lastPartnerOnline) {
          lastPartnerOnline = online;
          handlers.onPartnerPresence(online);
        }
      };

      const refetchSnapshot = async (): Promise<void> => {
        if (closed) {
          return;
        }
        if (refetchInFlight) {
          refetchQueued = true;
          return;
        }
        refetchInFlight = true;
        try {
          do {
            refetchQueued = false;
            const data = await invokeRpc<RawRpcSnapshot | null>('cb_get_room', {
              p_code: code,
            });
            if (!closed && data) {
              handlers.onSnapshot(mapRpcSnapshot(data).snapshot);
            }
          } while (!closed && refetchQueued);
        } catch {
          // Transient fetch failures recover on the next event or reconnect.
        } finally {
          refetchInFlight = false;
        }
      };

      handlers.onStatus('connecting');

      void ensureAnonSession()
        .then(() => {
          if (closed) {
            return;
          }

          const activeChannel = client.channel(`cb_room:${code}`, {
            config: {
              presence: {
                key: role,
                enabled: true,
              },
            },
          });
          channel = activeChannel;

          activeChannel
            .on(
              'postgres_changes',
              {
                event: '*',
                schema: 'public',
                table: 'cb_rooms',
                filter: `code=eq.${code}`,
              },
              () => {
                void refetchSnapshot();
              },
            )
            .on(
              'postgres_changes',
              {
                event: '*',
                schema: 'public',
                table: 'cb_round_cards',
                filter: `room_code=eq.${code}`,
              },
              () => {
                void refetchSnapshot();
              },
            )
            .on('presence', { event: 'sync' }, () => emitPresence(activeChannel))
            .on('presence', { event: 'join' }, () => emitPresence(activeChannel))
            .on('presence', { event: 'leave' }, () => emitPresence(activeChannel))
            .subscribe((status) => {
              if (closed) {
                return;
              }
              if (status === REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) {
                handlers.onStatus('connected');
                void activeChannel.track({
                  role,
                  onlineAt: new Date().toISOString(),
                });
                void refetchSnapshot();
                return;
              }
              if (
                status === REALTIME_SUBSCRIBE_STATES.TIMED_OUT ||
                status === REALTIME_SUBSCRIBE_STATES.CLOSED
              ) {
                handlers.onStatus('reconnecting');
                return;
              }
              if (status === REALTIME_SUBSCRIBE_STATES.CHANNEL_ERROR) {
                handlers.onStatus('error');
              }
            });
        })
        .catch(() => {
          if (!closed) {
            handlers.onStatus('error');
          }
        });

      return () => {
        if (closed) {
          return;
        }
        closed = true;
        if (channel) {
          const toRemove = channel;
          channel = null;
          void toRemove.untrack().catch(() => {});
          void client.removeChannel(toRemove);
        }
      };
    },

    async serverNow() {
      const iso = await invokeRpc<string>('cb_server_now');
      const parsed = Date.parse(iso);
      if (Number.isNaN(parsed)) {
        throw new RoomError('UNKNOWN', 'Invalid server timestamp.');
      }
      return parsed;
    },
  };
};
