import { SERVICES, STATUSES, type EventStatus, type LiveEvent, type Service } from '../types/event';
import { HISTORY_SECONDS } from './config';

export interface Bucket {
  readonly second: number;
  readonly counts: readonly number[];
  readonly latencySums: readonly number[];
  readonly latencyPeaks: readonly number[];
}

interface DraftBucket {
  second: number;
  counts: number[];
  latencySums: number[];
  latencyPeaks: number[];
}

const CELL_COUNT = SERVICES.length * STATUSES.length;

// Each bucket is a flat list with one cell for every service and status pair.
export function cellIndex(service: Service, status: EventStatus): number {
  return SERVICES.indexOf(service) * STATUSES.length + STATUSES.indexOf(status);
}

function createDraft(second: number): DraftBucket {
  return {
    second,
    counts: new Array<number>(CELL_COUNT).fill(0),
    latencySums: new Array<number>(CELL_COUNT).fill(0),
    latencyPeaks: new Array<number>(CELL_COUNT).fill(0),
  };
}

function cloneBucket(bucket: Bucket): DraftBucket {
  return {
    second: bucket.second,
    counts: [...bucket.counts],
    latencySums: [...bucket.latencySums],
    latencyPeaks: [...bucket.latencyPeaks],
  };
}

export function toSecond(timeMs: number): number {
  return Math.floor(timeMs / 1000);
}

export function addToBuckets(
  buckets: readonly Bucket[],
  events: readonly LiveEvent[],
  now: number,
): readonly Bucket[] {
  const next: Bucket[] = [...buckets];
  const last = next.at(-1);
  let draft = last ? cloneBucket(last) : null;
  if (draft) next[next.length - 1] = draft;

  for (const event of events) {
    // Arrival time, because timestamps from the stream cannot be trusted.
    const second = Math.max(toSecond(event.receivedAt), draft?.second ?? 0);
    if (!draft || draft.second !== second) {
      draft = createDraft(second);
      next.push(draft);
    }
    const cell = cellIndex(event.service, event.status);
    draft.counts[cell] = (draft.counts[cell] ?? 0) + 1;
    draft.latencySums[cell] = (draft.latencySums[cell] ?? 0) + event.latencyMs;
    draft.latencyPeaks[cell] = Math.max(draft.latencyPeaks[cell] ?? 0, event.latencyMs);
  }

  const oldestKept = toSecond(now) - HISTORY_SECONDS;
  return next.filter(({ second }) => second > oldestKept).slice(-HISTORY_SECONDS);
}
