import { useState } from 'react';
import { ConnectionBar } from './components/ConnectionBar';
import { EventsList } from './components/EventsList';
import { FilterBar } from './components/FilterBar';
import { KpiCards } from './components/KpiCards';
import { LiveChart } from './components/LiveChart';
import { PageTitle } from './components/PageTitle';
import { Panel } from './components/Panel';
import { StreamSettings } from './components/StreamSettings';
import { useLiveStream } from './hooks/useLiveStream';
import type { StreamSource } from './services/source';
import { DEFAULT_FILTERS } from './utils/config';

export function App({ source }: { source: StreamSource }) {
  const stream = useLiveStream(source.transport);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  return (
    <div className="page">
      <header className="page-header">
        <PageTitle />
        <ConnectionBar stream={stream} />
      </header>
      <main className="dashboard">
        <FilterBar filters={filters} onChange={setFilters} />
        <KpiCards stream={stream} filters={filters} />
        <div className="widgets">
          <Panel title="Latency chart">
            <LiveChart stream={stream} filters={filters} />
          </Panel>
          <Panel title="Recent events">
            <EventsList key={Object.values(filters).join()} stream={stream} filters={filters} />
          </Panel>
        </div>
        <StreamSettings stream={stream} simulator={source.simulator} />
      </main>
    </div>
  );
}
