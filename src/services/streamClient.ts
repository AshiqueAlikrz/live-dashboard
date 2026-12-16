import type { ConnectionState, Transport } from '../types/stream';
import { CONNECTION } from '../utils/config';
import { backoffDelay, canRetry } from '../utils/helpers';
import { createStore, type ReadableStore } from './store';

export interface StreamClient {
  connection: ReadableStore<ConnectionState>;
  start: () => void;
  stop: () => void;
  retryNow: () => void;
}

interface StreamClientOptions {
  transport: Transport;
  onMessage: (raw: unknown) => void;
  onDropped?: (count: number) => void;
  random?: () => number;
}

const INITIAL_STATE: ConnectionState = { status: 'connecting', attempt: 0, retryAt: null };

export function createStreamClient({
  transport,
  onMessage,
  onDropped,
  random = Math.random,
}: StreamClientOptions): StreamClient {
  const connection = createStore<ConnectionState>(INITIAL_STATE);
  let isRunning = false;
  let attempt = 0;
  let session = 0;
  let disconnect: (() => void) | null = null;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const after = (delayMs: number, callback: () => void) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      callback();
    }, delayMs);
    timers.add(timer);
  };

  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers.clear();
  };

  const closeSession = () => {
    session += 1;
    clearTimers();
    const close = disconnect;
    disconnect = null;
    close?.();
  };

  const handleFailure = () => {
    closeSession();
    attempt += 1;
    if (attempt > CONNECTION.maxAttempts) {
      connection.set({ status: 'error', attempt, retryAt: null });
      return;
    }
    const delay = backoffDelay(attempt, CONNECTION.baseDelayMs, CONNECTION.maxDelayMs, random);
    connection.set({ status: 'reconnecting', attempt, retryAt: Date.now() + delay });
    after(delay, open);
  };

  const watchForSilence = (getLastMessageAt: () => number) => {
    const remaining = getLastMessageAt() + CONNECTION.staleAfterMs - Date.now();
    if (remaining <= 0) handleFailure();
    else after(remaining, () => watchForSilence(getLastMessageAt));
  };

  function open() {
    closeSession();
    // A replaced connection can still fire callbacks. Its session number no longer matches.
    const currentSession = session;
    const isCurrent = () => currentSession === session;
    let lastMessageAt = 0;

    connection.set({
      status: attempt === 0 ? 'connecting' : 'reconnecting',
      attempt,
      retryAt: null,
    });
    after(CONNECTION.connectTimeoutMs, handleFailure);

    try {
      const close = transport({
        onOpen: () => {
          if (!isCurrent()) return;
          clearTimers();
          lastMessageAt = Date.now();
          connection.set({ status: 'live', attempt, retryAt: null });
          after(CONNECTION.stableAfterMs, () => {
            attempt = 0;
          });
          watchForSilence(() => lastMessageAt);
        },
        onMessage: (raw) => {
          if (!isCurrent()) return;
          lastMessageAt = Date.now();
          onMessage(raw);
        },
        onDropped: (count) => {
          if (isCurrent()) onDropped?.(count);
        },
        onClose: () => {
          if (isCurrent()) handleFailure();
        },
      });
      if (isCurrent()) disconnect = close;
      else close();
    } catch {
      if (isCurrent()) handleFailure();
    }
  }

  return {
    connection,
    start: () => {
      if (isRunning) return;
      isRunning = true;
      attempt = 0;
      open();
    },
    stop: () => {
      isRunning = false;
      closeSession();
    },
    retryNow: () => {
      const current = connection.get();
      if (!isRunning || !canRetry(current)) return;
      if (current.status === 'error') attempt = 0;
      open();
    },
  };
}
