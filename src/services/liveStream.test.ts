import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeTransport, eventJson } from '../test/fakeTransport';
import { DEFAULT_SETTINGS, INBOX_CAPACITY } from '../utils/config';
import { createLiveStream } from './liveStream';

const UPDATE = DEFAULT_SETTINGS.updateIntervalMs;

function setup() {
  const { transport, current } = createFakeTransport();
  const stream = createLiveStream(transport);
  stream.start();
  current().onOpen();
  const send = (count: number, overrides?: Record<string, unknown>) => {
    for (let i = 0; i < count; i += 1) current().onMessage(eventJson(overrides));
  };
  return { stream, current, send };
}

beforeEach(() => {
  vi.useFakeTimers({ now: 1_700_000_000_000 });
});

describe('live stream', () => {
  it('publishes one update for many messages', () => {
    const { stream, send } = setup();
    const listener = vi.fn();
    stream.snapshot.subscribe(listener);
    send(500);
    expect(listener).not.toHaveBeenCalled();
    vi.advanceTimersByTime(UPDATE);
    expect(listener).toHaveBeenCalledOnce();
    expect(stream.snapshot.get().accepted).toBe(500);
    expect(stream.snapshot.get().events[0]?.seq).toBe(500);
  });

  it('drops the oldest waiting messages when flooded', () => {
    const { stream, send } = setup();
    send(INBOX_CAPACITY + 3000);
    vi.advanceTimersByTime(UPDATE);
    expect(stream.health.get()).toMatchObject({
      accepted: INBOX_CAPACITY,
      rejected: 0,
      dropped: 3000,
    });
    expect(stream.snapshot.get().events).toHaveLength(DEFAULT_SETTINGS.bufferSize);
  });

  it('counts malformed messages and carries on', () => {
    const { stream, send, current } = setup();
    current().onMessage('{broken');
    current().onMessage(new ArrayBuffer(4));
    send(1);
    vi.advanceTimersByTime(UPDATE);
    expect(stream.health.get()).toMatchObject({ accepted: 1, rejected: 2, dropped: 0 });
  });

  it('freezes the view while paused and catches up on resume', () => {
    const { stream, send } = setup();
    send(10);
    vi.advanceTimersByTime(UPDATE);
    const frozen = stream.snapshot.get();

    stream.pause();
    send(20);
    vi.advanceTimersByTime(5000);
    expect(stream.snapshot.get()).toBe(frozen);
    expect(stream.health.get().accepted).toBe(30);

    send(5);
    stream.resume();
    expect(stream.snapshot.get().accepted).toBe(35);
    expect(stream.snapshot.get().events).toHaveLength(35);
  });

  it('moves the clock forward without events, so the window keeps sliding', () => {
    const { stream } = setup();
    const before = stream.snapshot.get().now;
    vi.advanceTimersByTime(3000);
    expect(stream.snapshot.get().now).toBeGreaterThanOrEqual(before + 2000);
  });

  it('counts an event once when the server sends it again', () => {
    const { stream, send } = setup();
    send(2, { id: 'same' });
    vi.advanceTimersByTime(UPDATE);
    send(1, { id: 'same' });
    send(1, { id: 'other' });
    vi.advanceTimersByTime(UPDATE);
    expect(stream.snapshot.get().accepted).toBe(2);
    expect(stream.health.get().duplicates).toBe(2);
  });

  it('keeps processing when a background tab stops its timers', () => {
    const { stream, send } = setup();
    for (let second = 0; second < 60; second += 1) {
      vi.setSystemTime(Date.now() + 1000);
      send(100);
    }
    vi.advanceTimersByTime(UPDATE);
    expect(stream.health.get()).toMatchObject({ accepted: 6000, dropped: 0 });
  });

  it('applies new settings while running', () => {
    const { stream, send } = setup();
    stream.configure({ bufferSize: 500, updateIntervalMs: 1000 });
    send(800);
    vi.advanceTimersByTime(900);
    expect(stream.snapshot.get().accepted).toBe(0);
    vi.advanceTimersByTime(100);
    expect(stream.snapshot.get().events).toHaveLength(500);
  });

  it('keeps its data through a reconnect and can be restarted', () => {
    const { stream, send, current } = setup();
    send(5);
    vi.advanceTimersByTime(UPDATE);
    current().onClose();
    vi.advanceTimersByTime(1000);
    current().onOpen();
    send(5);
    vi.advanceTimersByTime(UPDATE);
    expect(stream.snapshot.get().accepted).toBe(10);

    stream.stop();
    expect(vi.getTimerCount()).toBe(0);
    stream.start();
    expect(stream.connection.get().status).toBe('connecting');
    stream.stop();
  });
});
