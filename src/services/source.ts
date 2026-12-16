import type { Transport } from '../types/stream';
import { createSimulator, type Simulator } from './simulator';
import { createWebSocketTransport, isValidStreamUrl } from './webSocketTransport';

export interface StreamSource {
  readonly transport: Transport;
  readonly simulator: Simulator | null;
}

export function createSource(streamUrl: string | undefined): StreamSource | null {
  const url = streamUrl?.trim();
  if (!url) {
    const simulator = createSimulator();
    return { transport: simulator.transport, simulator };
  }
  if (!isValidStreamUrl(url)) return null;
  return { transport: createWebSocketTransport(url), simulator: null };
}
