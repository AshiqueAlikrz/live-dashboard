import { memo } from 'react';
import { useStore } from '../hooks/useStore';
import type { LiveStream } from '../services/liveStream';
import type { Simulator } from '../services/simulator';
import { BUFFER_SIZES, UPDATE_INTERVALS_MS } from '../utils/config';
import { formatInteger } from '../utils/helpers';
import { SelectFilter } from './FilterBar';
import { SimulatorControls } from './SimulatorControls';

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
  const { accepted, rejected, duplicates, dropped } = useStore(stream.health);
  return (
    <dl className="health">
      <div>
        <dt>Accepted</dt>
        <dd>{formatInteger(accepted)}</dd>
      </div>
      <div>
        <dt>Rejected as invalid</dt>
        <dd>{formatInteger(rejected)}</dd>
      </div>
      <div>
        <dt>Duplicates ignored</dt>
        <dd>{formatInteger(duplicates)}</dd>
      </div>
      <div>
        <dt>Dropped under load</dt>
        <dd>{formatInteger(dropped)}</dd>
      </div>
    </dl>
  );
}
