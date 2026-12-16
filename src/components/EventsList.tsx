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
import { Button } from './ui/Button';
import { SERVICE_LABELS, STATUS_META } from './labels';
import { Loading } from './Loading';
import { PanelHeader } from './ui/Panel';
import { Placeholder } from './ui/Placeholder';
import { ScrollRegion } from './ui/ScrollRegion';
import { StatusIcon } from './ui/StatusIcon';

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
      <PanelHeader title="Recent events">
        {held ? (
          <Button icon={ArrowUp} onClick={jumpToLatest}>
            {newCount > 0 ? `${formatInteger(newCount)} new` : 'Back to latest'}
          </Button>
        ) : (
          <span className="muted">Latest {formatInteger(events.length)}</span>
        )}
      </PanelHeader>
      <div className="panel-body">
        {phase !== 'ready' ? (
          <Loading phase={phase} />
        ) : events.length === 0 ? (
          <Placeholder icon={SearchX}>
            <p>No events match these filters.</p>
          </Placeholder>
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
  const virtualizer = useVirtualizer({
    count: events.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    getItemKey: (index) => events[index]?.seq ?? index,
    overscan: OVERSCAN,
  });

  return (
    <ScrollRegion label="Event feed" ref={scrollRef} className="events-scroll" onScroll={onScroll}>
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
                style={{ height: ROW_HEIGHT, transform: `translateY(${start}px)` }}
              >
                <EventRow event={event} />
              </div>
            )
          );
        })}
      </div>
    </ScrollRegion>
  );
}

const EventRow = memo(function EventRow({ event }: { event: LiveEvent }) {
  return (
    <div className="event">
      <StatusIcon status={event.status} size={17} />
      <span className="event-title">
        <strong>{SERVICE_LABELS[event.service]}</strong> {STATUS_META[event.status].label}
      </span>
      <span className="event-time">{formatTime(event.timestamp)}</span>
      <span className="event-message" title={event.message}>
        {event.message}
      </span>
      <span className="event-latency">{formatLatency(event.latencyMs)}</span>
    </div>
  );
});
