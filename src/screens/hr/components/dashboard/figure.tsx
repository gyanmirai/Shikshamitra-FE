import type { ReactNode } from 'react';

import { Box, Typography } from '@mui/material';

/** The one number a region leads with, followed by the words that make it meaningful. */
export function Figure({ value, children }: { value: ReactNode; children?: ReactNode }) {
  return (
    <Box
      sx={{ rowGap: 0.25, columnGap: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'baseline' }}
    >
      <Typography component="p" variant="h3">
        {value}
      </Typography>
      {children && (
        <Typography component="p" variant="body2" color="text.secondary">
          {children}
        </Typography>
      )}
    </Box>
  );
}
