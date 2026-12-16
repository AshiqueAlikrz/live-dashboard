import type { ComponentProps } from 'react';

interface ScrollRegionProps extends Omit<ComponentProps<'div'>, 'role' | 'tabIndex'> {
  label: string;
}

export function ScrollRegion({ label, ...props }: ScrollRegionProps) {
  return <div role="region" aria-label={label} tabIndex={0} {...props} />;
}
