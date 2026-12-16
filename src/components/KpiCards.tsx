import { memo, useMemo } from 'react';
import { useFeedPhase } from '../hooks/useFeedPhase';
import { useStore } from '../hooks/useStore';
import type { LiveStream } from '../services/liveStream';
import { STATUSES, type EventStatus } from '../types/event';
import type { Filters } from '../types/stream';
import { RATE_SECONDS } from '../utils/config';
import { formatInteger, formatLatency, formatRate } from '../utils/helpers';
import { selectKpis } from '../utils/selectors';
import { STATUS_META } from './labels';

interface KpiCardsProps {
  stream: LiveStream;
  filters: Filters;
}

export const KpiCards = memo(function KpiCards({ stream, filters }: KpiCardsProps) {
  const snapshot = useStore(stream.snapshot);
  const phase = useFeedPhase(stream);
  const kpis = useMemo(() => selectKpis(snapshot, filters), [snapshot, filters]);
  const hasData = phase === 'ready';
  const show = (value: string) => (hasData ? value : '–');
  const windowLabel = `last ${filters.windowSeconds / 60} min`;

  return (
    <div className="kpis" aria-busy={phase === 'loading'}>
      <KpiCard label="Total events" value={show(formatInteger(kpis.total))} detail={windowLabel} />
      <KpiCard
        label="Event rate"
        value={show(`${formatRate(kpis.perSecond)}/s`)}
        detail={`last ${RATE_SECONDS} s`}
      />
      <KpiCard
        label="Average latency"
        value={show(formatLatency(kpis.averageLatencyMs))}
        detail={windowLabel}
      />
      {STATUSES.map((status) => {
        const isExcluded = filters.status !== 'all' && filters.status !== status;
        const share = kpis.total === 0 ? 0 : (kpis.byStatus[status] / kpis.total) * 100;
        return (
          <KpiCard
            key={status}
            status={status}
            label={STATUS_META[status].label}
            value={isExcluded ? '–' : show(formatInteger(kpis.byStatus[status]))}
            detail={isExcluded ? 'filtered out' : `${share.toFixed(1)}% of events`}
          />
        );
      })}
    </div>
  );
});

interface KpiCardProps {
  label: string;
  value: string;
  detail: string;
  status?: EventStatus;
}

export const KpiCard = memo(function KpiCard({ label, value, detail, status }: KpiCardProps) {
  const Icon = status && STATUS_META[status].icon;
  return (
    <div className="panel kpi" role="group" aria-label={label}>
      <span className="kpi-label">
        {Icon && <Icon size={15} className={`status-${status}`} aria-hidden="true" />}
        {label}
      </span>
      <span className="kpi-value">{value}</span>
      <span className="kpi-detail">{detail}</span>
    </div>
  );
});
