'use client';

import type { ReactNode } from 'react';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, Stack, Button } from '@mui/material';
import CustomTooltip from 'src/components/custom-tooltip';

import type { StudentSetupView } from './student-setup-view';

export default function StudentSetupAssignmentToolbar({
  view,
  title,
  showAssignmentActions,
  busy,
  unavailable = false,
  automaticCount,
  automaticLoading = false,
  automaticDisabledReason,
  manualCount,
  manualEditing,
  autoPending = false,
  changedCount,
  onAuto,
  onManual,
  onSave,
  onCancel,
  locks,
}: {
  view: Extract<StudentSetupView, 'division' | 'gr-number' | 'roll-number'>;
  title: string;
  showAssignmentActions: boolean;
  busy: boolean;
  unavailable?: boolean;
  automaticCount: number;
  automaticLoading?: boolean;
  automaticDisabledReason?: string;
  manualCount: number;
  manualEditing: boolean;
  autoPending?: boolean;
  changedCount: number;
  onAuto: () => void;
  onManual: () => void;
  onSave: () => void;
  onCancel: () => void;
  locks?: ReactNode;
}) {
  const autoDisabled = busy || unavailable || !automaticCount;
  const autoButton = (
    <Button
      size="small"
      variant="contained"
      startIcon={<Iconify icon="mdi:auto-fix" width={18} />}
      onClick={onAuto}
      loading={automaticLoading}
      disabled={autoDisabled}
    >
      Auto
    </Button>
  );

  return (
    <Box
      role="region"
      aria-label={`${title} controls`}
      tabIndex={0}
      sx={{ minWidth: 0, overflowX: 'auto' }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="flex-end"
        spacing={1}
        sx={{ minWidth: 'max-content' }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{ flexShrink: 0, '& .MuiButton-root': { whiteSpace: 'nowrap', flexShrink: 0 } }}
        >
          {view === 'division' && !manualEditing ? (
            <>
              <Button
                size="small"
                variant="outlined"
                onClick={onAuto}
                disabled={busy || unavailable || !automaticCount}
              >
                Assign
              </Button>
              <Button
                size="small"
                variant="contained"
                startIcon={<Iconify icon="mdi:content-save-outline" width={18} />}
                disabled
              >
                Save
              </Button>
            </>
          ) : manualEditing || autoPending ? (
            <>
              <Button
                size="small"
                variant="contained"
                startIcon={<Iconify icon="mdi:content-save-outline" width={18} />}
                onClick={onSave}
                loading={busy}
                disabled={unavailable || (!autoPending && !changedCount)}
              >
                Save
              </Button>
              <Button
                size="small"
                variant="outlined"
                onClick={onCancel}
                disabled={busy}
                startIcon={<Iconify icon="mdi:close" width={18} />}
              >
                {autoPending ? 'Cancel' : 'Cancel Editing'}
              </Button>
            </>
          ) : showAssignmentActions ? (
            <>
              {autoDisabled && automaticDisabledReason ? (
                <CustomTooltip title={automaticDisabledReason} placement="right" describeChild>
                  <Box
                    component="span"
                    tabIndex={0}
                    aria-label="Auto availability"
                    sx={{ display: 'inline-flex', '& button': { pointerEvents: 'none' } }}
                  >
                    {autoButton}
                  </Box>
                </CustomTooltip>
              ) : (
                autoButton
              )}
              <Button
                size="small"
                variant="outlined"
                startIcon={<Iconify icon={GlobalIcons.edit} width={18} />}
                onClick={onManual}
                disabled={busy || unavailable || !manualCount}
              >
                Manual
              </Button>
            </>
          ) : null}
          {locks}
        </Stack>
      </Stack>
    </Box>
  );
}
