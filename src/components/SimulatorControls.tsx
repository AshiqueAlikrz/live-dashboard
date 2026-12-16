import { useStore } from '../hooks/useStore';
import type { Simulator } from '../services/simulator';
import { formatInteger } from '../utils/helpers';
import { Button } from './ui/Button';
import { SelectFilter } from './ui/SelectFilter';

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
      <Button onClick={simulator.sendBurst}>Send burst</Button>
      <Button onClick={simulator.dropConnection}>Drop connection</Button>
      <Button aria-pressed={isOffline} onClick={() => simulator.setOffline(!isOffline)}>
        {isOffline ? 'Bring server back' : 'Take server offline'}
      </Button>
    </div>
  );
}
