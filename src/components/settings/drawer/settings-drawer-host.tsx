'use client';

import LinearProgress from '@mui/material/LinearProgress';
import { lazy, useState, Suspense, useEffect } from 'react';

import { useSettingsContext } from '../context/use-settings-context';

const SettingsDrawer = lazy(() =>
  import('./settings-drawer').then((module) => ({ default: module.SettingsDrawer }))
);

export function SettingsDrawerHost() {
  const { openDrawer } = useSettingsContext();
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    if (openDrawer) setOpened(true);
  }, [openDrawer]);

  if (!openDrawer && !opened) return null;

  return (
    <Suspense
      fallback={openDrawer ? (
        <LinearProgress
          aria-label="Loading settings"
          sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 'modal' }}
        />
      ) : null}
    >
      <SettingsDrawer />
    </Suspense>
  );
}
