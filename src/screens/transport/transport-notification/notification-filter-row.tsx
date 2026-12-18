import type { ReactNode } from 'react';
import type { CardProps } from '@mui/material/Card';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';

export default function NotificationFilterRow({
  children,
  action,
  'aria-label': label = 'Notification filters',
  sx = [],
}: {
  children: ReactNode;
  action?: ReactNode;
  'aria-label'?: string;
  sx?: CardProps['sx'];
}) {
  return (
    <Card
      component="section"
      aria-label={label}
      sx={[
        {
          boxShadow: 'var(--shadows-4)',
          p: 1,
          mb: 1,
          flexShrink: 0,
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'stretch', sm: 'center' },
          gap: 1,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box sx={{ display: 'flex', flex: { sm: 1 }, minWidth: 0, flexWrap: 'wrap', gap: 1 }}>
        {children}
      </Box>
      {action && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', flexShrink: 0 }}>{action}</Box>
      )}
    </Card>
  );
}
