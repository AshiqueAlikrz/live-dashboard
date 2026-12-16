import type { EventStatus } from '../../types/event';
import { STATUS_META } from '../labels';

interface StatusIconProps {
  status: EventStatus;
  size: number;
}

export function StatusIcon({ status, size }: StatusIconProps) {
  const { icon: Icon } = STATUS_META[status];
  return <Icon size={size} className={`status-${status}`} aria-hidden="true" />;
}
