import { useId } from 'react';
import { IconTriangleWarning } from 'nucleo-glass';

import type { ConnectionStatus } from '@/api/roomApi';
import { copy } from '@/copy';

export interface ConnectionBannerProps {
  status: ConnectionStatus | 'idle';
}

export const ConnectionBanner = ({ status }: ConnectionBannerProps) => {
  const iconId = useId().replace(/:/g, '');

  if (status !== 'reconnecting' && status !== 'error') {
    return null;
  }

  const isError = status === 'error';
  const message = isError ? copy.connection.error : copy.connection.reconnecting;

  return (
    <div
      role="status"
      aria-live="polite"
      className={[
        'mb-4 flex items-center gap-2.5 rounded-sm border px-4 py-2.5 text-sm',
        isError
          ? 'border-cherry-bright/50 bg-cherry-wash text-ink'
          : 'border-penalty/40 bg-penalty/10 text-penalty',
      ].join(' ')}
    >
      <IconTriangleWarning
        size={18}
        uniqueId={iconId}
        aria-hidden="true"
        className={isError ? 'shrink-0' : 'icon-glass-penalty shrink-0'}
      />
      <span>{message}</span>
    </div>
  );
};
