import type { Transport } from '../types/stream';

export function isValidStreamUrl(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    (url.protocol === 'wss:' || url.protocol === 'ws:') &&
    url.username === '' &&
    url.password === '' &&
    url.search === ''
  );
}

export function createWebSocketTransport(url: string): Transport {
  return ({ onOpen, onMessage, onClose }) => {
    const socket = new WebSocket(url);
    socket.onopen = onOpen;
    socket.onmessage = (event: MessageEvent<unknown>) => onMessage(event.data);
    socket.onclose = onClose;
    return () => {
      socket.onopen = () => socket.close();
      socket.onmessage = null;
      socket.onclose = null;
      if (socket.readyState !== WebSocket.CONNECTING) socket.close();
    };
  };
}
