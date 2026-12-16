import type { ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';

interface PanelProps {
  title: string;
  className?: string;
  children: ReactNode;
}

export function Panel({ title, className = '', children }: PanelProps) {
  return (
    <section className={`panel ${className}`} aria-label={title}>
      <ErrorBoundary
        fallbackRender={({ resetErrorBoundary }) => (
          <div className="placeholder" role="alert">
            <p>This panel stopped working. The rest of the dashboard is still live.</p>
            <button type="button" className="button" onClick={resetErrorBoundary}>
              Reload panel
            </button>
          </div>
        )}
      >
        {children}
      </ErrorBoundary>
    </section>
  );
}
