import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';

interface ButtonProps extends Omit<ComponentProps<'button'>, 'type' | 'className'> {
  icon?: LucideIcon;
  isPrimary?: boolean;
}

export function Button({ icon: Icon, isPrimary = false, children, ...props }: ButtonProps) {
  return (
    <button type="button" className={isPrimary ? 'button button-primary' : 'button'} {...props}>
      {Icon && <Icon size={15} aria-hidden="true" />}
      {children}
    </button>
  );
}
