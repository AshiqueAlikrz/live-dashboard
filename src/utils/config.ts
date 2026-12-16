import type { Filters, StreamSettings } from '../types/stream';

export const MAX_MESSAGE_CHARS = 4096;
export const MAX_TEXT_CHARS = 300;
export const MAX_LATENCY_MS = 600_000;

export const INBOX_CAPACITY = 2000;
export const WORKER_CAPACITY = 2000;
export const WORKER_SEND_INTERVAL_MS = 50;
export const RECENT_IDS_PER_GENERATION = 5000;
export const HISTORY_SECONDS = 900;
export const RATE_SECONDS = 5;

export const UPDATE_INTERVALS_MS = [100, 250, 500, 1000] as const;
export const BUFFER_SIZES = [500, 1000, 5000] as const;

export const DEFAULT_SETTINGS: StreamSettings = { updateIntervalMs: 250, bufferSize: 1000 };
export const DEFAULT_FILTERS: Filters = { windowSeconds: 60, service: 'all', status: 'all' };

export const SIMULATOR = {
  tickMs: 50,
  historyEventsPerSecond: 10,
} as const;

export const CONNECTION = {
  connectTimeoutMs: 10_000,
  staleAfterMs: 10_000,
  stableAfterMs: 5_000,
  baseDelayMs: 1_000,
  maxDelayMs: 30_000,
  maxAttempts: 8,
} as const;
