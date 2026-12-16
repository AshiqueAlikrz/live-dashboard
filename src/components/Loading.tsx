import { LoaderCircle, Radio, Unplug } from 'lucide-react';
import type { FeedPhase } from '../hooks/useFeedPhase';

interface LoadingProps {
  phase: Exclude<FeedPhase, 'ready'>;
}

const CONTENT = {
  loading: { icon: LoaderCircle, text: 'Connecting to the live feed…' },
  waiting: { icon: Radio, text: 'Connected. Waiting for the first event.' },
  failed: { icon: Unplug, text: 'No data. The live feed cannot be reached.' },
} as const;

export function Loading({ phase }: LoadingProps) {
  const { icon: Icon, text } = CONTENT[phase];
  return (
    <div className="placeholder">
      <Icon size={22} className={phase === 'loading' ? 'spin' : ''} aria-hidden="true" />
      <p>{text}</p>
    </div>
  );
}
