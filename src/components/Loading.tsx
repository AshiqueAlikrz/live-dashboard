import { LoaderCircle, Radio, Unplug } from 'lucide-react';
import type { FeedPhase } from '../hooks/useFeedPhase';
import { Placeholder } from './ui/Placeholder';

interface LoadingProps {
  phase: Exclude<FeedPhase, 'ready'>;
}

const CONTENT = {
  loading: { icon: LoaderCircle, text: 'Connecting to the live feed…' },
  waiting: { icon: Radio, text: 'Connected. Waiting for the first event.' },
  failed: { icon: Unplug, text: 'No data. The live feed cannot be reached.' },
} as const;

export function Loading({ phase }: LoadingProps) {
  const { icon, text } = CONTENT[phase];
  return (
    <Placeholder icon={icon} isBusy={phase === 'loading'}>
      <p>{text}</p>
    </Placeholder>
  );
}
