import { describe, expect, it } from 'vitest';
import { eventJson } from '../test/fakeTransport';
import { MAX_MESSAGE_CHARS, MAX_TEXT_CHARS } from './config';
import { parseMessage, sanitizeText } from './validate';

describe('parseMessage', () => {
  it('accepts a valid event and keeps only known fields', () => {
    const result = parseMessage(eventJson({ id: 'a1', timestamp: 5, html: '<b>', admin: true }));
    expect(result).toEqual({
      kind: 'event',
      payload: {
        id: 'a1',
        timestamp: 5,
        service: 'api',
        status: 'ok',
        latencyMs: 100,
        message: 'Request completed',
      },
    });
  });

  it('recognizes heartbeats', () => {
    expect(parseMessage('{"type":"heartbeat"}')).toEqual({ kind: 'heartbeat' });
  });

  it.each([
    ['binary data', new ArrayBuffer(8)],
    ['undefined', undefined],
    ['an empty string', ''],
    ['truncated JSON', '{"type":"event"'],
    ['null', 'null'],
    ['an array', '[]'],
    ['an unknown type', '{"type":"command"}'],
    ['an oversized message', eventJson({ message: 'x'.repeat(MAX_MESSAGE_CHARS) })],
  ])('rejects %s', (_name, raw) => {
    expect(parseMessage(raw)).toEqual({ kind: 'invalid' });
  });

  it.each([
    { id: '' },
    { id: 'a b' },
    { id: 7 },
    { timestamp: 'today' },
    { timestamp: -1 },
    { timestamp: 1e300 },
    { service: 'unknown' },
    { service: ['api'] },
    { status: 'toString' },
    { latencyMs: -1 },
    { latencyMs: null },
    { latencyMs: '10' },
    { latencyMs: 1e9 },
    { message: {} },
    { message: '\u0000​' },
  ])('rejects an event with %j', (fields) => {
    expect(parseMessage(eventJson(fields))).toEqual({ kind: 'invalid' });
  });
});

describe('sanitizeText', () => {
  it('removes control, zero-width and text-direction characters', () => {
    expect(sanitizeText(' a\u0000b\nc‮d​e ')).toBe('a b c d e');
  });

  it('limits the length', () => {
    expect(sanitizeText('x'.repeat(1000))).toHaveLength(MAX_TEXT_CHARS);
  });
});
