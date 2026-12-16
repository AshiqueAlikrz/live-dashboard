import { expect, it } from 'vitest';
import { createSource } from './source';

it('uses the simulator when no URL is configured', () => {
  expect(createSource(undefined)?.simulator).not.toBeNull();
  expect(createSource('  ')?.simulator).not.toBeNull();
});

it('accepts plain WebSocket URLs', () => {
  expect(createSource('wss://stream.example.com/events')?.simulator).toBeNull();
});

it.each([
  'https://example.com',
  'javascript:alert(1)',
  'not a url',
  'wss://user:secret@example.com',
  'wss://example.com?token=secret',
])('refuses %s', (url) => {
  expect(createSource(url)).toBeNull();
});
