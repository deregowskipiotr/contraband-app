import { create } from 'zustand';

import { roomApi as defaultRoomApi } from '@/api';
import type { StorageLike } from '@/api/localRoomApi';
import type {
  ConnectionStatus,
  RoomApi,
  RoomSnapshot,
  Unsubscribe,
} from '@/api/roomApi';
import { normalizeCode } from '@/domain/codes';
import { isRoomError } from '@/domain/errors';
import type {
  AppErrorCode,
  PowerType,
  Role,
  RoomAction,
  RoomState,
  RoundCard,
} from '@/domain/types';

const ROLE_STORAGE_PREFIX = 'contraband:role:';

const createFallbackStorage = (): StorageLike => {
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

const resolveStorage = (provided?: StorageLike): StorageLike => {
  if (provided) {
    return provided;
  }
  if (typeof globalThis.localStorage !== 'undefined') {
    return globalThis.localStorage;
  }
  return createFallbackStorage();
};

const roleKey = (code: string): string => `${ROLE_STORAGE_PREFIX}${normalizeCode(code)}`;

const readStoredRole = (storage: StorageLike, code: string): Role | null => {
  const value = storage.getItem(roleKey(code));
  if (value === 'teacher' || value === 'student') {
    return value;
  }
  return null;
};

const writeStoredRole = (storage: StorageLike, code: string, role: Role): void => {
  storage.setItem(roleKey(code), role);
};

const clearStoredRole = (storage: StorageLike, code: string): void => {
  storage.removeItem(roleKey(code));
};

const mapErrorCode = (error: unknown): AppErrorCode => {
  if (isRoomError(error)) {
    return error.code;
  }
  if (error instanceof TypeError) {
    return 'NETWORK';
  }
  return 'UNKNOWN';
};

export interface RoomStoreData {
  connection: ConnectionStatus | 'idle';
  error: AppErrorCode | null;
  role: Role | null;
  room: RoomState | null;
  cards: RoundCard[];
  partnerOnline: boolean;
  clockOffsetMs: number;
}

export interface RoomStoreActions {
  clearError: () => void;
  createRoom: (creatorRole: Role) => Promise<RoomState | null>;
  joinRoom: (code: string) => Promise<RoomState | null>;
  rejoin: (code: string) => Promise<boolean>;
  leave: () => void;
  dispatchAction: (action: RoomAction) => Promise<void>;
  ready: () => Promise<void>;
  toggleSmuggled: (roundCardId: string) => Promise<void>;
  callInspection: () => Promise<void>;
  resolveInspection: (
    verdict: 'seized' | 'clear',
    seizedCardId?: string,
  ) => Promise<void>;
  resolveCustomsStamp: (approved: boolean) => Promise<void>;
  catchEmbargo: (word: string) => Promise<void>;
  awardCleanGetaway: () => Promise<void>;
  buyPower: (power: PowerType) => Promise<void>;
  useSmokeBomb: () => Promise<void>;
  pause: (reason: 'manual' | 'disconnect') => Promise<void>;
  resume: () => Promise<void>;
  addTime: (seconds: number) => Promise<void>;
  endRound: () => Promise<void>;
  revealDisputedCard: (roundCardId: string) => Promise<void>;
  advancePhase: () => Promise<void>;
  markFinaleItem: (roundCardId: string, usedBy: Role) => Promise<void>;
}

export type RoomStore = RoomStoreData & RoomStoreActions;

export interface CreateRoomStoreOptions {
  api?: RoomApi;
  storage?: StorageLike;
  now?: () => number;
}

const initialData: RoomStoreData = {
  connection: 'idle',
  error: null,
  role: null,
  room: null,
  cards: [],
  partnerOnline: false,
  clockOffsetMs: 0,
};

export const createRoomStore = (options: CreateRoomStoreOptions = {}) => {
  const api = options.api ?? defaultRoomApi;
  const storage = resolveStorage(options.storage);
  const now = options.now ?? (() => Date.now());

  let activeUnsubscribe: Unsubscribe | null = null;
  let sessionToken = 0;

  const detachSubscription = (): void => {
    if (activeUnsubscribe) {
      activeUnsubscribe();
      activeUnsubscribe = null;
    }
  };

  return create<RoomStore>()((set, get) => {
    const applySnapshot = (snapshot: RoomSnapshot, token: number): void => {
      if (token !== sessionToken) {
        return;
      }
      set((state) => {
        if (
          state.room &&
          state.room.code === snapshot.room.code &&
          snapshot.room.rev < state.room.rev
        ) {
          return state;
        }
        return {
          room: snapshot.room,
          cards: snapshot.cards,
          error: null,
        };
      });
    };

    const syncClock = async (token: number): Promise<void> => {
      try {
        const t0 = now();
        const serverNowMs = await api.serverNow();
        const t1 = now();
        if (token !== sessionToken) {
          return;
        }
        const midpoint = (t0 + t1) / 2;
        set({ clockOffsetMs: Math.round(serverNowMs - midpoint) });
      } catch {
        // Keep existing offset if serverNow fails temporarily.
      }
    };

    const attachSession = (snapshot: RoomSnapshot, role: Role): number => {
      detachSubscription();
      sessionToken += 1;
      const token = sessionToken;

      writeStoredRole(storage, snapshot.room.code, role);
      set({
        connection: 'connecting',
        error: null,
        role,
        room: snapshot.room,
        cards: snapshot.cards,
        partnerOnline: false,
      });

      activeUnsubscribe = api.subscribe(snapshot.room.code, role, {
        onSnapshot: (incoming) => applySnapshot(incoming, token),
        onPartnerPresence: (online) => {
          if (token !== sessionToken) {
            return;
          }
          set({ partnerOnline: online });
        },
        onStatus: (status) => {
          if (token !== sessionToken) {
            return;
          }
          set({ connection: status });
        },
      });

      void syncClock(token);
      return token;
    };

    const dispatchAction = async (action: RoomAction): Promise<void> => {
      const { room, role } = get();
      if (!room || !role) {
        return;
      }
      const token = sessionToken;
      try {
        const snapshot = await api.dispatch(room.code, role, action);
        applySnapshot(snapshot, token);
      } catch (error) {
        if (token !== sessionToken) {
          return;
        }
        set({ error: mapErrorCode(error) });
      }
    };

    return {
      ...initialData,

      clearError: () => set({ error: null }),

      createRoom: async (creatorRole) => {
        detachSubscription();
        sessionToken += 1;
        const token = sessionToken;
        set({ connection: 'connecting', error: null });

        try {
          const { snapshot, role } = await api.createRoom(creatorRole);
          if (token !== sessionToken) {
            return null;
          }
          attachSession(snapshot, role);
          return snapshot.room;
        } catch (error) {
          if (token === sessionToken) {
            set({ connection: 'idle', error: mapErrorCode(error) });
          }
          return null;
        }
      },

      joinRoom: async (rawCode) => {
        const code = normalizeCode(rawCode);
        detachSubscription();
        sessionToken += 1;
        const token = sessionToken;
        set({ connection: 'connecting', error: null });

        try {
          const { snapshot, role } = await api.joinRoom(code);
          if (token !== sessionToken) {
            return null;
          }
          attachSession(snapshot, role);
          return snapshot.room;
        } catch (error) {
          if (token === sessionToken) {
            set({ connection: 'idle', error: mapErrorCode(error) });
          }
          return null;
        }
      },

      rejoin: async (rawCode) => {
        const code = normalizeCode(rawCode);
        const storedRole = readStoredRole(storage, code);
        if (!storedRole) {
          return false;
        }

        detachSubscription();
        sessionToken += 1;
        const token = sessionToken;
        set({ connection: 'connecting', error: null });

        try {
          const snapshot = await api.getRoom(code, storedRole);
          if (token !== sessionToken) {
            return false;
          }
          if (!snapshot) {
            clearStoredRole(storage, code);
            set({ connection: 'idle', error: 'NOT_FOUND' });
            return false;
          }
          attachSession(snapshot, storedRole);
          return true;
        } catch (error) {
          if (token === sessionToken) {
            const errorCode = mapErrorCode(error);
            if (errorCode === 'EXPIRED' || errorCode === 'NOT_FOUND') {
              clearStoredRole(storage, code);
            }
            set({ connection: 'idle', error: errorCode });
          }
          return false;
        }
      },

      leave: () => {
        const currentRoom = get().room;
        detachSubscription();
        sessionToken += 1;
        if (currentRoom) {
          clearStoredRole(storage, currentRoom.code);
        }
        set({ ...initialData });
      },

      dispatchAction,

      ready: async () => {
        const { role } = get();
        if (!role) {
          return;
        }
        await dispatchAction({ type: 'ready', role });
      },

      toggleSmuggled: async (roundCardId) => {
        const { role } = get();
        if (!role) {
          return;
        }
        await dispatchAction({ type: 'toggleSmuggled', role, roundCardId });
      },

      callInspection: async () => {
        const { role } = get();
        if (!role) {
          return;
        }
        await dispatchAction({ type: 'callInspection', caller: role });
      },

      resolveInspection: async (verdict, seizedCardId) => {
        const { role } = get();
        if (!role) {
          return;
        }
        await dispatchAction({
          type: 'resolveInspection',
          target: role,
          verdict,
          seizedCardId,
        });
      },

      resolveCustomsStamp: async (approved) => {
        await dispatchAction({ type: 'resolveCustomsStamp', approved });
      },

      catchEmbargo: async (word) => {
        const { role } = get();
        if (!role) {
          return;
        }
        await dispatchAction({ type: 'catchEmbargo', catcher: role, word });
      },

      awardCleanGetaway: async () => {
        await dispatchAction({ type: 'awardCleanGetaway' });
      },

      buyPower: async (power) => {
        const { role } = get();
        if (!role) {
          return;
        }
        await dispatchAction({ type: 'buyPower', role, power });
      },

      useSmokeBomb: async () => {
        const { role } = get();
        if (!role) {
          return;
        }
        await dispatchAction({ type: 'useSmokeBomb', role });
      },

      pause: async (reason) => {
        await dispatchAction({ type: 'pause', reason });
      },

      resume: async () => {
        await dispatchAction({ type: 'resume' });
      },

      addTime: async (seconds) => {
        await dispatchAction({ type: 'addTime', seconds });
      },

      endRound: async () => {
        await dispatchAction({ type: 'endRound' });
      },

      revealDisputedCard: async (roundCardId) => {
        await dispatchAction({ type: 'revealDisputedCard', roundCardId });
      },

      advancePhase: async () => {
        await dispatchAction({ type: 'advancePhase' });
      },

      markFinaleItem: async (roundCardId, usedBy) => {
        await dispatchAction({ type: 'markFinaleItem', roundCardId, usedBy });
      },
    };
  });
};

export const useRoomStore = createRoomStore();
