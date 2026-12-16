import type { Transport, TransportHandlers } from '../types/stream';

export function createFakeTransport() {
  const connections: Array<TransportHandlers & { isClosed: boolean }> = [];
  const transport: Transport = (handlers) => {
    const connection = { ...handlers, isClosed: false };
    connections.push(connection);
    return () => {
      connection.isClosed = true;
    };
  };
  return {
    transport,
    connections,
    current: () => {
      const connection = connections.at(-1);
      if (!connection) throw new Error('Nothing has connected yet');
      return connection;
    },
  };
}

let nextId = 0;

export function eventJson(overrides: Record<string, unknown> = {}): string {
  nextId += 1;
  return JSON.stringify({
    type: 'event',
    id: `evt-${nextId}`,
    timestamp: Date.now(),
    service: 'api',
    status: 'ok',
    latencyMs: 100,
    message: 'Request completed',
    ...overrides,
  });
}
