import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createFakeTransport } from '../test/fakeTransport';
import { DEFAULT_FILTERS, HISTORY_SECONDS } from '../utils/config';
import { selectKpis, selectLatency } from '../utils/selectors';
import { createLiveStream } from './liveStream';
import { createSimulator } from './simulator';

beforeEach(() => {
  vi.useFakeTimers({ now: 1_700_000_000_000 });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([60, 300, 900] as const)('fills the %i second chart without gaps on load', (seconds) => {
  const { createHistory } = createSimulator();
  const stream = createLiveStream(createFakeTransport().transport, createHistory);
  const filters = { ...DEFAULT_FILTERS, windowSeconds: seconds };
  const snapshot = stream.snapshot.get();
  expect(selectLatency(snapshot, filters).every(({ hasData }) => hasData)).toBe(true);
  expect(selectKpis(snapshot, filters).perSecond).toBe(10);
  expect(snapshot.buckets.length).toBeLessThanOrEqual(HISTORY_SECONDS);
});

it('keeps sending while the timers of a hidden tab are stopped', () => {
  const ticker = { onmessage: () => {}, terminate: vi.fn() };
  vi.stubGlobal(
    'Worker',
    vi.fn(function FakeWorker() {
      return ticker;
    }),
  );
  const handlers = { onOpen: vi.fn(), onMessage: vi.fn(), onDropped: vi.fn(), onClose: vi.fn() };
  const disconnect = createSimulator().transport(handlers);
  vi.advanceTimersByTime(500);
  expect(handlers.onOpen).toHaveBeenCalledOnce();

  for (let tick = 0; tick < 200; tick += 1) {
    vi.setSystemTime(Date.now() + 50);
    ticker.onmessage();
  }
  expect(handlers.onMessage.mock.calls.length).toBeGreaterThanOrEqual(500);

  disconnect();
  expect(ticker.terminate).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});
