import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowUp, SearchX } from 'lucide-react';
import { memo, useMemo, useRef, useState, type RefObject } from 'react';
import { useFeedPhase } from '../hooks/useFeedPhase';
import { useStore } from '../hooks/useStore';
import type { LiveStream } from '../services/liveStream';
import type { LiveEvent } from '../types/event';
import type { DataSnapshot, Filters } from '../types/stream';
import { formatInteger, formatLatency, formatTime } from '../utils/helpers';
import { filterEvents } from '../utils/selectors';
import { SERVICE_LABELS, STATUS_META } from './labels';
import { Loading } from './Loading';

interface EventsListProps {
  stream: LiveStream;
  filters: Filters;
}

const ROW_HEIGHT = 60;
const OVERSCAN = 6;

export const EventsList = memo(function EventsList({ stream, filters }: EventsListProps) {
  const latest = useStore(stream.snapshot);
  const phase = useFeedPhase(stream);
  const [held, setHeld] = useState<DataSnapshot | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const shown = held ?? latest;
  const events = useMemo(() => filterEvents(shown.events, filters, shown.now), [shown, filters]);
  const newCount = latest.accepted - shown.accepted;

  const handleScroll = () => {
    const scrollTop = scrollRef.current?.scrollTop ?? 0;
    if (scrollTop > ROW_HEIGHT) setHeld((current) => current ?? latest);
    else if (scrollTop === 0) setHeld(null);
  };

  const jumpToLatest = () => {
    scrollRef.current?.scrollTo({ top: 0 });
    setHeld(null);
  };

  return (
    <>
      <header className="panel-header">
        <h2>Recent events</h2>
        {held ? (
          <button type="button" className="button" onClick={jumpToLatest}>
            <ArrowUp size={15} aria-hidden="true" />
            {newCount > 0 ? `${formatInteger(newCount)} new` : 'Back to latest'}
          </button>
        ) : (
          <span className="muted">Latest {formatInteger(events.length)}</span>
        )}
      </header>
      <div className="panel-body">
        {phase !== 'ready' ? (
          <Loading phase={phase} />
        ) : events.length === 0 ? (
          <div className="placeholder">
            <SearchX size={22} aria-hidden="true" />
            <p>No events match these filters.</p>
          </div>
        ) : (
          <VirtualRows events={events} scrollRef={scrollRef} onScroll={handleScroll} />
        )}
      </div>
    </>
  );
});

interface VirtualRowsProps {
  events: readonly LiveEvent[];
  scrollRef: RefObject<HTMLDivElement | null>;
  onScroll: () => void;
}

function VirtualRows({ events, scrollRef, onScroll }: VirtualRowsProps) {
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count: events.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    getItemKey: (index) => events[index]?.seq ?? index,
    overscan: OVERSCAN,
  });

  return (
    <div
      ref={scrollRef}
      className="events-scroll"
      role="region"
      aria-label="Event feed"
      tabIndex={0}
      onScroll={onScroll}
    >
      <div role="list" className="events-rows" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(({ index, start }) => {
          const event = events[index];
          return (
            event && (
              <div
                key={event.seq}
                role="listitem"
                aria-setsize={events.length}
                aria-posinset={index + 1}
                className="event-slot"
                style={{ transform: `translateY(${start}px)` }}
              >
                <EventRow event={event} />
              </div>
            )
          );
        })}
      </div>
    </div>
  );
}

const EventRow = memo(function EventRow({ event }: { event: LiveEvent }) {
  const { label, icon: Icon } = STATUS_META[event.status];
  return (
    <div className="event">
      <Icon size={17} className={`status-${event.status}`} aria-hidden="true" />
      <span className="event-title">
        <strong>{SERVICE_LABELS[event.service]}</strong> {label}
      </span>
      <span className="event-time">{formatTime(event.timestamp)}</span>
      <span className="event-message" title={event.message}>
        {event.message}
      </span>
      <span className="event-latency">{formatLatency(event.latencyMs)}</span>
    </div>
  );
});
