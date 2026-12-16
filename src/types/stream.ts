import type { Bucket } from '../utils/buckets';
import type { EventStatus, LiveEvent, Service } from './event';

export interface TransportHandlers {
  onOpen: () => void;
  onMessage: (raw: unknown) => void;
  onDropped: (count: number) => void;
  onClose: () => void;
}

export type Transport = (handlers: TransportHandlers) => () => void;

export type ConnectionStatus = 'connecting' | 'live' | 'reconnecting' | 'error';
export type DisplayStatus = ConnectionStatus | 'paused';

export interface ConnectionState {
  readonly status: ConnectionStatus;
  readonly attempt: number;
  readonly retryAt: number | null;
}

export interface DataSnapshot {
  readonly now: number;
  readonly startedAt: number;
  readonly accepted: number;
  readonly events: readonly LiveEvent[];
  readonly buckets: readonly Bucket[];
}

export interface StreamHealth {
  readonly accepted: number;
  readonly rejected: number;
  readonly duplicates: number;
  readonly dropped: number;
}

export interface StreamSettings {
  readonly updateIntervalMs: number;
  readonly bufferSize: number;
}

export type WindowSeconds = 60 | 300 | 900;

export interface Filters {
  readonly windowSeconds: WindowSeconds;
  readonly service: Service | 'all';
  readonly status: EventStatus | 'all';
}
