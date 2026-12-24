import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Stack, Button, Divider, Typography } from '@mui/material';

import { TransportStatus } from './transport-detail-fields';

import type { StudentTransportHistoryEntry, StudentTransportProfileActions } from './types';

const historyIcons = {
  assignment: GlobalIcons.transportVehicle,
  attendance: GlobalIcons.transportSchedules,
  request: GlobalIcons.admissionDetails,
};

export function TransportHistoryCard({
  history,
  actions,
}: {
  history?: StudentTransportHistoryEntry[];
  actions: StudentTransportProfileActions;
}) {
  const links = [
    { label: 'Assignments', icon: historyIcons.assignment, onClick: actions.onViewAssignments },
    { label: 'Attendance', icon: historyIcons.attendance, onClick: actions.onViewAttendance },
    { label: 'Requests', icon: historyIcons.request, onClick: actions.onViewRequests },
  ].filter((link) => link.onClick);

  if (!history && !links.length) return null;

  return (
    <FormSectionCard
      title="Transport History"
      icon={GlobalIcons.history}
      descriptionTooltip="Recent transport activity and the available assignment, request and attendance history for this student."
      sx={{ minWidth: 0 }}
    >
      {!!history?.length && (
        <Stack
          component="ul"
          spacing={1}
          divider={<Divider flexItem />}
          sx={{ p: 0, m: 0, listStyle: 'none' }}
        >
          {history.slice(0, 3).map((entry) => (
            <Stack
              key={entry.id}
              component="li"
              direction="row"
              spacing={1}
              alignItems="center"
              useFlexGap
              flexWrap="wrap"
            >
              <Iconify
                icon={entry.kind ? historyIcons[entry.kind] : GlobalIcons.history}
                width={18}
                sx={{ color: 'text.secondary', flexShrink: 0 }}
                aria-hidden
              />
              <Box sx={{ flex: '1 1 180px', minWidth: 0 }}>
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  {entry.title}
                </Typography>
                {entry.date && (
                  <Typography variant="caption" color="text.secondary">
                    {entry.date}
                  </Typography>
                )}
              </Box>
              {entry.status && <TransportStatus status={entry.status} />}
            </Stack>
          ))}
        </Stack>
      )}
      {history?.length === 0 && (
        <EmptyContent
          title="No transport history"
          description="Previous assignments and requests will appear here."
          slotProps={{ img: { maxWidth: 80 } }}
          sx={{ py: 2 }}
        />
      )}
      {!!links.length && !!history?.length && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} useFlexGap flexWrap="wrap">
          {links.map((link) => (
            <Button
              key={link.label}
              size="small"
              color="inherit"
              variant="outlined"
              onClick={link.onClick}
              startIcon={<Iconify icon={link.icon} width={16} />}
              endIcon={<Iconify icon={GlobalIcons.arrowRight} width={16} />}
              sx={{ flex: 1, justifyContent: 'flex-start', '& .MuiButton-endIcon': { ml: 'auto' } }}
            >
              {link.label}
            </Button>
          ))}
        </Stack>
      )}
    </FormSectionCard>
  );
}
