import { lazy, memo, Suspense, useMemo, useState } from 'react';
import { useFeedPhase } from '../hooks/useFeedPhase';
import { useStore } from '../hooks/useStore';
import type { LiveStream } from '../services/liveStream';
import type { Filters } from '../types/stream';
import { selectLatency } from '../utils/selectors';
import { Button } from './ui/Button';
import { LatencyTable } from './LatencyTable';
import { Loading } from './Loading';
import { PanelHeader } from './ui/Panel';

// Created per mount, so reloading the panel downloads the chart again after a failed load.
const createLazyPlot = () =>
  lazy(() => import('./LatencyPlot').then((module) => ({ default: module.LatencyPlot })));

interface LiveChartProps {
  stream: LiveStream;
  filters: Filters;
}

export const LiveChart = memo(function LiveChart({ stream, filters }: LiveChartProps) {
  const snapshot = useStore(stream.snapshot);
  const phase = useFeedPhase(stream);
  const points = useMemo(() => selectLatency(snapshot, filters), [snapshot, filters]);
  const [LatencyPlot] = useState(createLazyPlot);
  const [isTable, setIsTable] = useState(false);

  return (
    <>
      <PanelHeader title="Latency">
        <ul className="legend" aria-label="Legend">
          <li className="legend-average">Average</li>
          <li className="legend-peak">Peak</li>
        </ul>
        <Button onClick={() => setIsTable(!isTable)}>
          {isTable ? 'Show chart' : 'Show table'}
        </Button>
      </PanelHeader>
      <div className="panel-body chart-body">
        {phase !== 'ready' ? (
          <Loading phase={phase} />
        ) : isTable ? (
          <LatencyTable points={points} />
        ) : (
          <Suspense fallback={<Loading phase="loading" />}>
            <LatencyPlot points={points} />
          </Suspense>
        )}
      </div>
    </>
  );
});
