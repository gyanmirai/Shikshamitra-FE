import type { ReactNode } from 'react';

import { Stack } from '@mui/material';
import { Scrollbar } from 'src/components/scrollbar';

export function ReportConfigurationBody({
  children,
  spacing = 2.5,
}: {
  children: ReactNode;
  spacing?: number;
}) {
  return (
    <Scrollbar ariaLabel="Report settings" sx={{ flex: '1 1 0' }}>
      <Stack spacing={spacing} useFlexGap sx={{ p: { xs: 2, lg: 3 } }}>
        {children}
      </Stack>
    </Scrollbar>
  );
}

export function ReportConfigurationFooter({ children }: { children: ReactNode }) {
  return (
    <Stack
      component="footer"
      direction="row"
      gap={1}
      flexWrap="wrap"
      justifyContent="flex-end"
      sx={{
        flexShrink: 0,
        px: { xs: 2, lg: 3 },
        py: 1.5,
        borderTop: '1px solid',
        borderColor: 'divider',
      }}
    >
      {children}
    </Stack>
  );
}
