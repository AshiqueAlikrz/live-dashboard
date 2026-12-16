import { MAX_MESSAGE_CHARS, WORKER_CAPACITY, WORKER_SEND_INTERVAL_MS } from '../utils/config';
import { createRingBuffer } from '../utils/ringBuffer';

export type WorkerEvent =
  | { readonly type: 'open' }
  | { readonly type: 'close' }
  | { readonly type: 'messages'; readonly messages: readonly string[]; readonly dropped: number };

const waiting = createRingBuffer<string>(WORKER_CAPACITY);
let dropped = 0;

function send(event: WorkerEvent): void {
  self.postMessage(event);
}

function sendWaiting(): void {
  const messages = waiting.drain();
  if (messages.length === 0) return;
  send({ type: 'messages', messages, dropped });
  dropped = 0;
}

function toBoundedText(data: unknown): string {
  return typeof data === 'string' && data.length <= MAX_MESSAGE_CHARS ? data : '';
}

self.onmessage = ({ data: url }: MessageEvent<string>) => {
  const socket = new WebSocket(url);
  const timer = setInterval(sendWaiting, WORKER_SEND_INTERVAL_MS);
  socket.onopen = () => send({ type: 'open' });
  socket.onmessage = (event: MessageEvent<unknown>) => {
    if (waiting.push(toBoundedText(event.data))) dropped += 1;
  };
  socket.onclose = () => {
    clearInterval(timer);
    sendWaiting();
    send({ type: 'close' });
  };
};
