import { SERVICES, STATUSES, type EventStatus, type LiveEvent } from '../types/event';
import type { DataSnapshot, Filters, WindowSeconds } from '../types/stream';
import { cellIndex, toSecond, type Bucket } from './buckets';
import { RATE_SECONDS } from './config';
import { clamp } from './helpers';

export interface Kpis {
  readonly total: number;
  readonly perSecond: number;
  readonly averageLatencyMs: number | null;
  readonly byStatus: Readonly<Record<EventStatus, number>>;
}

export interface LatencyPoint {
  readonly second: number;
  readonly average: number | null;
  readonly peak: number | null;
  readonly count: number;
  readonly hasData: boolean;
}

const SECONDS_PER_POINT: Readonly<Record<WindowSeconds, number>> = { 60: 1, 300: 2, 900: 5 };

function selectCells(filters: Filters, status: EventStatus | 'all' = filters.status): number[] {
  const services = filters.service === 'all' ? SERVICES : [filters.service];
  const statuses = status === 'all' ? STATUSES : [status];
  return services.flatMap((service) => statuses.map((item) => cellIndex(service, item)));
}

function sumCells(values: readonly number[], cells: readonly number[]): number {
  let sum = 0;
  for (const cell of cells) sum += values[cell] ?? 0;
  return sum;
}

function bucketsInWindow(snapshot: DataSnapshot, windowSeconds: number): readonly Bucket[] {
  const oldest = toSecond(snapshot.now) - windowSeconds;
  return snapshot.buckets.filter(({ second }) => second > oldest);
}

export function selectKpis(snapshot: DataSnapshot, filters: Filters): Kpis {
  const cells = selectCells(filters);
  const buckets = bucketsInWindow(snapshot, filters.windowSeconds);
  const currentSecond = toSecond(snapshot.now);

  let total = 0;
  let latencySum = 0;
  let recent = 0;
  for (const bucket of buckets) {
    const count = sumCells(bucket.counts, cells);
    total += count;
    latencySum += sumCells(bucket.latencySums, cells);
    if (bucket.second >= currentSecond - RATE_SECONDS && bucket.second < currentSecond) {
      recent += count;
    }
  }

  const countStatus = (status: EventStatus) => {
    if (filters.status !== 'all' && filters.status !== status) return 0;
    const statusCells = selectCells(filters, status);
    return buckets.reduce((sum, bucket) => sum + sumCells(bucket.counts, statusCells), 0);
  };

  const elapsedSeconds = currentSecond - toSecond(snapshot.startedAt);
  return {
    total,
    perSecond: recent / clamp(elapsedSeconds, 1, RATE_SECONDS),
    averageLatencyMs: total === 0 ? null : latencySum / total,
    byStatus: {
      ok: countStatus('ok'),
      warning: countStatus('warning'),
      error: countStatus('error'),
    },
  };
}

export function selectLatency(snapshot: DataSnapshot, filters: Filters): LatencyPoint[] {
  const step = SECONDS_PER_POINT[filters.windowSeconds];
  const cells = selectCells(filters);
  const lastStart = Math.floor(toSecond(snapshot.now) / step) * step;
  const pointCount = filters.windowSeconds / step;
  const firstStart = lastStart - (pointCount - 1) * step;

  const points = Array.from({ length: pointCount }, () => ({ count: 0, sum: 0, peak: 0, all: 0 }));
  for (const bucket of snapshot.buckets) {
    const point = points[Math.floor((bucket.second - firstStart) / step)];
    if (!point) continue;
    point.count += sumCells(bucket.counts, cells);
    point.sum += sumCells(bucket.latencySums, cells);
    for (const cell of cells) point.peak = Math.max(point.peak, bucket.latencyPeaks[cell] ?? 0);
    for (const count of bucket.counts) point.all += count;
  }

  return points.map(({ count, sum, peak, all }, index) => ({
    second: firstStart + index * step,
    average: count === 0 ? null : sum / count,
    peak: count === 0 ? null : peak,
    count,
    hasData: all > 0,
  }));
}

export function filterEvents(
  events: readonly LiveEvent[],
  filters: Filters,
  now: number,
): readonly LiveEvent[] {
  const oldest = (toSecond(now) - filters.windowSeconds + 1) * 1000;
  return events.filter(
    (event) =>
      event.receivedAt >= oldest &&
      (filters.service === 'all' || event.service === filters.service) &&
      (filters.status === 'all' || event.status === filters.status),
  );
}
