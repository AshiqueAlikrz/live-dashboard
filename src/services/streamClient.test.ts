import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeTransport } from '../test/fakeTransport';
import { CONNECTION } from '../utils/config';
import { backoffDelay } from '../utils/helpers';
import { createStreamClient } from './streamClient';

function setup() {
  const fake = createFakeTransport();
  const onMessage = vi.fn();
  const client = createStreamClient({ transport: fake.transport, onMessage, random: () => 1 });
  client.start();
  return { ...fake, client, onMessage, status: () => client.connection.get().status };
}

beforeEach(() => {
  vi.useFakeTimers();
});

describe('stream client', () => {
  it('goes from connecting to live', () => {
    const { current, status } = setup();
    expect(status()).toBe('connecting');
    current().onOpen();
    expect(status()).toBe('live');
  });

  it('reconnects with growing delays, then stops and waits for the user', () => {
    const { current, connections, status, client } = setup();
    const delays: number[] = [];
    for (let attempt = 1; attempt <= CONNECTION.maxAttempts; attempt += 1) {
      current().onClose();
      const { retryAt } = client.connection.get();
      const delay = (retryAt ?? 0) - Date.now();
      delays.push(delay);
      vi.advanceTimersByTime(delay);
    }
    expect(delays).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);

    current().onClose();
    expect(status()).toBe('error');
    const { length } = connections;
    vi.advanceTimersByTime(3_600_000);
    expect(connections).toHaveLength(length);

    client.retryNow();
    current().onOpen();
    expect(status()).toBe('live');
  });

  it('keeps backing off when a server accepts and immediately closes connections', () => {
    const { current, client } = setup();
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      current().onOpen();
      current().onClose();
      expect(client.connection.get().attempt).toBe(attempt);
      vi.advanceTimersByTime(CONNECTION.baseDelayMs * 2 ** (attempt - 1));
    }
  });

  it('starts over with short delays after a stable connection', () => {
    const { current, client } = setup();
    current().onClose();
    vi.advanceTimersByTime(1000);
    current().onOpen();
    vi.advanceTimersByTime(CONNECTION.stableAfterMs);
    current().onClose();
    expect(client.connection.get().attempt).toBe(1);
  });

  it('treats a silent connection as dropped, but not one that sends messages', () => {
    const { current, status } = setup();
    current().onOpen();
    for (let i = 0; i < 5; i += 1) {
      vi.advanceTimersByTime(CONNECTION.staleAfterMs - 1000);
      current().onMessage('{"type":"heartbeat"}');
    }
    expect(status()).toBe('live');
    vi.advanceTimersByTime(CONNECTION.staleAfterMs);
    expect(status()).toBe('reconnecting');
  });

  it('gives up on a connection that never opens', () => {
    const { status, connections } = setup();
    vi.advanceTimersByTime(CONNECTION.connectTimeoutMs);
    expect(status()).toBe('reconnecting');
    expect(connections[0]?.isClosed).toBe(true);
  });

  it('ignores callbacks from connections that were already replaced', () => {
    const { connections, client, onMessage } = setup();
    connections[0]?.onClose();
    client.retryNow();
    connections[1]?.onOpen();
    connections[0]?.onMessage('late');
    connections[0]?.onClose();
    expect(onMessage).not.toHaveBeenCalled();
    expect(client.connection.get().status).toBe('live');
  });

  it('does not open extra connections when retry is pressed repeatedly', () => {
    const { current, connections, client } = setup();
    current().onClose();
    for (let i = 0; i < 10; i += 1) client.retryNow();
    expect(connections).toHaveLength(2);
  });

  it('leaves no timers or connections behind when stopped', () => {
    const { current, client, connections } = setup();
    current().onOpen();
    client.stop();
    expect(vi.getTimerCount()).toBe(0);
    expect(connections.every(({ isClosed }) => isClosed)).toBe(true);
  });

  it('survives a transport that throws', () => {
    const client = createStreamClient({
      transport: () => {
        throw new Error('blocked');
      },
      onMessage: vi.fn(),
    });
    client.start();
    expect(client.connection.get().status).toBe('reconnecting');
    client.stop();
  });
});

describe('backoffDelay', () => {
  it('adds jitter between half and all of the delay', () => {
    expect(backoffDelay(3, 1000, 30_000, () => 0)).toBe(2000);
    expect(backoffDelay(3, 1000, 30_000, () => 1)).toBe(4000);
  });
});
