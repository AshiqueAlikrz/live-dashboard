import { useEffect, useState } from 'react';
import { createLiveStream, type LiveStream } from '../services/liveStream';
import type { Transport } from '../types/stream';

export function useLiveStream(transport: Transport): LiveStream {
  const [stream] = useState(() => createLiveStream(transport));

  useEffect(() => {
    stream.start();
    window.addEventListener('online', stream.retryNow);
    return () => {
      window.removeEventListener('online', stream.retryNow);
      stream.stop();
    };
  }, [stream]);

  return stream;
}
