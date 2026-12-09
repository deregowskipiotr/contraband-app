import { describe, expect, it } from 'vitest';

import {
  createLocalRoomApi,
  type StorageLike,
} from '@/api/localRoomApi';
import type { RoomApi, RoomSnapshot, RoomSubscriptionHandlers } from '@/api/roomApi';
import { createRoomStore } from '@/state/roomStore';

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

describe('roomStore', () => {
  it('creates, persists role, rejoins, computes clockOffsetMs, and ignores stale rev updates', async () => {
    const roomStorage = createMemoryStorage();
    const roleStorage = createMemoryStorage();
    const baseNow = Date.parse('2026-12-09T15:00:00.000Z');
    const localApi = createLocalRoomApi({
      storage: roomStorage,
      createChannel: () => null,
      now: () => baseNow + 250, // simulated server ahead by +250ms
      random: () => 0.1,
    });

    const handlerRef: { current: RoomSubscriptionHandlers | null } = {
      current: null,
    };
    const wrappedApi: RoomApi = {
      ...localApi,
      subscribe: (code, role, handlers) => {
        handlerRef.current = handlers;
        return localApi.subscribe(code, role, handlers);
      },
    };

    const store = createRoomStore({
      api: wrappedApi,
      storage: roleStorage,
      now: () => baseNow,
    });

    const created = await store.getState().createRoom('student');
    expect(created).not.toBeNull();
    expect(store.getState().role).toBe('student');
    expect(store.getState().connection).toBe('connected');

    // Allow syncClock microtask to settle
    await Promise.resolve();
    expect(store.getState().clockOffsetMs).toBe(250);

    // Join from second client via localApi directly, then push update to store
    const joined = await localApi.joinRoom(created!.code);
    handlerRef.current?.onSnapshot(joined.snapshot);
    expect(store.getState().room?.rev).toBe(2);
    expect(store.getState().room?.phase).toBe('passport');

    // Stale snapshot (lower rev) must be ignored
    const staleSnapshot: RoomSnapshot = {
      room: { ...created!, rev: 1 },
      cards: [],
    };
    handlerRef.current?.onSnapshot(staleSnapshot);
    expect(store.getState().room?.rev).toBe(2);

    // Rejoin using persisted role in a fresh store instance
    const reloadedStore = createRoomStore({
      api: localApi,
      storage: roleStorage,
      now: () => baseNow,
    });
    const rejoined = await reloadedStore.getState().rejoin(created!.code);
    expect(rejoined).toBe(true);
    expect(reloadedStore.getState().role).toBe('student');
    expect(reloadedStore.getState().room?.phase).toBe('passport');

    // Leave clears state and persisted role
    reloadedStore.getState().leave();
    expect(reloadedStore.getState().room).toBeNull();
    expect(await reloadedStore.getState().rejoin(created!.code)).toBe(false);

    store.getState().leave();
  });

  it('maps NOT_FOUND errors cleanly when joining a missing room', async () => {
    const localApi = createLocalRoomApi({
      storage: createMemoryStorage(),
      createChannel: () => null,
    });
    const store = createRoomStore({
      api: localApi,
      storage: createMemoryStorage(),
    });

    const result = await store.getState().joinRoom('VELVET-99');
    expect(result).toBeNull();
    expect(store.getState().error).toBe('NOT_FOUND');
  });
});
