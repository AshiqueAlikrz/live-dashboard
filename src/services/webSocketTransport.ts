import type { Transport } from '../types/stream';
import type { WorkerEvent } from './socketWorker';

const LOCAL_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]']);

export function isValidStreamUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    (url.protocol === 'wss:' || (url.protocol === 'ws:' && LOCAL_HOSTS.has(url.hostname))) &&
    url.username === '' &&
    url.password === '' &&
    url.search === ''
  );
}

export function createWebSocketTransport(url: string): Transport {
  return ({ onOpen, onMessage, onDropped, onClose }) => {
    const worker = new Worker(new URL('./socketWorker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<WorkerEvent>) => {
      switch (data.type) {
        case 'open':
          onOpen();
          break;
        case 'messages':
          data.messages.forEach(onMessage);
          if (data.dropped > 0) onDropped(data.dropped);
          break;
        case 'close':
          onClose();
          break;
      }
    };
    worker.onerror = (event) => {
      event.preventDefault();
      onClose();
    };
    worker.postMessage(url);
    return () => {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
    };
  };
}
