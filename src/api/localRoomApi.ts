import { dealGameContent } from '@/content';
import { generateRoomCode, normalizeCode } from '@/domain/codes';
import { oppositeRole } from '@/domain/constants';
import { RoomError } from '@/domain/errors';
import {
  applyRoomAction,
  createRoomState,
  filterVisibleCards,
  joinRoomState,
} from '@/domain/roomMachine';
import type { GameState, Role, RoomAction } from '@/domain/types';

import type {
  RoomApi,
  RoomSnapshot,
  RoomSubscriptionHandlers,
  Unsubscribe,
} from '@/api/roomApi';

const ROOM_STORAGE_PREFIX = 'contraband:room:';
const CHANNEL_PREFIX = 'contraband:room:';
const HEARTBEAT_INTERVAL_MS = 2_000;
const PRESENCE_TIMEOUT_MS = 6_000;
const PRESENCE_CHECK_INTERVAL_MS = 1_000;
const MAX_CODE_RETRIES = 10;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type LocalChannelMessage =
  | { type: 'room_updated'; rev: number }
  | { type: 'presence'; role: Role; kind: 'hello' | 'heartbeat' | 'leave' };

export interface ChannelLike {
  postMessage(message: LocalChannelMessage): void;
  addEventListener(
    type: 'message',
    listener: (event: { data: LocalChannelMessage }) => void,
  ): void;
  removeEventListener(
    type: 'message',
    listener: (event: { data: LocalChannelMessage }) => void,
  ): void;
  close(): void;
}

export interface LocalRoomApiOptions {
  storage?: StorageLike;
  createChannel?: (name: string) => ChannelLike | null;
  now?: () => number;
  random?: () => number;
}

const createMemoryStorage = (): StorageLike => {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
};

const defaultStorage = (): StorageLike => {
  if (typeof globalThis.localStorage !== 'undefined') {
    return globalThis.localStorage;
  }
  return createMemoryStorage();
};

const defaultCreateChannel = (name: string): ChannelLike | null => {
  if (typeof globalThis.BroadcastChannel === 'undefined') {
    return null;
  }
  return new globalThis.BroadcastChannel(name) as unknown as ChannelLike;
};

const roomKey = (code: string): string => `${ROOM_STORAGE_PREFIX}${normalizeCode(code)}`;

const toSnapshot = (state: GameState, viewerRole: Role): RoomSnapshot => ({
  room: state.room,
  cards: filterVisibleCards(state.room, state.cards, viewerRole),
});

export const createLocalRoomApi = (options: LocalRoomApiOptions = {}): RoomApi => {
  const storage = options.storage ?? defaultStorage();
  const createChannel = options.createChannel ?? defaultCreateChannel;
  const now = options.now ?? (() => Date.now());
  const random = options.random ?? (() => Math.random());

  const readState = (code: string): GameState | null => {
    const raw = storage.getItem(roomKey(code));
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as GameState;
    } catch {
      return null;
    }
  };

  const writeState = (state: GameState): void => {
    storage.setItem(roomKey(state.room.code), JSON.stringify(state));
  };

  const broadcastRoomUpdate = (code: string, rev: number): void => {
    const channel = createChannel(`${CHANNEL_PREFIX}${normalizeCode(code)}`);
    if (!channel) {
      return;
    }
    try {
      channel.postMessage({ type: 'room_updated', rev });
    } finally {
      channel.close();
    }
  };

  const assertNotExpired = (state: GameState): void => {
    if (now() >= Date.parse(state.room.expiresAt)) {
      storage.removeItem(roomKey(state.room.code));
      throw new RoomError('EXPIRED', 'This room has expired.');
    }
  };

  return {
    async createRoom(creatorRole: Role) {
      let code = '';
      for (let attempt = 0; attempt < MAX_CODE_RETRIES; attempt += 1) {
        const candidate = generateRoomCode(random);
        const existing = readState(candidate);
        if (!existing || now() >= Date.parse(existing.room.expiresAt)) {
          code = candidate;
          break;
        }
      }

      if (!code) {
        throw new RoomError('UNKNOWN', 'Could not allocate a unique room code.');
      }

      const dealt = dealGameContent(code, random);
      const state = createRoomState({
        code,
        creatorRole,
        dealtCards: dealt.dealtCards,
        sceneIds: dealt.sceneIds,
        embargoSets: dealt.embargoSets,
        finalePromptId: dealt.finalePromptId,
        now: now(),
      });

      writeState(state);
      broadcastRoomUpdate(code, state.room.rev);

      return {
        snapshot: toSnapshot(state, creatorRole),
        role: creatorRole,
      };
    },

    async joinRoom(rawCode: string) {
      const code = normalizeCode(rawCode);
      const current = readState(code);
      if (!current) {
        throw new RoomError('NOT_FOUND', 'Room not found.');
      }
      assertNotExpired(current);

      const joinedRole = oppositeRole(current.room.creatorRole);
      const next = joinRoomState(current, now());
      writeState(next);
      broadcastRoomUpdate(code, next.room.rev);

      return {
        snapshot: toSnapshot(next, joinedRole),
        role: joinedRole,
      };
    },

    async getRoom(rawCode: string, role: Role) {
      const code = normalizeCode(rawCode);
      const current = readState(code);
      if (!current) {
        return null;
      }
      assertNotExpired(current);
      return toSnapshot(current, role);
    },

    async dispatch(rawCode: string, role: Role, action: RoomAction) {
      const code = normalizeCode(rawCode);
      const current = readState(code);
      if (!current) {
        throw new RoomError('NOT_FOUND', 'Room not found.');
      }
      assertNotExpired(current);

      const next = applyRoomAction(current, action, role, now(), random);
      if (next !== current) {
        writeState(next);
        broadcastRoomUpdate(code, next.room.rev);
      }

      return toSnapshot(next, role);
    },

    subscribe(
      rawCode: string,
      role: Role,
      handlers: RoomSubscriptionHandlers,
    ): Unsubscribe {
      const code = normalizeCode(rawCode);
      const channel = createChannel(`${CHANNEL_PREFIX}${code}`);

      let closed = false;
      let partnerOnline = false;
      let lastPartnerSeenAt = 0;

      const setPartnerOnline = (online: boolean): void => {
        if (closed || partnerOnline === online) {
          return;
        }
        partnerOnline = online;
        handlers.onPartnerPresence(online);
      };

      const emitLatestRoom = (): void => {
        if (closed) {
          return;
        }
        const current = readState(code);
        if (!current) {
          return;
        }
        if (now() >= Date.parse(current.room.expiresAt)) {
          return;
        }
        handlers.onSnapshot(toSnapshot(current, role));
      };

      const onMessage = (event: { data: LocalChannelMessage }): void => {
        if (closed) {
          return;
        }
        const message = event.data;
        if (!message) {
          return;
        }

        if (message.type === 'room_updated') {
          emitLatestRoom();
          return;
        }

        if (message.type === 'presence' && message.role !== role) {
          if (message.kind === 'leave') {
            setPartnerOnline(false);
            return;
          }

          lastPartnerSeenAt = now();
          setPartnerOnline(true);

          if (message.kind === 'hello' && channel) {
            channel.postMessage({ type: 'presence', role, kind: 'heartbeat' });
          }
        }
      };

      handlers.onStatus('connected');

      if (channel) {
        channel.addEventListener('message', onMessage);
        channel.postMessage({ type: 'presence', role, kind: 'hello' });
      }

      const heartbeatTimer = globalThis.setInterval(() => {
        if (closed || !channel) {
          return;
        }
        channel.postMessage({ type: 'presence', role, kind: 'heartbeat' });
      }, HEARTBEAT_INTERVAL_MS);

      const watchdogTimer = globalThis.setInterval(() => {
        if (closed) {
          return;
        }
        if (partnerOnline && now() - lastPartnerSeenAt >= PRESENCE_TIMEOUT_MS) {
          setPartnerOnline(false);
        }
      }, PRESENCE_CHECK_INTERVAL_MS);

      return () => {
        if (closed) {
          return;
        }
        closed = true;
        globalThis.clearInterval(heartbeatTimer);
        globalThis.clearInterval(watchdogTimer);
        if (channel) {
          try {
            channel.postMessage({ type: 'presence', role, kind: 'leave' });
          } catch {
            // Channel may already be closed during tab unload.
          }
          channel.removeEventListener('message', onMessage);
          channel.close();
        }
      };
    },

    async serverNow() {
      return now();
    },
  };
};
