import type { ReactNode } from 'react';
import { ErrorBoundary, type FallbackProps } from 'react-error-boundary';
import { Button } from './Button';
import { Placeholder } from './Placeholder';

function PanelError({ resetErrorBoundary }: FallbackProps) {
  return (
    <Placeholder role="alert">
      <p>This panel stopped working. The rest of the dashboard is still live.</p>
      <Button onClick={resetErrorBoundary}>Reload panel</Button>
    </Placeholder>
  );
}

export function PanelBoundary({ children }: { children: ReactNode }) {
  return <ErrorBoundary FallbackComponent={PanelError}>{children}</ErrorBoundary>;
}

interface PanelProps {
  title: string;
  children: ReactNode;
}

export function Panel({ title, children }: PanelProps) {
  return (
    <section className="panel" aria-label={title}>
      <PanelBoundary>{children}</PanelBoundary>
    </section>
  );
}

export function PanelHeader({ title, children }: PanelProps) {
  return (
    <header className="panel-header">
      <h2>{title}</h2>
      {children}
    </header>
  );
}
