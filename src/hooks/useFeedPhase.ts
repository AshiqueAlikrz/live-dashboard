import type { LiveStream } from '../services/liveStream';
import { useStore } from './useStore';

export type FeedPhase = 'loading' | 'waiting' | 'failed' | 'ready';

export function useFeedPhase(stream: LiveStream): FeedPhase {
  const hasData = useStore(stream.snapshot).accepted > 0;
  const { status } = useStore(stream.connection);
  if (hasData) return 'ready';
  if (status === 'error') return 'failed';
  return status === 'live' ? 'waiting' : 'loading';
}
