'use client';

import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  AttendanceScope,
  AttendanceCorrection,
} from 'src/redux/student/attendance-management/types';

import { useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { formatDateOnly } from 'src/utils/date-only';
import { shikshaMitraToast } from 'src/components/toast';
import CustomizableTable from 'src/components/customizabaleTable';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { attendanceStatus } from 'src/redux/student/attendance-management/types';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { Box, Alert, Stack, Button, TextField, Typography, DialogActions } from '@mui/material';
import {
  useGetAttendanceCorrectionsQuery,
  useDecideAttendanceCorrectionMutation,
} from 'src/redux/student/attendance-management/api';

type Review = { correction: AttendanceCorrection; action: 'approve' | 'reject' };

export default function AttendanceCorrectionsDialog({
  scope,
  onClose,
}: {
  scope: AttendanceScope;
  onClose: () => void;
}) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [review, setReview] = useState<Review | null>(null);
  const [reason, setReason] = useState('');
  const [failure, setFailure] = useState('');
  const query = useGetAttendanceCorrectionsQuery({
    ...scope,
    status: 'Pending',
    skipCount: page * pageSize,
    maxResultCount: pageSize,
  });
  const [decide, { isLoading: saving }] = useDecideAttendanceCorrectionMutation();
  const beginReview = (correction: AttendanceCorrection, action: Review['action']) => {
    setReview({ correction, action });
    setReason('');
    setFailure('');
  };
  const submit = async () => {
    if (!review || !reason.trim() || saving) return;
    setFailure('');
    try {
      await decide({
        id: review.correction.id,
        action: review.action,
        reason: reason.trim(),
        revision: review.correction.revision,
      }).unwrap();
      shikshaMitraToast.success({
        message:
          review.action === 'approve'
            ? 'Attendance correction approved.'
            : 'Attendance correction rejected.',
      });
      setReview(null);
      setReason('');
      setPage(0);
    } catch (error) {
      setFailure(parseApiProblemDetail(error).detail);
    }
  };
  const columns: IColumn[] = [
    { id: 'studentName', label: 'Student', minWidth: 140, isFilter: false },
    {
      id: 'date',
      label: 'Date',
      minWidth: 100,
      isFilter: false,
      render: (_, row) => formatDateOnly((row as AttendanceCorrection).date),
    },
    {
      id: 'beforeStatus',
      label: 'Recorded',
      isFilter: false,
      render: (_, row) => attendanceStatus((row as AttendanceCorrection).beforeStatus),
    },
    {
      id: 'requestedStatus',
      label: 'Requested',
      isFilter: false,
      render: (_, row) => attendanceStatus((row as AttendanceCorrection).requestedStatus),
    },
    { id: 'reason', label: 'Reason', minWidth: 180, isFilter: false },
    {
      id: 'actions',
      label: 'Actions',
      isFilter: false,
      excludeFromExport: true,
      render: (_, item) => {
        const row = item as AttendanceCorrection;
        return row.canReview ? (
          <AdaptiveThreeDotsActions
            actions={[
              {
                id: 'approve',
                label: 'Approve correction',
                ariaLabel: 'Approve correction',
                icon: 'mdi:check',
                color: 'success',
                onClick: () => beginReview(row, 'approve'),
              },
              {
                id: 'reject',
                label: 'Reject correction',
                ariaLabel: 'Reject correction',
                icon: 'mdi:close',
                color: 'error',
                onClick: () => beginReview(row, 'reject'),
              },
            ]}
          />
        ) : null;
      },
    },
  ];
  return (
    <CustomDialog
      open
      title={
        review
          ? review.action === 'approve'
            ? 'Approve Attendance Correction'
            : 'Reject Attendance Correction'
          : 'Attendance Corrections'
      }
      maxWidth={review ? 'sm' : 'lg'}
      handleClose={onClose}
      hasUnsavedChanges={Boolean(reason.trim())}
      disableClose={saving}
      hasForm={false}
    >
      <DialogScrollContent sx={{ p: 2 }}>
        {review ? (
          <Stack spacing={2}>
            <Box>
              <Typography variant="subtitle2">{review.correction.studentName}</Typography>
              <Typography variant="body2" color="text.secondary">
                {formatDateOnly(review.correction.date)}
              </Typography>
              <Typography variant="body2">
                {attendanceStatus(review.correction.beforeStatus)} →{' '}
                {attendanceStatus(review.correction.requestedStatus)}
                {review.correction.late ? ' · Late' : ''}
                {review.correction.halfDay ? ' · Half-day' : ''}
              </Typography>
              {review.correction.isCreditCorrection && (
                <Typography variant="body2">Leave credit correction</Typography>
              )}
              <Typography variant="body2">Request reason: {review.correction.reason}</Typography>
              {review.correction.remarks && (
                <Typography variant="body2">
                  Requested remarks: {review.correction.remarks}
                </Typography>
              )}
            </Box>
            <TextField
              size="small"
              fullWidth
              multiline
              minRows={2}
              required
              label="Review reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={saving}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
            />
            {failure && <Alert severity="error">{failure}</Alert>}
          </Stack>
        ) : (
          <CustomizableTable
            tableId="pending-attendance-corrections"
            tableTitle="Pending attendance corrections"
            columns={columns}
            data={query.currentData?.items ?? []}
            totalCount={query.currentData?.totalCount ?? 0}
            isLoading={query.isLoading || (query.isFetching && !query.currentData)}
            isRefreshing={query.isFetching && Boolean(query.currentData)}
            isPagination
            isSearch={false}
            isFilter={false}
            serverSidePagination
            page={page}
            rowsPerPage={pageSize}
            rowsPerPageOptions={[10, 25, 50]}
            onServerPagination={(nextPage, size) => {
              setPage(Math.max(0, nextPage - 1));
              setPageSize(size);
            }}
            noDataText="No pending attendance corrections in this scope."
            errorContent={
              query.isError ? (
                <Alert
                  severity="error"
                  action={
                    <Button size="small" color="inherit" onClick={query.refetch}>
                      Retry
                    </Button>
                  }
                >
                  Attendance corrections could not be loaded.
                </Alert>
              ) : undefined
            }
            wrapperProps={{ sx: { height: 400 } }}
            tableContainerProps={{ sx: { height: 1 } }}
          />
        )}
      </DialogScrollContent>
      <DialogActions>
        <Button
          size="small"
          variant="outlined"
          disabled={saving}
          onClick={() => {
            if (review) {
              setReview(null);
              setReason('');
              setFailure('');
            } else onClose();
          }}
        >
          {review ? 'Cancel' : 'Close'}
        </Button>
        {review && (
          <Button
            size="small"
            variant="contained"
            color={review.action === 'reject' ? 'error' : 'primary'}
            startIcon={<Iconify icon={review.action === 'approve' ? 'mdi:check' : 'mdi:close'} />}
            loading={saving}
            disabled={!reason.trim() || saving}
            onClick={submit}
          >
            {review.action === 'approve' ? 'Approve correction' : 'Reject correction'}
          </Button>
        )}
      </DialogActions>
    </CustomDialog>
  );
}
