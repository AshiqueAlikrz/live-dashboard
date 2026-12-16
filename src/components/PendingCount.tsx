import { useStore } from '../hooks/useStore';
import type { LiveStream } from '../services/liveStream';
import { formatInteger } from '../utils/helpers';

export function PendingCount({ stream }: { stream: LiveStream }) {
  const { accepted } = useStore(stream.health);
  const shown = useStore(stream.snapshot).accepted;
  return <strong> {formatInteger(accepted - shown)} new</strong>;
}
