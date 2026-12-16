import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

interface PlaceholderProps {
  icon?: LucideIcon;
  isBusy?: boolean;
  role?: 'alert';
  children: ReactNode;
}

export function Placeholder({ icon: Icon, isBusy = false, role, children }: PlaceholderProps) {
  return (
    <div className="placeholder" role={role}>
      {Icon && <Icon size={22} className={isBusy ? 'spin' : ''} aria-hidden="true" />}
      {children}
    </div>
  );
}
