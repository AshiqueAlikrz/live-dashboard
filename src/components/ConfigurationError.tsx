import { CircleX } from 'lucide-react';

export function ConfigurationError() {
  return (
    <div className="placeholder full-page" role="alert">
      <CircleX size={26} className="status-error" aria-hidden="true" />
      <h1>The live feed is not configured correctly</h1>
      <p>
        VITE_STREAM_URL must be a ws:// or wss:// address without credentials or query parameters.
      </p>
    </div>
  );
}
