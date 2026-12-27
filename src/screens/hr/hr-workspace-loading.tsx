'use client';

import { Box, Stack, Typography, LinearProgress } from '@mui/material';

// Only public route information is available until the school session is verified.
export function HRSessionLoading() {
  return (
    <Stack spacing={1.5} role="status" aria-busy sx={{ px: 3, py: 4 }}>
      <Typography variant="subtitle1">Checking HR access</Typography>
      <LinearProgress aria-label="Checking HR access" />
    </Stack>
  );
}

export default function HRWorkspaceLoading({ heading = 'HR Workspace' }: { heading?: string }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <LinearProgress aria-label={`Loading ${heading}`} sx={{ mx: 1 }} />
    </Box>
  );
}
