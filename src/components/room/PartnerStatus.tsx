import { copy } from '@/copy';

export interface PartnerStatusProps {
  online: boolean;
}

export const PartnerStatus = ({ online }: PartnerStatusProps) => (
  <span
    className={[
      'inline-flex items-center gap-2 rounded-sm border px-2.5 py-1 text-xs font-semibold tracking-[0.06em]',
      online
        ? 'border-seized/35 bg-seized/10 text-seized'
        : 'border-line bg-raised text-ink-subtle',
    ].join(' ')}
  >
    <span
      aria-hidden="true"
      className={[
        'h-1.5 w-1.5 rounded-sm',
        online ? 'bg-seized' : 'bg-ink-subtle',
      ].join(' ')}
    />
    <span>{online ? copy.connection.partnerOnline : copy.connection.partnerOffline}</span>
  </span>
);
