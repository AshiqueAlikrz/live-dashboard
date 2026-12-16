import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { Profiler } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createFakeTransport, eventJson } from './test/fakeTransport';
import { CONNECTION, DEFAULT_SETTINGS } from './utils/config';

function setup() {
  const { transport, current } = createFakeTransport();
  const onRender = vi.fn();
  render(
    <Profiler id="app" onRender={onRender}>
      <App source={{ transport, simulator: null }} />
    </Profiler>,
  );
  const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
  const send = (...messages: string[]) => {
    act(() => messages.forEach((message) => current().onMessage(message)));
    advance(DEFAULT_SETTINGS.updateIntervalMs);
  };
  return { current, advance, send, onRender, open: () => act(() => current().onOpen()) };
}

const kpi = (name: string) => screen.getByRole('group', { name });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const rows = () => screen.queryAllByRole('listitem').filter((item) => item.ariaPosInSet !== null);

beforeEach(() => {
  vi.useFakeTimers({ now: 1_700_000_000_000 });
});

describe('dashboard', () => {
  it('shows loading, then an empty feed, then live data', () => {
    const { open, send } = setup();
    expect(screen.getAllByText(/Connecting to the live feed/)).toHaveLength(2);
    open();
    expect(screen.getByRole('status')).toHaveTextContent('Live');
    expect(screen.getAllByText(/Waiting for the first event/)).toHaveLength(2);

    send(eventJson(), eventJson({ status: 'error', latencyMs: 300 }));
    expect(kpi('Total events')).toHaveTextContent('2');
    expect(kpi('Average latency')).toHaveTextContent('200 ms');
    expect(kpi('Error')).toHaveTextContent('50.0% of events');
  });

  it('renders streamed markup as plain text', () => {
    const { open, send } = setup();
    open();
    const message = '<img src=x onerror=alert(1)><script>alert(1)</script>';
    send(eventJson({ message }));
    const feed = screen.getByRole('region', { name: 'Event feed' });
    expect(within(feed).getByText(message)).toBeInTheDocument();
    expect(feed.querySelector('img, script')).toBeNull();
  });

  it('applies filters to every widget, including while paused', () => {
    const { open, send } = setup();
    open();
    send(eventJson(), eventJson({ service: 'auth' }), eventJson({ service: 'auth' }));
    click('Pause');
    send(eventJson({ service: 'auth' }));
    expect(screen.getByRole('status')).toHaveTextContent('Paused');
    expect(screen.getByText(/1 new/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Service'), { target: { value: 'auth' } });
    expect(kpi('Total events')).toHaveTextContent('2');
    expect(rows()).toHaveLength(2);

    click('Resume');
    expect(kpi('Total events')).toHaveTextContent('3');
    expect(rows()).toHaveLength(3);
  });

  it('changes the time window', () => {
    const { open, send, advance, current } = setup();
    open();
    send(eventJson());
    for (let i = 0; i < 10; i += 1) {
      advance(9000);
      act(() => current().onMessage('{"type":"heartbeat"}'));
    }
    send(eventJson());
    expect(kpi('Total events')).toHaveTextContent('1last 1 min');
    click('5 min');
    expect(kpi('Total events')).toHaveTextContent('2last 5 min');
  });

  it('explains an empty result', () => {
    const { open, send } = setup();
    open();
    send(eventJson());
    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'error' } });
    expect(screen.getByText('No events match these filters.')).toBeInTheDocument();
  });

  it('shows dropped connections, the final error, and recovers on request', () => {
    const { open, current, advance } = setup();
    open();
    act(() => current().onClose());
    expect(screen.getByRole('status')).toHaveTextContent('Reconnecting');
    expect(screen.getByText(/attempt 1 of 8/)).toBeInTheDocument();

    for (let i = 0; i < CONNECTION.maxAttempts; i += 1) {
      advance(CONNECTION.maxDelayMs);
      act(() => current().onClose());
    }
    expect(screen.getByRole('status')).toHaveTextContent('Connection failed');
    click('Retry now');
    open();
    expect(screen.getByRole('status')).toHaveTextContent('Live');
  });

  it('shows a correct countdown straight away, however long the page was open', () => {
    const { open, current, advance } = setup();
    open();
    for (let i = 0; i < 20; i += 1) {
      advance(9000);
      act(() => current().onMessage('{"type":"heartbeat"}'));
    }
    act(() => current().onClose());
    expect(screen.getByText(/retrying in 1 s/)).toBeInTheDocument();
  });

  it('returns to the newest events when a filter changes after scrolling', () => {
    const { open, send } = setup();
    open();
    send(...Array.from({ length: 50 }, () => eventJson()));
    const feed = screen.getByRole('region', { name: 'Event feed' });
    feed.scrollTop = 600;
    fireEvent.scroll(feed);
    expect(screen.getByRole('button', { name: 'Back to latest' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Service'), { target: { value: 'api' } });
    expect(screen.queryByRole('button', { name: 'Back to latest' })).toBeNull();
    expect(rows()[0]?.ariaPosInSet).toBe('1');
  });

  it('never hides a failed connection behind the paused state', () => {
    const { open, current, advance } = setup();
    open();
    click('Pause');
    for (let i = 0; i <= CONNECTION.maxAttempts; i += 1) {
      act(() => current().onClose());
      advance(CONNECTION.maxDelayMs);
    }
    expect(screen.getByRole('status')).toHaveTextContent('Connection failed');
  });

  it('commits once per update and mounts few rows, whatever the load', () => {
    const { open, send, onRender } = setup();
    open();
    send(eventJson());
    onRender.mockClear();
    send(...Array.from({ length: 1000 }, () => eventJson()));
    expect(onRender.mock.calls.length).toBeLessThanOrEqual(2);
    expect(kpi('Total events')).toHaveTextContent('1,001');
    expect(rows().length).toBeLessThan(25);
  });
});
