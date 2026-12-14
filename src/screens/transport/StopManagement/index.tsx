'use client';

import type { RootState } from 'src/redux/store';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Card, Button, Typography } from '@mui/material';
import { transportPaths } from 'src/constants/transport-menu';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import StopManagementTable from './Components/StopManagementTable';
import { StopEditorDrawer } from './AddStopComponents/stop-editor-drawer';

import type { IStopData } from './Components/type';

function StopsWorkspace({ mediumId }: { mediumId?: string }) {
  const [form, setForm] = useState<{ stop: IStopData | null }>();

  return (
    <Box
      sx={{
        height: 1,
        minHeight: 0,
        minWidth: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <CustomBreadcrumbs
        heading="Stops"
        description="Manage shared pickup and drop stops."
        links={[{ name: 'Transport', href: transportPaths.dashboard }, { name: 'Stops' }]}
        action={
          mediumId && (
            <Button
              variant="contained"
              size="small"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              onClick={() => setForm({ stop: null })}
            >
              Add stop
            </Button>
          )
        }
      />

      {mediumId ? (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            minWidth: 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <StopManagementTable onEdit={(stop) => setForm({ stop })} />
        </Box>
      ) : (
        <Card role="status" sx={{ mt: 1, p: { xs: 2, sm: 3 } }}>
          <Typography variant="body2" color="text.secondary">
            Select an academic medium to manage stops.
          </Typography>
        </Card>
      )}

      {form && (
        <StopEditorDrawer stop={form.stop} googleSearch onClose={() => setForm(undefined)} />
      )}
    </Box>
  );
}

export default function StopManagement() {
  const mediumId = useSelector((state: RootState) => state.globalState.currentMedium?.id);
  return <StopsWorkspace key={mediumId} mediumId={mediumId} />;
}
