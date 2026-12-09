import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';

import {
  createSupabaseRoomApi,
  mapRpcSnapshot,
  mapSupabaseError,
  type RawRpcSnapshot,
} from '@/api/supabaseRoomApi';
import { RoomError } from '@/domain/errors';

const makeRawSnapshot = (rev = 1): RawRpcSnapshot => ({
  role: 'teacher',
  room: {
    code: 'VELVET-42',
    rev,
    phase: 'lobby',
    round_number: 1,
    scene_ids: ['s1', 's2', 's3', 's4', 's5'],
    finale_prompt_id: 'llama-keys',
    finale_card_ids: [],
    creator_role: 'teacher',
    joined_teacher: true,
    joined_student: false,
    ready_teacher: false,
    ready_student: false,
    timer_status: 'idle',
    ends_at: null,
    paused_remaining_ms: null,
    pause_reason: null,
    score_teacher: 0,
    score_student: 0,
    calls_left_teacher: 3,
    calls_left_student: 4,
    clean_getaways_used: 0,
    embargo_words: [],
    inspection: null,
    smoke_bomb: null,
    powers: {
      teacher: { wiretap: 'none', smoke_bomb: 'none', decoy: 'none' },
      student: { wiretap: 'none', smoke_bomb: 'none', decoy: 'none' },
    },
    events: [],
    expires_at: '2026-12-10T03:00:00.000Z',
  },
  cards: [
    {
      id: '11111111-1111-1111-1111-111111111111',
      room_code: 'VELVET-42',
      round_number: 1,
      owner_role: 'teacher',
      card_id: 'tea-on-the-fence',
      phrase: 'to be on the fence',
      definition: 'Unable to decide.',
      example: 'I am on the fence.',
      marked_smuggled: false,
      seized: false,
      seized_by: null,
      customs_stamped: false,
      wiretapped: false,
      revealed_at: null,
      used_in_finale_by: null,
    },
  ],
});

describe('supabaseRoomApi', () => {
  it('fails fast with a clear message when URL or anon key is missing', () => {
    expect(() =>
      createSupabaseRoomApi({ url: '', anonKey: '' }),
    ).toThrow(/VITE_SUPABASE_URL/);
  });

  it('maps RPC snapshots and Supabase errors cleanly', () => {
    const mapped = mapRpcSnapshot(makeRawSnapshot(3));
    expect(mapped.role).toBe('teacher');
    expect(mapped.snapshot.room.code).toBe('VELVET-42');
    expect(mapped.snapshot.room.rev).toBe(3);
    expect(mapped.snapshot.room.callsLeftTeacher).toBe(3);
    expect(mapped.snapshot.cards).toHaveLength(1);
    expect(mapped.snapshot.cards[0].ownerRole).toBe('teacher');

    expect(mapSupabaseError({ message: 'ROOM_FULL' }).code).toBe('ROOM_FULL');
    expect(mapSupabaseError({ message: 'EXPIRED' }).code).toBe('EXPIRED');
    expect(mapSupabaseError({ message: 'UNAUTHORIZED' }).code).toBe('UNAUTHORIZED');
    expect(mapSupabaseError({ message: 'INSUFFICIENT_POINTS' }).code).toBe(
      'INSUFFICIENT_POINTS',
    );
    expect(mapSupabaseError(new TypeError('Failed to fetch')).code).toBe('NETWORK');
    expect(mapSupabaseError(new Error('unexpected')).code).toBe('UNKNOWN');
  });

  it('signs in anonymously once, retries room code collision (23505), and dispatches cb_* RPCs', async () => {
    let hasSession = false;
    const signInAnonymously = vi.fn(async () => {
      hasSession = true;
      return { data: { session: { access_token: 'anon-jwt' } }, error: null };
    });
    const getSession = vi.fn(async () => ({
      data: { session: hasSession ? { access_token: 'anon-jwt' } : null },
      error: null,
    }));

    let createCalls = 0;
    const rpc = vi.fn(async (fn: string) => {
      if (fn === 'cb_create_room') {
        createCalls += 1;
        if (createCalls === 1) {
          return {
            data: null,
            error: { code: '23505', message: 'duplicate key value' },
          };
        }
        return { data: makeRawSnapshot(1), error: null };
      }
      if (fn === 'cb_server_now') {
        return { data: '2026-12-09T15:00:00.000Z', error: null };
      }
      return { data: makeRawSnapshot(2), error: null };
    });

    const mockClient = {
      auth: { getSession, signInAnonymously },
      rpc,
    } as unknown as SupabaseClient;

    const api = createSupabaseRoomApi({ client: mockClient, random: () => 0.1 });

    const created = await api.createRoom('teacher');
    expect(created.role).toBe('teacher');
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
    expect(createCalls).toBe(2);

    await api.dispatch('velvet 42', 'teacher', { type: 'callInspection', caller: 'teacher' });
    expect(rpc).toHaveBeenCalledWith('cb_call_inspection', { p_code: 'VELVET-42' });

    await api.dispatch('VELVET-42', 'teacher', { type: 'awardCleanGetaway' });
    expect(rpc).toHaveBeenCalledWith('cb_award_clean_getaway', { p_code: 'VELVET-42' });

    const serverMs = await api.serverNow();
    expect(serverMs).toBe(Date.parse('2026-12-09T15:00:00.000Z'));
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
  });

  it('surfaces UNAUTHORIZED when anonymous sign-in is disabled on the project', async () => {
    const mockClient = {
      auth: {
        getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
        signInAnonymously: vi.fn(async () => ({
          data: { session: null },
          error: { message: 'Anonymous sign-ins are disabled' },
        })),
      },
      rpc: vi.fn(),
    } as unknown as SupabaseClient;

    const api = createSupabaseRoomApi({ client: mockClient });
    await expect(api.serverNow()).rejects.toThrowError(RoomError);
    try {
      await api.serverNow();
    } catch (err) {
      expect((err as RoomError).code).toBe('UNAUTHORIZED');
    }
  });
});
