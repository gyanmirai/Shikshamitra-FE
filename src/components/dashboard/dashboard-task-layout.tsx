import type { ReactNode } from 'react';

import { Scrollbar } from 'src/components/scrollbar';
import { Box, Paper, Stack, Typography } from '@mui/material';

export const dashboardTaskPanelSx = {
  display: 'flex',
  flexDirection: 'column',
  flex: '1 1 auto',
  minWidth: 0,
  minHeight: 0,
  overflow: { xs: 'visible', md: 'hidden' },
} as const;

export const dashboardTaskTableSx = {
  flex: { xs: '0 0 480px', md: '1 1 0' },
  minWidth: 0,
  minHeight: { xs: 480, md: 0 },
  boxShadow: 'none',
} as const;

export function DashboardTabContent({
  tasks,
  label,
  children,
}: {
  tasks: boolean;
  label: string;
  children: ReactNode;
}) {
  if (!tasks)
    return (
      <Scrollbar ariaLabel={label} sx={{ flex: '1 1 0', minHeight: 0 }}>
        {children}
      </Scrollbar>
    );

  return (
    <Box
      sx={{
        ...dashboardTaskPanelSx,
        flex: '1 1 0',
        overflowY: { xs: 'auto', md: 'hidden' },
        overflowX: 'hidden',
      }}
    >
      {children}
    </Box>
  );
}

export function DashboardTaskLayout({
  queues,
  queueLabel = 'Task queues',
  children,
}: {
  queues: ReactNode;
  queueLabel?: string;
  children: ReactNode;
}) {
  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      gap={1.5}
      sx={{
        ...dashboardTaskPanelSx,
        flex: { xs: '0 0 auto', md: '1 1 auto' },
        flexDirection: { xs: 'column', md: 'row' },
      }}
    >
      <Paper
        variant="outlined"
        sx={{
          ...dashboardTaskPanelSx,
          flex: { xs: '0 0 auto', md: '0 0 260px', lg: '0 0 300px' },
          borderRadius: 2,
        }}
      >
        <Typography component="h2" variant="subtitle1" sx={{ px: 1.5, pt: 1.5, pb: 0.5 }}>
          Task queues
        </Typography>
        <Scrollbar
          ariaLabel={queueLabel}
          sx={{ flex: 1, minHeight: 0, maxHeight: { xs: 280, md: 'none' }, p: 1 }}
        >
          {queues}
        </Scrollbar>
      </Paper>
      <Paper
        variant="outlined"
        sx={{ ...dashboardTaskPanelSx, flex: { xs: '0 0 auto', md: '1 1 auto' }, borderRadius: 2 }}
      >
        {children}
      </Paper>
    </Stack>
  );
}
