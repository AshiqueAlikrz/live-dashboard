import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

vi.mock('../components/LatencyPlot', () => ({ LatencyPlot: () => null }));

Object.defineProperties(HTMLElement.prototype, {
  clientHeight: { configurable: true, value: 420 },
  clientWidth: { configurable: true, value: 400 },
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
