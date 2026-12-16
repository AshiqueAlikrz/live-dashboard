import { memo } from 'react';
import { useStore } from '../hooks/useStore';
import type { LiveStream } from '../services/liveStream';
import type { Simulator } from '../services/simulator';
import type { StreamHealth } from '../types/stream';
import { BUFFER_SIZES, UPDATE_INTERVALS_MS } from '../utils/config';
import { formatInteger } from '../utils/helpers';
import { SelectFilter } from './ui/SelectFilter';
import { SimulatorControls } from './SimulatorControls';

const HEALTH_ITEMS: ReadonlyArray<{ key: keyof StreamHealth; label: string }> = [
  { key: 'accepted', label: 'Accepted' },
  { key: 'rejected', label: 'Rejected as invalid' },
  { key: 'duplicates', label: 'Duplicates ignored' },
  { key: 'dropped', label: 'Dropped under load' },
];

interface StreamSettingsProps {
  stream: LiveStream;
  simulator: Simulator | null;
}

export const StreamSettings = memo(function StreamSettings({
  stream,
  simulator,
}: StreamSettingsProps) {
  const settings = useStore(stream.settings);
  return (
    <details className="panel settings">
      <summary>Stream settings</summary>
      <div className="settings-body">
        <div className="settings-group">
          <SelectFilter
            label="Update the view every"
            value={settings.updateIntervalMs}
            values={UPDATE_INTERVALS_MS}
            onChange={(updateIntervalMs) => stream.configure({ updateIntervalMs })}
            renderLabel={(value) => `${value} ms`}
          />
          <SelectFilter
            label="Events kept in memory"
            value={settings.bufferSize}
            values={BUFFER_SIZES}
            onChange={(bufferSize) => stream.configure({ bufferSize })}
            renderLabel={formatInteger}
          />
        </div>
        {simulator && <SimulatorControls simulator={simulator} />}
        <HealthSummary stream={stream} />
      </div>
    </details>
  );
});

function HealthSummary({ stream }: { stream: LiveStream }) {
  const health = useStore(stream.health);
  return (
    <dl className="health">
      {HEALTH_ITEMS.map(({ key, label }) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>{formatInteger(health[key])}</dd>
        </div>
      ))}
    </dl>
  );
}
