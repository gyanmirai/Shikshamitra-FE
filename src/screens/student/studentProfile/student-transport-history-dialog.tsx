import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';
import { Button, Divider, Stack, Typography, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

import type { StudentTransportHistoryEntry } from './transport-profile';

export type TransportHistoryKind = NonNullable<StudentTransportHistoryEntry['kind']>;

const titles: Record<TransportHistoryKind, string> = {
  assignment: 'Transport Assignments',
  attendance: 'Transport Attendance',
  request: 'Transport Requests',
};

const statusColor = (status: string) => {
  if (['Applied', 'Approved', 'Active', 'Dropped off', 'Boarded'].includes(status))
    return 'success' as const;
  if (['Pending', 'On hold', 'Flagged', 'Scheduled', 'End scheduled'].includes(status))
    return 'warning' as const;
  if (['Rejected', 'Did not ride'].includes(status)) return 'error' as const;
  return 'default' as const;
};

export function StudentTransportHistoryDialog({
  kind,
  entries,
  onClose,
  onOpenRequest,
}: {
  kind: TransportHistoryKind;
  entries: StudentTransportHistoryEntry[];
  onClose: () => void;
  onOpenRequest?: (requestId: string) => void;
}) {
  const items = entries.filter((entry) => entry.kind === kind);
  return (
    <CustomDialog
      open
      handleClose={onClose}
      title={titles[kind]}
      titleInfo={
        kind === 'attendance'
          ? 'Review this student’s recorded journeys from the available recent attendance history.'
          : 'Review this student’s available records for the selected academic year.'
      }
      hasForm={false}
      guardUnsavedChanges={false}
      maxWidth="sm"
    >
      <DialogScrollContent>
        {items.length === 0 ? (
          <EmptyContent title="No records found" description="There are no records to display." />
        ) : (
          <Stack divider={<Divider />}>
            {items.map((item) => (
              <Stack
                key={item.id}
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ xs: 'flex-start', sm: 'center' }}
                spacing={1}
                sx={{ py: 1.5 }}
              >
                <Stack spacing={0.25} sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 'fontWeightMedium' }}>
                    {item.title}
                  </Typography>
                  {item.date && (
                    <Typography variant="caption" color="text.secondary">
                      {item.date}
                    </Typography>
                  )}
                </Stack>
                {item.status && <Label color={statusColor(item.status)}>{item.status}</Label>}
                {kind === 'request' && onOpenRequest && (
                  <Button
                    size="small"
                    color="inherit"
                    variant="outlined"
                    startIcon={<Iconify icon={GlobalIcons.eye} />}
                    onClick={() => onOpenRequest(item.id)}
                  >
                    View request
                  </Button>
                )}
              </Stack>
            ))}
          </Stack>
        )}
      </DialogScrollContent>
      <DialogActions>
        <Button color="inherit" variant="outlined" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
