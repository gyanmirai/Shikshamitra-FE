import type { ServiceBookClearance } from 'src/redux/hr/staff-service-book-api';

import { Label } from 'src/components/label';
import { Box, Card, Stack, Alert, Button, Typography } from '@mui/material';
import { useGetStaffServiceClearanceQuery } from 'src/redux/hr/staff-service-book-api';

function libraryReview(data: ServiceBookClearance) {
  const { loanStatus, outstandingLoans, outstandingCustody } = data;
  if (loanStatus === 'Restricted') return 'Ask a Library administrator to verify returns.';
  if (loanStatus === 'Limited')
    return 'Only part of the Library is visible. Ask an administrator to verify all returns.';
  if (loanStatus !== 'Clear' || outstandingLoans !== 0 || outstandingCustody !== 0)
    return 'Confirm all loans and classroom returns with the Library.';
  return null;
}

export function StaffExitChecklist({
  employeeId,
  onReview,
}: {
  employeeId: string;
  onReview?: (type: 11 | 12) => void;
}) {
  const clearance = useGetStaffServiceClearanceQuery(employeeId, {
    refetchOnMountOrArgChange: true,
  });
  const data = clearance.currentData;
  const rows = [
    { type: 11, label: 'Equipment handover', done: data?.equipmentReviewed },
    { type: 12, label: 'Settlement', done: data?.settlementReviewed },
  ] as const;
  const next = data && libraryReview(data);
  return (
    <Card variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1.5}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="subtitle1" component="h3">Clearance checklist</Typography>
          <Button size="small" disabled={clearance.isFetching} onClick={() => clearance.refetch()}>
            {clearance.isError ? 'Retry' : 'Refresh'}
          </Button>
        </Stack>
        {clearance.isError ? (
          <Alert severity="warning">Clearance is unavailable. Retry before recording a review.</Alert>
        ) : clearance.isFetching || !data ? (
          <Typography role="status" variant="body2">Checking clearance…</Typography>
        ) : (
          <>
            <Stack spacing={0.5}>
              <Typography variant="subtitle2">Library returns</Typography>
              <Typography variant="body2">
                Library loans · {data.loanStatus}
                {data.outstandingLoans != null && ` (${data.outstandingLoans} outstanding)`}
                {' · '}Custody · {data.outstandingCustody ?? 'Unavailable'}
                {data.outstandingCustody != null && ' outstanding'}
              </Typography>
              {next && <Typography variant="body2" color="text.secondary">{next}</Typography>}
            </Stack>
            {rows.map(({ type, label, done }) => (
              <Box key={type} sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                <Typography variant="subtitle2">{label}</Typography>
                <Label color={done ? 'success' : 'warning'}>
                  {done ? 'Reviewed' : done === false ? 'Pending' : 'Unavailable'}
                </Label>
                {done === false && onReview && (
                  <Button size="small" onClick={() => onReview(type)}>
                    {type === 11 ? 'Record handover review' : 'Record settlement review'}
                  </Button>
                )}
              </Box>
            ))}
            <Typography variant="body2" color="text.secondary">
              Reviews document checks completed elsewhere. They do not issue payments, record returns or restore access.
            </Typography>
          </>
        )}
      </Stack>
    </Card>
  );
}
