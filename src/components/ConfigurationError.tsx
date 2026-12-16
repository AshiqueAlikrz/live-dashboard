import { FullPageError } from './ui/FullPageError';

export function ConfigurationError() {
  return (
    <FullPageError title="The live feed is not configured correctly">
      <p>
        VITE_STREAM_URL must be a wss:// address without credentials or query parameters. Plain
        ws:// is accepted only for localhost.
      </p>
    </FullPageError>
  );
}
