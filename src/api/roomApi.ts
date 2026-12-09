import type { Role, RoomAction, RoomState, RoundCard } from '@/domain/types';

export type Unsubscribe = () => void;

export type ConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'error';

export interface RoomSnapshot {
  room: RoomState;
  cards: RoundCard[];
}

export interface RoomSubscriptionHandlers {
  onSnapshot(snapshot: RoomSnapshot): void;
  onPartnerPresence(online: boolean): void;
  onStatus(status: ConnectionStatus): void;
}

export interface RoomApi {
  createRoom(creatorRole: Role): Promise<{ snapshot: RoomSnapshot; role: Role }>;
  joinRoom(code: string): Promise<{ snapshot: RoomSnapshot; role: Role }>;
  getRoom(code: string, role: Role): Promise<RoomSnapshot | null>;
  dispatch(code: string, role: Role, action: RoomAction): Promise<RoomSnapshot>;
  subscribe(
    code: string,
    role: Role,
    handlers: RoomSubscriptionHandlers,
  ): Unsubscribe;
  serverNow(): Promise<number>;
}
