import { SERVICES, type EventPayload, type EventStatus, type Service } from '../types/event';
import type { Transport, TransportHandlers } from '../types/stream';
import { HISTORY_SECONDS, SIMULATOR } from '../utils/config';
import { createStore, type ReadableStore } from './store';

export interface SimulatorState {
  readonly eventsPerSecond: number;
  readonly isOffline: boolean;
}

export interface Simulator {
  transport: Transport;
  createHistory: () => EventPayload[];
  state: ReadableStore<SimulatorState>;
  setRate: (eventsPerSecond: number) => void;
  setOffline: (isOffline: boolean) => void;
  dropConnection: () => void;
  sendBurst: () => void;
}

const CONNECT_DELAY_MS = 500;
const HEARTBEAT_MS = 2000;
const MAX_CATCH_UP_MS = 1000;
const BURST_SIZE = 20_000;
const MALFORMED_SHARE = 0.005;

const BASE_LATENCY_MS: Readonly<Record<Service, number>> = {
  api: 80,
  auth: 45,
  payments: 180,
  search: 120,
  notifications: 60,
};

const MESSAGES: Readonly<Record<EventStatus, readonly string[]>> = {
  ok: ['Request completed', 'Health check passed', 'Cache refreshed', 'Job finished'],
  warning: ['Slow response from upstream', 'Retry succeeded', 'Queue depth above target'],
  error: ['Upstream timed out', 'Connection refused', 'Request failed with status 503'],
};

const MALFORMED_MESSAGES = [
  '{"type":"event","id":"truncated',
  'not json',
  '{"type":"event","id":"evt-1","service":"unknown","status":"ok"}',
  '{"type":"event","id":"evt-2","timestamp":"today","service":"api","status":"ok","latencyMs":10,"message":"x"}',
  '[]',
] as const;

function pick<T>(items: readonly [T, ...T[]] | readonly T[]): T {
  const item = items[Math.floor(Math.random() * items.length)];
  if (item === undefined) throw new Error('Cannot pick from an empty list');
  return item;
}

function pickStatus(isIncident: boolean): EventStatus {
  const roll = Math.random();
  if (roll < (isIncident ? 0.3 : 0.02)) return 'error';
  if (roll < (isIncident ? 0.55 : 0.08)) return 'warning';
  return 'ok';
}

function createEvent(sequence: number, now: number): EventPayload {
  const service = pick(SERVICES);
  const isIncident = service === 'payments' && Math.floor(now / 15_000) % 4 === 3;
  const status = pickStatus(isIncident);
  const wave = 1 + 0.25 * Math.sin(now / 9_000);
  const slowdown = { ok: 1, warning: 2.5, error: 5 }[status];
  const latencyMs = BASE_LATENCY_MS[service] * wave * slowdown * (0.7 + Math.random() * 0.6);
  return {
    id: `evt-${now.toString(36)}-${sequence.toString(36)}`,
    timestamp: now,
    service,
    status,
    latencyMs: Math.round(latencyMs),
    message: pick(MESSAGES[status]),
  };
}

function createMessage(sequence: number): string {
  if (Math.random() < MALFORMED_SHARE) return pick(MALFORMED_MESSAGES);
  return JSON.stringify({ type: 'event', ...createEvent(sequence, Date.now()) });
}

export function createSimulator(): Simulator {
  const state = createStore<SimulatorState>({ eventsPerSecond: 50, isOffline: false });
  let activeHandlers: TransportHandlers | null = null;
  let sequence = 0;

  const emit = (count: number) => {
    for (let sent = 0; sent < count; sent += 1) {
      sequence += 1;
      activeHandlers?.onMessage(createMessage(sequence));
    }
  };

  const createHistory = () => {
    const count = HISTORY_SECONDS * SIMULATOR.historyEventsPerSecond;
    const spacingMs = 1000 / SIMULATOR.historyEventsPerSecond;
    const now = Date.now();
    return Array.from({ length: count }, (_, index) => {
      sequence += 1;
      return createEvent(sequence, now - (count - 1 - index) * spacingMs);
    });
  };

  const dropConnection = () => activeHandlers?.onClose();

  const transport: Transport = (handlers) => {
    let isOpen = false;
    let lastTick = Date.now();
    let lastHeartbeat = lastTick;
    let pendingEvents = 0;

    const openTimer = setTimeout(() => {
      if (state.get().isOffline) {
        handlers.onClose();
        return;
      }
      isOpen = true;
      lastTick = Date.now();
      activeHandlers = handlers;
      handlers.onOpen();
    }, CONNECT_DELAY_MS);

    const ticker = new Worker(new URL('./tickWorker.ts', import.meta.url), { type: 'module' });
    ticker.onmessage = () => {
      if (!isOpen) return;
      const now = Date.now();
      const elapsedMs = Math.min(now - lastTick, MAX_CATCH_UP_MS);
      lastTick = now;
      pendingEvents += (state.get().eventsPerSecond * elapsedMs) / 1000;
      const count = Math.floor(pendingEvents);
      pendingEvents -= count;
      emit(count);
      if (isOpen && now - lastHeartbeat >= HEARTBEAT_MS) {
        lastHeartbeat = now;
        handlers.onMessage('{"type":"heartbeat"}');
      }
    };

    return () => {
      isOpen = false;
      clearTimeout(openTimer);
      ticker.terminate();
      if (activeHandlers === handlers) activeHandlers = null;
    };
  };

  return {
    transport,
    createHistory,
    state,
    setRate: (eventsPerSecond) => state.set({ ...state.get(), eventsPerSecond }),
    setOffline: (isOffline) => {
      state.set({ ...state.get(), isOffline });
      if (isOffline) dropConnection();
    },
    dropConnection,
    sendBurst: () => emit(BURST_SIZE),
  };
}
