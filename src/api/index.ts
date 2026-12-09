import { createLocalRoomApi } from '@/api/localRoomApi';
import type { RoomApi } from '@/api/roomApi';
import { createSupabaseRoomApi } from '@/api/supabaseRoomApi';

const resolveRoomApi = (): RoomApi => {
  const backend = import.meta.env.VITE_ROOM_BACKEND ?? 'local';

  if (backend === 'supabase') {
    return createSupabaseRoomApi();
  }

  return createLocalRoomApi();
};

export const roomApi: RoomApi = resolveRoomApi();

export type {
  ConnectionStatus,
  RoomApi,
  RoomSnapshot,
  RoomSubscriptionHandlers,
  Unsubscribe,
} from '@/api/roomApi';
