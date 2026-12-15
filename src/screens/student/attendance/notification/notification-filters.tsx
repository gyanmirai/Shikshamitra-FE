import type { ReactNode } from 'react';

import { Stack } from '@mui/material';

export function StudentNotificationFilters({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack role="region" aria-label={label} direction={{ xs: 'column', sm: 'row' }} flexWrap="wrap" gap={1}
      sx={{ p: 1, flexShrink: 0, bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
      {children}
    </Stack>
  );
}

export const notificationFilterFieldSx = {
  width: { xs: 1, sm: 248 },
  maxWidth: 1,
  minWidth: 0,
};
