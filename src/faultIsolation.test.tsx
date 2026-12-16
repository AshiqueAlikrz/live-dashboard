import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { App } from './App';
import type * as Selectors from './utils/selectors';
import { createFakeTransport, eventJson } from './test/fakeTransport';
import { DEFAULT_SETTINGS } from './utils/config';

const faults = vi.hoisted(() => ({ kpis: false, plot: false }));

vi.mock('./utils/selectors', async (importOriginal) => {
  const original = await importOriginal<typeof Selectors>();
  return {
    ...original,
    selectKpis: (...args: Parameters<typeof original.selectKpis>) => {
      if (faults.kpis) throw new Error('Broken figures');
      return original.selectKpis(...args);
    },
  };
});

vi.mock('./components/LatencyPlot', () => ({
  get LatencyPlot() {
    if (faults.plot) throw new Error('Chart file did not load');
    return () => <p>Chart drawn</p>;
  },
}));

async function setup() {
  const { transport, current } = createFakeTransport();
  render(<App source={{ transport, simulator: null }} />);
  await act(async () => {
    current().onOpen();
    current().onMessage(eventJson());
    await vi.advanceTimersByTimeAsync(DEFAULT_SETTINGS.updateIntervalMs);
  });
}

const reloadPanel = () =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Reload panel' }));
    await vi.advanceTimersByTimeAsync(0);
  });

beforeEach(() => {
  vi.useFakeTimers({ now: 1_700_000_000_000 });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  faults.kpis = false;
  faults.plot = false;
});

it('keeps the rest of the page when the key figures fail, and recovers', async () => {
  faults.kpis = true;
  await setup();
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Event feed' })).toBeInTheDocument();

  faults.kpis = false;
  await reloadPanel();
  expect(screen.getByRole('group', { name: 'Total events' })).toHaveTextContent('1');
});

it('loads the chart again when its file failed the first time', async () => {
  faults.plot = true;
  await setup();
  expect(screen.getByRole('alert')).toBeInTheDocument();

  faults.plot = false;
  await reloadPanel();
  expect(screen.getByText('Chart drawn')).toBeInTheDocument();
});
