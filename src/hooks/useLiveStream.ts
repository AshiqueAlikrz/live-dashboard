import { useEffect, useState } from 'react';
import { createLiveStream, type LiveStream } from '../services/liveStream';
import type { StreamSource } from '../services/source';

export function useLiveStream({ transport, simulator }: StreamSource): LiveStream {
  const [stream] = useState(() => createLiveStream(transport, simulator?.createHistory));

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
