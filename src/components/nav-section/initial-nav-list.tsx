import type { ReactNode } from 'react';

import { useContext } from 'react';
import Skeleton from '@mui/material/Skeleton';

import { NavLi, NavUl } from './styles';
import { NavigationPending } from './navigation-pending';

// Keep the nav and its scroll container mounted at their final dimensions.
export function InitialNavList({ children, singleItem }: { children: ReactNode; singleItem: boolean }) {
  const pending = useContext(NavigationPending) && !singleItem;
  return (
    <NavUl aria-busy={pending} sx={{ flex: '1 1 auto', gap: 'var(--nav-item-gap)' }}>
      {pending
        ? [1, 2, 3, 4, 5].map((row) => (
            <NavLi
              key={row}
              aria-hidden
              sx={{ height: 'var(--nav-item-root-height)', justifyContent: 'center', px: 1 }}
            >
              <Skeleton animation={false} variant="rounded" height={20} />
            </NavLi>
          ))
        : children}
    </NavUl>
  );
}
