import type { ReactNode } from 'react';

import { Box, Typography } from '@mui/material';

/** The one number a region leads with, followed by the words that make it meaningful. */
export function Figure({ value, children }: { value: ReactNode; children?: ReactNode }) {
  return (
    <Box sx={{ gap: 1.5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', rowGap: 0.5 }}>
      <Typography component="p" variant="h3" sx={{ letterSpacing: '-0.025em' }}>
        {value}
      </Typography>
      {children && (
        <Typography component="p" variant="body2" color="text.secondary" sx={{ flex: '1 1 160px' }}>
          {children}
        </Typography>
      )}
    </Box>
  );
}
