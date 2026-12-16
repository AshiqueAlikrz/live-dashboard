import { describe, expect, it } from 'vitest';
import type { LiveEvent } from '../types/event';
import type { DataSnapshot } from '../types/stream';
import { addToBuckets, type Bucket } from './buckets';
import { DEFAULT_FILTERS, HISTORY_SECONDS } from './config';
import { createRecentIds } from './recentIds';
import { createRingBuffer } from './ringBuffer';
import { filterEvents, selectKpis, selectLatency } from './selectors';

const NOW = 2_000_000_500;

function event(secondsAgo: number, overrides: Partial<LiveEvent> = {}): LiveEvent {
  return {
    seq: 1,
    id: 'e',
    timestamp: NOW,
    receivedAt: NOW - secondsAgo * 1000,
    service: 'api',
    status: 'ok',
    latencyMs: 100,
    message: 'm',
    ...overrides,
  };
}

function snapshotOf(events: LiveEvent[]): DataSnapshot {
  return {
    now: NOW,
    startedAt: NOW - 600_000,
    accepted: events.length,
    events,
    buckets: addToBuckets([], events, NOW),
  };
}

describe('selectKpis', () => {
  const snapshot = snapshotOf([
    event(120, { latencyMs: 900 }),
    event(3, { status: 'error', latencyMs: 400 }),
    event(2, { service: 'auth', latencyMs: 200 }),
    event(1),
    event(0),
  ]);

  it('counts only events inside the time window', () => {
    const { total, averageLatencyMs, byStatus } = selectKpis(snapshot, DEFAULT_FILTERS);
    expect({ total, averageLatencyMs, byStatus }).toEqual({
      total: 4,
      averageLatencyMs: 200,
      byStatus: { ok: 3, warning: 0, error: 1 },
    });
    expect(selectKpis(snapshot, { ...DEFAULT_FILTERS, windowSeconds: 300 }).total).toBe(5);
  });

  it('applies the service and status filters to every figure', () => {
    expect(selectKpis(snapshot, { ...DEFAULT_FILTERS, service: 'auth' }).total).toBe(1);
    const errors = selectKpis(snapshot, { ...DEFAULT_FILTERS, status: 'error' });
    expect(errors.total).toBe(1);
    expect(errors.byStatus).toEqual({ ok: 0, warning: 0, error: 1 });
  });

  it('measures the rate over the last complete seconds', () => {
    expect(selectKpis(snapshot, DEFAULT_FILTERS).perSecond).toBeCloseTo(3 / 5);
    expect(selectKpis({ ...snapshot, now: NOW + 60_000 }, DEFAULT_FILTERS).perSecond).toBe(0);
  });

  it('has no average without events', () => {
    expect(selectKpis(snapshotOf([]), DEFAULT_FILTERS).averageLatencyMs).toBeNull();
  });
});

describe('selectLatency', () => {
  it.each([
    [60, 60],
    [300, 150],
    [900, 180],
  ] as const)('covers a %i second window with %i points', (windowSeconds, count) => {
    expect(selectLatency(snapshotOf([]), { ...DEFAULT_FILTERS, windowSeconds })).toHaveLength(
      count,
    );
  });

  it('distinguishes an outage from events hidden by a filter', () => {
    const snapshot = snapshotOf([event(1), event(0, { latencyMs: 50 }), event(0)]);
    const last = selectLatency(snapshot, DEFAULT_FILTERS).at(-1);
    expect(last).toMatchObject({ average: 75, peak: 100, count: 2, hasData: true });

    const filtered = selectLatency(snapshot, { ...DEFAULT_FILTERS, status: 'error' });
    expect(filtered.at(-1)).toMatchObject({ average: null, hasData: true });
    expect(filtered.at(-5)).toMatchObject({ average: null, hasData: false });
  });
});

describe('filterEvents', () => {
  it('combines the window, service and status', () => {
    const events = [event(1), event(1, { status: 'error' }), event(90, { status: 'error' })];
    const filters = { ...DEFAULT_FILTERS, status: 'error' as const };
    expect(filterEvents(events, filters, NOW)).toEqual([events[1]]);
  });
});

describe('bounded memory', () => {
  it('never keeps more than the history length in buckets', () => {
    let buckets: readonly Bucket[] = [];
    for (let second = 0; second < HISTORY_SECONDS * 2; second += 1) {
      const now = NOW + second * 1000;
      buckets = addToBuckets(buckets, [event(0, { receivedAt: now })], now);
    }
    expect(buckets).toHaveLength(HISTORY_SECONDS);
  });

  it('does not modify buckets that were already published', () => {
    const published = addToBuckets([], [event(0)], NOW);
    const copy = structuredClone(published);
    addToBuckets(published, [event(0)], NOW);
    expect(published).toEqual(copy);
  });

  it('forgets old ids but always remembers the most recent ones', () => {
    const ids = createRecentIds(3);
    ['a', 'b', 'c', 'd'].forEach(ids.add);
    expect(ids.add('b')).toBe(false);
    ['e', 'f', 'g'].forEach(ids.add);
    expect(ids.add('d')).toBe(false);
    expect(ids.add('a')).toBe(true);
  });

  it('overwrites the oldest items in a full ring buffer', () => {
    const buffer = createRingBuffer<number>(3);
    expect([1, 2, 3, 4, 5].map(buffer.push)).toEqual([false, false, false, true, true]);
    expect(buffer.toArray()).toEqual([3, 4, 5]);
    buffer.resize(2);
    expect(buffer.toArray()).toEqual([4, 5]);
    buffer.resize(4);
    [6, 7, 8].forEach(buffer.push);
    expect(buffer.drain()).toEqual([5, 6, 7, 8]);
    expect(buffer.toArray()).toEqual([]);
  });
});
