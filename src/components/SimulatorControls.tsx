import { useStore } from '../hooks/useStore';
import type { Simulator } from '../services/simulator';
import { formatInteger } from '../utils/helpers';
import { SelectFilter } from './FilterBar';

const RATES = [0, 1, 10, 50, 500, 5000] as const;

export function SimulatorControls({ simulator }: { simulator: Simulator }) {
  const { eventsPerSecond, isOffline } = useStore(simulator.state);
  return (
    <div className="settings-group" role="group" aria-label="Simulated feed">
      <SelectFilter
        label="Simulated load"
        value={eventsPerSecond}
        values={RATES}
        onChange={simulator.setRate}
        renderLabel={(rate) => (rate === 0 ? 'No events' : `${formatInteger(rate)} events/s`)}
      />
      <button type="button" className="button" onClick={simulator.sendBurst}>
        Send burst
      </button>
      <button type="button" className="button" onClick={simulator.dropConnection}>
        Drop connection
      </button>
      <button
        type="button"
        className="button"
        aria-pressed={isOffline}
        onClick={() => simulator.setOffline(!isOffline)}
      >
        {isOffline ? 'Bring server back' : 'Take server offline'}
      </button>
    </div>
  );
}
