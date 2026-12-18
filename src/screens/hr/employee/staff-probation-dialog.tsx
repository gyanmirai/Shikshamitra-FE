'use client';

import { useState } from 'react';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useGetStaffProbationDueQuery } from 'src/redux/hr/staff-service-book-api';
import { Alert, Stack, Button, Skeleton, Typography, DialogActions } from '@mui/material';

const pageSize = 25;

export default function StaffProbationDialog({
  onClose,
  onOpenBook,
}: {
  onClose: () => void;
  onOpenBook: (employeeId: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const result = useGetStaffProbationDueQuery(offset, { refetchOnMountOrArgChange: true });
  const page = result.currentData;

  return (
    <CustomDialog
      title="Probation decisions"
      open
      hasForm={false}
      handleClose={onClose}
      maxWidth="sm"
    >
      <DialogScrollContent>
        {result.isError && (
          <Alert severity="error" action={<Button onClick={() => result.refetch()}>Retry</Button>}>
            The probation list could not be loaded.
          </Alert>
        )}
        {!page && !result.isError && <Skeleton variant="rounded" height={160} />}
        {page?.items.length === 0 && (
          <Typography>No recorded probation decisions are due.</Typography>
        )}
        <Stack spacing={1}>
          {page?.items.map((row) => (
            <Stack
              key={row.employeeId}
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              spacing={1}
            >
              <Button onClick={() => onOpenBook(row.employeeId)}>
                {row.employeeName} ({row.staffCode})
              </Button>
              <Typography
                variant="body2"
                color={row.dueDate < page.today ? 'warning.main' : 'text.secondary'}
              >
                {row.dueDate < page.today ? 'Overdue' : 'Due'} · {row.dueDate}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </DialogScrollContent>
      <DialogActions>
        {offset > 0 && <Button onClick={() => setOffset(offset - pageSize)}>Previous</Button>}
        {page?.hasMore && <Button onClick={() => setOffset(offset + pageSize)}>Next</Button>}
        <Button size="small" variant="outlined" onClick={onClose}>Close</Button>
      </DialogActions>
    </CustomDialog>
  );
}
