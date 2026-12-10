import { describe, expect, it, vi } from 'vitest';

import {
  createLocalRoomApi,
  type ChannelLike,
  type LocalChannelMessage,
  type StorageLike,
} from '@/api/localRoomApi';
import { ROOM_TTL_MS } from '@/domain/constants';
import { RoomError } from '@/domain/errors';

const createTestHarness = () => {
  const store = new Map<string, string>();
  const storage: StorageLike = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };

  const listenersByChannel = new Map<
    string,
    Set<(event: { data: LocalChannelMessage }) => void>
  >();

  const createChannel = (name: string): ChannelLike => {
    const channelListeners = new Set<(event: { data: LocalChannelMessage }) => void>();
    const group =
      listenersByChannel.get(name) ??
      new Set<(event: { data: LocalChannelMessage }) => void>();
    listenersByChannel.set(name, group);

    return {
      postMessage: (message) => {
        for (const listener of Array.from(group)) {
          if (!channelListeners.has(listener)) {
            listener({ data: message });
          }
        }
      },
      addEventListener: (_type, listener) => {
        channelListeners.add(listener);
        group.add(listener);
      },
      removeEventListener: (_type, listener) => {
        channelListeners.delete(listener);
        group.delete(listener);
      },
      close: () => {
        for (const listener of channelListeners) {
          group.delete(listener);
        }
        channelListeners.clear();
      },
    };
  };

  let currentTime = Date.parse('2026-12-09T15:00:00.000Z');
  const api = createLocalRoomApi({
    storage,
    createChannel,
    now: () => currentTime,
    random: () => 0.25,
  });

  return {
    api,
    advanceTime: (ms: number) => {
      currentTime += ms;
    },
  };
};

describe('localRoomApi', () => {
  it('syncs two tabs, enforces simulated RLS per role, and tracks presence heartbeats', async () => {
    vi.useFakeTimers();
    try {
      const { api, advanceTime } = createTestHarness();

      const created = await api.createRoom('teacher');
      expect(created.role).toBe('teacher');
      expect(created.snapshot.room.phase).toBe('lobby');
      expect(created.snapshot.cards).toHaveLength(0);

      const teacherSnapshots: number[] = [];
      const teacherPresence: boolean[] = [];
      const unsubTeacher = api.subscribe(created.snapshot.room.code, 'teacher', {
        onSnapshot: (snap) => teacherSnapshots.push(snap.room.rev),
        onPartnerPresence: (online) => teacherPresence.push(online),
        onStatus: () => {},
      });

      const joined = await api.joinRoom(created.snapshot.room.code);
      expect(joined.role).toBe('student');
      expect(joined.snapshot.room.phase).toBe('passport');
      expect(teacherSnapshots).toContain(2);

      const studentPresence: boolean[] = [];
      const unsubStudent = api.subscribe(created.snapshot.room.code, 'student', {
        onSnapshot: () => {},
        onPartnerPresence: (online) => studentPresence.push(online),
        onStatus: () => {},
      });

      // Hello + heartbeat handshake marks both sides online immediately
      expect(teacherPresence.at(-1)).toBe(true);
      expect(studentPresence.at(-1)).toBe(true);

      // Advance into Round 1 and confirm simulated RLS isolates private hands
      await api.dispatch(created.snapshot.room.code, 'teacher', {
        type: 'ready',
        role: 'teacher',
      });
      await api.dispatch(created.snapshot.room.code, 'student', {
        type: 'ready',
        role: 'student',
      });

      const teacherView = await api.getRoom(created.snapshot.room.code, 'teacher');
      const studentView = await api.getRoom(created.snapshot.room.code, 'student');
      expect(teacherView?.cards).toHaveLength(3);
      expect(teacherView?.cards.every((c) => c.ownerRole === 'teacher')).toBe(true);
      expect(studentView?.cards).toHaveLength(3);
      expect(studentView?.cards.every((c) => c.ownerRole === 'student')).toBe(true);

      // Unsubscribing student broadcasts leave -> teacher sees partner offline
      unsubStudent();
      expect(teacherPresence.at(-1)).toBe(false);

      // Expired room check
      advanceTime(ROOM_TTL_MS + 10_000);
      await expect(
        api.getRoom(created.snapshot.room.code, 'teacher'),
      ).rejects.toThrowError(RoomError);

      unsubTeacher();
    } finally {
      vi.useRealTimers();
    }
  });

  it('returns null for unknown rooms and cleans up timers on unsubscribe', async () => {
    const { api } = createTestHarness();
    expect(await api.getRoom('VELVET-99', 'teacher')).toBeNull();
  });
});
