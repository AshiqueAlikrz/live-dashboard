import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ConfigurationError } from './components/ConfigurationError';
import { createSource } from './services/source';

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element');

const streamUrl: unknown = import.meta.env.VITE_STREAM_URL;
const source = createSource(typeof streamUrl === 'string' ? streamUrl : undefined);

createRoot(rootElement).render(
  <StrictMode>{source ? <App source={source} /> : <ConfigurationError />}</StrictMode>,
);
