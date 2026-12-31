'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button, Drawer, Typography } from '@mui/material';
import { FinanceSetupEmbeddingProvider } from 'src/screens/finance/setup/embedding/FinanceSetupEmbeddingProvider';

import { StudentSetupLoadingFields } from './student-setup-loading';

const FeeStructureManager = dynamic(() => import('src/screens/finance/settings/FeeStructure'), {
  loading: () => <StudentSetupLoadingFields label="Loading fee structure settings" />,
});

export default function StudentFeeStructureSettingsDrawer({ onClose }: { onClose: () => void }) {
  const [editorOpen, setEditorOpen] = useState(false);

  return (
    <Drawer
      anchor="right"
      open
      onClose={editorOpen ? undefined : onClose}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-label': 'Fee Structure Settings',
          sx: { width: { xs: '100%', md: 'min(1200px, 95vw)' }, maxWidth: '100%' },
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1.5}
        sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}
      >
        <Button
          size="small"
          variant="outlined"
          color="inherit"
          disabled={editorOpen}
          startIcon={<Iconify icon={GlobalIcons.back} width={18} />}
          onClick={onClose}
        >
          Back to fee assignment
        </Button>
        <Typography variant="subtitle1">Fee Structure Settings</Typography>
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', p: 2 }}>
        <FinanceSetupEmbeddingProvider onEditorOpenChange={setEditorOpen}>
          <FeeStructureManager />
        </FinanceSetupEmbeddingProvider>
      </Box>
    </Drawer>
  );
}
