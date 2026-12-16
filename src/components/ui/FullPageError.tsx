import type { ReactNode } from 'react';
import { StatusIcon } from './StatusIcon';

interface FullPageErrorProps {
  title: string;
  children: ReactNode;
}

export function FullPageError({ title, children }: FullPageErrorProps) {
  return (
    <div className="placeholder full-page" role="alert">
      <StatusIcon status="error" size={26} />
      <h1>{title}</h1>
      {children}
    </div>
  );
}
