import type { ConnectionState } from '../types/stream';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

const integerFormat = new Intl.NumberFormat('en');
const decimalFormat = new Intl.NumberFormat('en', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

export const formatInteger = (value: number) => integerFormat.format(Math.round(value));
export const formatRate = (value: number) =>
  value >= 100 ? formatInteger(value) : decimalFormat.format(value);
export const formatLatency = (value: number | null) =>
  value === null ? '–' : `${formatInteger(value)} ms`;
export const formatTime = (timeMs: number) => timeFormat.format(timeMs);

export function canRetry({ status, retryAt }: ConnectionState): boolean {
  return status === 'error' || retryAt !== null;
}

export function backoffDelay(
  attempt: number,
  baseMs: number,
  maxMs: number,
  random: () => number,
): number {
  const ceiling = Math.min(maxMs, baseMs * 2 ** (attempt - 1));
  return Math.round(ceiling / 2 + (random() * ceiling) / 2);
}
