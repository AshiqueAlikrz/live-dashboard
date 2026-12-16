import { expect, it } from 'vitest';
import { createSource } from './source';

it('uses the simulator when no URL is configured', () => {
  expect(createSource(undefined)?.simulator).not.toBeNull();
  expect(createSource('  ')?.simulator).not.toBeNull();
});

it.each(['wss://stream.example.com/events', 'ws://localhost:8080/events', 'ws://127.0.0.1:8080'])(
  'accepts %s',
  (url) => {
    expect(createSource(url)?.simulator).toBeNull();
  },
);

it.each([
  'https://example.com',
  'ws://stream.example.com/events',
  'ws://localhost.example.com',
  'javascript:alert(1)',
  'not a url',
  'wss://user:secret@example.com',
  'wss://example.com?token=secret',
])('refuses %s', (url) => {
  expect(createSource(url)).toBeNull();
});
