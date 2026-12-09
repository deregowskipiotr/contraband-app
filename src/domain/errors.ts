import type { AppErrorCode } from '@/domain/types';

export class RoomError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'RoomError';
    this.code = code;
  }
}

export const isRoomError = (error: unknown): error is RoomError =>
  error instanceof RoomError;
