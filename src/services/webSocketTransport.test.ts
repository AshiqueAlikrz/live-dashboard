import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MAX_MESSAGE_CHARS, WORKER_CAPACITY, WORKER_SEND_INTERVAL_MS } from '../utils/config';
import type { WorkerEvent } from './socketWorker';
import { createWebSocketTransport } from './webSocketTransport';

const URL_UNDER_TEST = 'wss://stream.example.com/events';

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
});

afterEach(() => {
  self.onmessage = null;
  vi.unstubAllGlobals();
});

it('relays worker events and shuts the worker down', () => {
  const worker = {
    onmessage: null as ((event: { data: WorkerEvent }) => void) | null,
    postMessage: vi.fn(),
    terminate: vi.fn(),
  };
  vi.stubGlobal(
    'Worker',
    vi.fn(function FakeWorker() {
      return worker;
    }),
  );
  const handlers = { onOpen: vi.fn(), onMessage: vi.fn(), onDropped: vi.fn(), onClose: vi.fn() };
  const disconnect = createWebSocketTransport(URL_UNDER_TEST)(handlers);
  expect(worker.postMessage).toHaveBeenCalledWith(URL_UNDER_TEST);

  worker.onmessage?.({ data: { type: 'open' } });
  worker.onmessage?.({ data: { type: 'messages', messages: ['a', 'b'], dropped: 3 } });
  worker.onmessage?.({ data: { type: 'close' } });
  expect(handlers.onOpen).toHaveBeenCalledOnce();
  expect(handlers.onMessage.mock.calls.map(([raw]) => raw)).toEqual(['a', 'b']);
  expect(handlers.onDropped).toHaveBeenCalledWith(3);
  expect(handlers.onClose).toHaveBeenCalledOnce();

  disconnect();
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(worker.onmessage).toBeNull();
});

it('groups socket messages, bounds them, and delivers the rest before closing', async () => {
  const socket = {
    onopen: vi.fn<() => void>(),
    onmessage: vi.fn<(event: { data: unknown }) => void>(),
    onclose: vi.fn<() => void>(),
  };
  vi.stubGlobal(
    'WebSocket',
    vi.fn(function FakeSocket() {
      return socket;
    }),
  );
  const sent: WorkerEvent[] = [];
  vi.spyOn(self, 'postMessage').mockImplementation((event: WorkerEvent) => {
    sent.push(event);
  });
  await import('./socketWorker');
  self.onmessage?.(new MessageEvent('message', { data: URL_UNDER_TEST }));

  socket.onopen();
  socket.onmessage({ data: 'first' });
  socket.onmessage({ data: new ArrayBuffer(8) });
  socket.onmessage({ data: 'x'.repeat(MAX_MESSAGE_CHARS + 1) });
  vi.advanceTimersByTime(WORKER_SEND_INTERVAL_MS * 3);
  expect(sent).toEqual([
    { type: 'open' },
    { type: 'messages', messages: ['first', '', ''], dropped: 0 },
  ]);

  for (let i = 0; i < WORKER_CAPACITY + 5; i += 1) socket.onmessage({ data: 'm' });
  socket.onclose();
  expect(sent[2]).toMatchObject({ type: 'messages', dropped: 5 });
  expect(sent[3]).toEqual({ type: 'close' });
  expect(vi.getTimerCount()).toBe(0);
});
