import { useId } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CancelButton from 'src/components/cancel-button';
import { FormSectionCard } from 'src/components/form-section-card';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import {
  Box,
  Stack,
  Drawer,
  Button,
  Tooltip,
  Typography,
  IconButton,
  LinearProgress,
} from '@mui/material';

import AllocationStatusBadge from '../common/AllocationStatusBadge';
import { getSeatingPlanPrimaryAction } from './seating-plan-actions';

import type { SeatingPlanListRow } from '../../types';

interface Props {
  row: SeatingPlanListRow | null;
  canOpenPlan: boolean;
  onClose: () => void;
  onPrimaryAction: (row: SeatingPlanListRow) => void;
}

export default function SeatingPlanPreviewDrawer({
  row,
  canOpenPlan,
  onClose,
  onPrimaryAction,
}: Props) {
  const titleId = useId();
  return (
    <Drawer
      anchor="right"
      open={!!row}
      onClose={onClose}
      PaperProps={{
        role: 'dialog',
        'aria-labelledby': titleId,
        sx: {
          width: { xs: '100%', sm: 560 },
          maxWidth: '100vw',
        },
      }}
    >
      {row && (
        <>
          <Stack
            direction="row"
            alignItems="flex-start"
            spacing={1}
            sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}
          >
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" spacing={1}>
                <Typography id={titleId} variant="h6" sx={{ overflowWrap: 'anywhere' }}>
                  {row.examName}
                </Typography>
                <AllocationStatusBadge status={row.status} />
                <InfoTooltipIcon
                  title="Review subject coverage and seating progress for this examination."
                  label="Seating preview information"
                />
              </Stack>
              <Typography variant="body2" color="text.secondary">
                {row.examTypeName} · {row.standardName}
              </Typography>
            </Box>
            <Tooltip title="Close seating plan preview">
              <IconButton aria-label="Close seating plan preview" size="small" onClick={onClose}>
                <Iconify icon={GlobalIcons.cancel} width={18} />
              </IconButton>
            </Tooltip>
          </Stack>

          <Stack spacing={2} sx={{ flex: 1, minHeight: 0, overflow: 'auto', p: 2 }}>
            <FormSectionCard
              title="Subject Coverage"
              icon={GlobalIcons.report}
              descriptionTooltip="The subjects and plan groups linked to this exam."
            >
              <Typography variant="body2">
                {row.subjectNames.join(', ') || 'No subjects are scheduled for this examination.'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {row.plannedSubjectCount} of {row.subjectCount} subjects are assigned across{' '}
                {row.seatingPlanCount} seating plan{row.seatingPlanCount === 1 ? '' : 's'}.
              </Typography>
            </FormSectionCard>

            <FormSectionCard
              title="Allocation Progress"
              icon="mdi:seat-outline"
              descriptionTooltip="Student assignments, rooms, and divisions included in the current plan."
            >
              <Box>
                <Typography variant="body2" fontWeight={600}>
                  {row.allocatedStudents} of {row.totalStudents} students allocated ({row.progress}
                  %)
                </Typography>
                <LinearProgress
                  aria-label="Student seating allocation"
                  variant="determinate"
                  value={row.progress}
                  color={row.status === 'needs-attention' ? 'error' : 'success'}
                  sx={{ height: 6, borderRadius: 1, mt: 0.5 }}
                />
              </Box>
              <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap">
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Pending
                  </Typography>
                  <Typography variant="body2">{row.pendingStudents}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Rooms used
                  </Typography>
                  <Typography variant="body2">{row.roomsUsed}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    Divisions
                  </Typography>
                  <Typography variant="body2">{row.divisions.join(', ') || '—'}</Typography>
                </Box>
              </Stack>
              {row.blockingIssueCount > 0 && (
                <Typography variant="body2" color="warning.dark">
                  {row.blockingIssueCount} readiness{' '}
                  {row.blockingIssueCount === 1 ? 'issue needs' : 'issues need'} attention.
                </Typography>
              )}
            </FormSectionCard>
          </Stack>

          <Stack
            direction="row"
            justifyContent="flex-end"
            useFlexGap
            flexWrap="wrap"
            spacing={1}
            sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}
          >
            <CancelButton buttonText="Close" onClick={onClose} />
            {canOpenPlan && (
              <Button
                variant="contained"
                size="small"
                startIcon={<Iconify icon={getSeatingPlanPrimaryAction(row.status).icon} />}
                onClick={() => onPrimaryAction(row)}
              >
                {getSeatingPlanPrimaryAction(row.status).label}
              </Button>
            )}
          </Stack>
        </>
      )}
    </Drawer>
  );
}
