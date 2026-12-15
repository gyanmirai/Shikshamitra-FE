import type { ReactNode } from 'react';

export function CustomBreadcrumbs({ heading, action }: { heading: ReactNode; action?: ReactNode }) {
  return (
    <header>
      <h1>{heading}</h1>
      {action}
    </header>
  );
}
