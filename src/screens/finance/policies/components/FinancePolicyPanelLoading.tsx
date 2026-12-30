'use client';

import { Box, Drawer, Stack, Button, Dialog } from '@mui/material';

import FinancePolicySkeleton from './FinancePolicySkeleton';

export default function FinancePolicyPanelLoading({
  onClose,
  dialog = false,
}: {
  onClose: () => void;
  dialog?: boolean;
}) {
  const content = (
    <Stack spacing={2} sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button onClick={onClose}>Close</Button>
      </Box>
      <FinancePolicySkeleton label="Loading policy" />
    </Stack>
  );

  return dialog ? (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-label="Loading policy">
      {content}
    </Dialog>
  ) : (
    <Drawer
      anchor="right"
      open
      onClose={onClose}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-label': 'Loading policy',
          sx: { width: { xs: '100%', sm: 'min(760px, 96vw)' } },
        },
      }}
    >
      {content}
    </Drawer>
  );
}
