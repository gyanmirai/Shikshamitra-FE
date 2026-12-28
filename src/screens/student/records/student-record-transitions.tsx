'use client';

import type { RootState } from 'src/redux/store';
import type {
  StudentTransition,
  TransitionPreviewRow,
} from 'src/redux/student/records/student-record-transitions-api';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { RouterLink } from 'src/routes/components';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { studentPaths } from 'src/constants/student-menu';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import CustomizableTable from 'src/components/customizabaleTable';
import { fDate, fDateTime, formatStr } from 'src/utils/format-time';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Box, Stack, Paper, Button, TextField, Typography, DialogActions } from '@mui/material';
import {
  useGetStudentRecordTransitionsQuery,
  useDecideStudentRecordTransitionMutation,
  useCorrectStudentRecordTransitionMutation,
} from 'src/redux/student/records/student-record-transitions-api';

import SchoolExitDrawer from './school-exit-drawer';
import { recordsQueryUrl, positivePageValue } from './records-url-state';
import { getApplicationWorkspaceUrl } from '../admissions/application-detail/application-return-url';

export default function StudentRecordTransitions() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canCreate = hasGrantedPermission(permissions, 'Students.Records.Transitions.Add');
  const canApprove = hasGrantedPermission(permissions, 'Students.Records.Transitions.Add');
  const canApply = hasGrantedPermission(permissions, 'Students.Records.Transitions.Add');
  const canCancel = hasGrantedPermission(permissions, 'Students.Records.Transitions.Add');
  const canViewApplications = hasGrantedPermission(
    permissions,
    'Students.Admissions.Applications.View'
  );
  const canViewInquiries = hasGrantedPermission(permissions, 'Students.Admissions.Inquiries.View');
  const page = positivePageValue(params.get('page'), 0, 100000);
  const status = params.get('status') ?? '';
  const update = (values: Record<string, string | number | undefined>) =>
    router.push(recordsQueryUrl(pathname, params.toString(), values), { scroll: false });
  const transitions = useGetStudentRecordTransitionsQuery({
    status: status || undefined,
    studentId: params.get('student') || undefined,
    skipCount: page * 25,
    maxResultCount: 25,
  });
  const [selected, setSelected] = useState<StudentTransition | null>(null);
  const supportedAction =
    selected && ['Withdraw', 'Transfer', 'Graduate', 'Correction'].includes(selected.outcome);
  const [exitReview, setExitReview] = useState<StudentTransition | null>(null);
  const [command, setCommand] = useState<
    'approve' | 'reject' | 'cancel' | 'apply' | 'correct' | null
  >(null);
  const [reason, setReason] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [correction, setCorrection] = useState<{
    row: TransitionPreviewRow;
    reason: string;
  } | null>(null);
  const [correctionKey, setCorrectionKey] = useState(() => crypto.randomUUID());
  const [decide, decideState] = useDecideStudentRecordTransitionMutation();
  const [correct, correctState] = useCorrectStudentRecordTransitionMutation();
  const busy = decideState.isLoading || correctState.isLoading;
  const close = () => {
    if (busy) return;
    setSelected(null);
    setCommand(null);
    setReason('');
    setFailure(null);
    setCorrection(null);
  };
  const runCommand = async (previewOnly = false) => {
    if (!supportedAction || !command || !reason.trim()) return;
    if (command === 'cancel' ? !canCancel : !canCreate) return;
    setFailure(null);
    try {
      if (selected && command === 'correct') {
        const row = await correct({
          id: selected.id,
          concurrencyStamp: selected.concurrencyStamp,
          idempotencyKey: correctionKey,
          reason: reason.trim(),
          previewOnly,
        }).unwrap();
        if (previewOnly) {
          setCorrection({ row, reason });
          return;
        }
      } else if (selected && ['approve', 'reject', 'cancel', 'apply'].includes(command))
        await decide({
          id: selected.id,
          command: command as 'approve' | 'reject' | 'cancel' | 'apply',
          concurrencyStamp: selected.concurrencyStamp,
          remarks: reason.trim(),
        }).unwrap();
      shikshaMitraToast.success({
        message:
          command === 'correct'
            ? 'Correction submitted under school approval rules.'
            : 'Transition decision recorded.',
      });
      close();
    } catch {
      setFailure(
        'This action could not be completed. Refresh to check the current state, required review stage, and dependent records. Your reason has been kept.'
      );
    }
  };
  const list = transitions;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0, gap: 1.5 }}>
      <CustomBreadcrumbs
        heading="Student Transition History"
        description="Review school exits and historical student transitions."
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Student Records', href: studentPaths.records.root },
          { name: 'Student Transition History' },
        ]}
      />
      <Paper variant="outlined" sx={{ p: 1.5 }}>
        <CustomSelect
          label="Status"
          value={status}
          options={[
            { value: '', label: 'All statuses' },
            ...[
              'Submitted',
              'Approved',
              'Scheduled',
              'Held',
              'AwaitingRenewal',
              'AwaitingAdmission',
              'Applied',
              'Exception',
              'Rejected',
              'Cancelled',
            ].map((value) => ({ value, label: value.replace(/([A-Z])/g, ' $1').trim() })),
          ]}
          onChange={(value) => update({ status: String(value), page: 0 })}
        />
        <Button onClick={() => update({ status: undefined, student: undefined, page: 0 })}>
          Clear filters
        </Button>
      </Paper>
      {list.isError && (
        <StudentFeedback
          notificationKey="STU-0911"
          presentation="toast"
          severity="error"
          toastAction={
            <Button color="inherit" onClick={() => list.refetch()}>
              Retry
            </Button>
          }
        >
          Student transitions could not be loaded.
        </StudentFeedback>
      )}
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
        <CustomizableTable
          tableId="student-record-transitions"
          tableTitle="Student transitions"
          data={transitions.currentData?.items ?? []}
          totalCount={transitions.currentData?.totalCount ?? 0}
          isLoading={transitions.isLoading}
          isSearch={false}
          isFilter={false}
          serverSidePagination
          page={page}
          rowsPerPage={25}
          rowsPerPageOptions={[25]}
          onServerPagination={(next) => update({ page: next })}
          wrapperProps={{ sx: { height: 1 } }}
          tableContainerProps={{ sx: { height: 1 } }}
          columns={[
            {
              id: 'studentName',
              label: 'Student',
              render: (value, row) => (
                <Button
                  component={RouterLink}
                  href={`${studentPaths.records.studentList}?student=${row.studentId}`}
                >
                  {value || 'Open student profile'}
                </Button>
              ),
            },
            { id: 'outcome', label: 'Outcome' },
            {
              id: 'status',
              label: 'Status',
              render: (value) => (
                <Label
                  color={
                    value === 'Applied'
                      ? 'success'
                      : value === 'Exception'
                        ? 'error'
                        : value === 'Held'
                          ? 'warning'
                          : 'default'
                  }
                >
                  {value}
                </Label>
              ),
            },
            {
              id: 'effectiveDate',
              label: 'Effective date',
              render: (value) => fDate(value, formatStr.split.date),
            },
            { id: 'reason', label: 'Reason', minWidth: 220 },
            {
              id: 'currentApprovalStage',
              label: 'Reviews',
              render: (value, row) => `${value} / ${row.approvalStageCount}`,
            },
            {
              id: 'action',
              label: 'Action',
              sticky: true,
              stickyPosition: 'right',
              excludeFromExport: true,
              render: (_value, row) => {
                const pendingExit =
                  row.status === 'Submitted' &&
                  ['Withdraw', 'Transfer', 'Graduate'].includes(row.outcome);
                const openHistory = () => {
                  setSelected(row as StudentTransition);
                  setCorrectionKey(crypto.randomUUID());
                };
                return (
                  <Stack direction="row" spacing={0.5}>
                    <Button
                      onClick={() =>
                        pendingExit && !row.readinessIssues?.length
                          ? setExitReview(row as StudentTransition)
                          : openHistory()
                      }
                    >
                      Review
                    </Button>
                    {pendingExit && <Button onClick={openHistory}>History & actions</Button>}
                  </Stack>
                );
              },
            },
          ]}
          noDataText="No transitions match this view."
        />
      </Box>
      {exitReview && (
        <SchoolExitDrawer
          key={exitReview.id}
          studentId={exitReview.studentId}
          academicYearId={exitReview.academicYearId}
          studentName={exitReview.studentName}
          transition={exitReview}
          onClose={() => setExitReview(null)}
          onSaved={() => transitions.refetch()}
        />
      )}
      <CustomDialog
        open={Boolean(selected)}
        handleClose={close}
        title="Review Student Transition"
        hasForm={false}
        maxWidth="sm"
        disableClose={busy}
        hasUnsavedChanges={Boolean(reason.trim())}
      >
        <DialogScrollContent>
          <Stack spacing={1.5}>
            {selected && (
              <>
                <Typography variant="subtitle2">
                  {selected.studentName || 'Student transition'} · {selected.outcome} ·{' '}
                  {selected.status}
                </Typography>
                <Typography variant="body2">{selected.reason}</Typography>
                <Typography variant="body2">
                  Effective: {fDate(selected.effectiveDate, formatStr.split.date)}
                </Typography>
                {!supportedAction && (
                  <StudentFeedback notificationKey="STU-0912" presentation="inline" severity="info">
                    This feature has been retired. This record and its linked history are available
                    for reference.
                  </StudentFeedback>
                )}
                {selected.admissionInquiryId && canViewInquiries && (
                  <Button
                    component={RouterLink}
                    href={`${studentPaths.enrollment.inquiries}?inquiryId=${encodeURIComponent(selected.admissionInquiryId)}`}
                    disabled={busy}
                  >
                    Open admission inquiry
                  </Button>
                )}
                {selected.admissionApplicationId && canViewApplications && (
                  <Button
                    component={RouterLink}
                    href={getApplicationWorkspaceUrl(selected.admissionApplicationId, null)}
                    disabled={busy}
                  >
                    Open admission application
                  </Button>
                )}
                {supportedAction &&
                  (selected.lastError || Boolean(selected.readinessIssues?.length)) && (
                    <StudentFeedback
                      notificationKey="STU-0913"
                      presentation="persistent"
                      severity="warning"
                    >
                      {selected.readinessIssues?.length
                        ? selected.readinessIssues.map((issue) => issue.message).join(' ')
                        : selected.status === 'Held'
                          ? 'This transition is held until the other requests in its batch are ready.'
                          : 'This transition needs attention before application. Review its required checks and dependent records.'}
                    </StudentFeedback>
                  )}
                {selected.history.map((event, index) => (
                  <Typography key={index} variant="body2">
                    {event.action} · {event.remarks} ·{' '}
                    {fDateTime(event.occurredAt, formatStr.split.dateTime)}
                  </Typography>
                ))}
              </>
            )}
            {failure && (
              <StudentFeedback
                notificationKey="STU-0915"
                presentation="persistent"
                severity="error"
              >
                {failure}
              </StudentFeedback>
            )}
            {command && (
              <TextField
                label="Reason or review remarks"
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  setCorrection(null);
                }}
                multiline
                minRows={2}
                inputProps={{ maxLength: 1000 }}
                disabled={busy}
              />
            )}
            {correction && (
              <StudentFeedback
                notificationKey="STU-0916"
                presentation={correction.row.ready ? 'inline' : 'persistent'}
                severity={correction.row.ready ? 'info' : 'warning'}
              >
                {correction.row.ready
                  ? 'The correction preview passed. Submit it for the required review.'
                  : correction.row.issues.map((issue) => issue.message).join('; ')}
              </StudentFeedback>
            )}
          </Stack>
        </DialogScrollContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
          {!command ? (
            <>
              {supportedAction &&
                selected?.canApprove &&
                canApprove &&
                (Boolean(selected.readinessIssues?.length) ||
                  !(
                    selected.status === 'Submitted' &&
                    ['Withdraw', 'Transfer', 'Graduate'].includes(selected.outcome)
                  )) && (
                  <>
                    <Button onClick={() => setCommand('reject')} color="error">
                      Reject
                    </Button>
                    {!selected.readinessIssues?.length && (
                      <Button onClick={() => setCommand('approve')}>Approve stage</Button>
                    )}
                  </>
                )}
              {supportedAction && selected?.canCancel && canCancel && (
                <Button onClick={() => setCommand('cancel')}>Cancel transition</Button>
              )}
              {supportedAction && selected?.canCorrect && canCreate && (
                <Button onClick={() => setCommand('correct')}>Correct this operation</Button>
              )}
              {supportedAction && selected?.canApply && canApply && (
                <Button onClick={() => setCommand('apply')}>Apply or retry transition</Button>
              )}
            </>
          ) : (
            <>
              <Button
                disabled={busy}
                onClick={() => {
                  setCommand(null);
                  setReason('');
                  setCorrection(null);
                }}
              >
                Keep reviewing
              </Button>
              {command === 'correct' && (
                <Button
                  disabled={!reason.trim() || busy}
                  loading={correctState.isLoading}
                  onClick={() => runCommand(true)}
                >
                  Preview correction
                </Button>
              )}
              <Button
                variant="contained"
                disabled={
                  !reason.trim() ||
                  busy ||
                  (command === 'correct' &&
                    (!correction?.row.ready || correction.reason !== reason))
                }
                loading={busy}
                onClick={() => runCommand(false)}
              >
                {
                  {
                    correct: 'Submit correction',
                    approve: 'Approve transition',
                    reject: 'Reject transition',
                    cancel: 'Cancel transition',
                    apply: 'Apply transition',
                  }[command]
                }
              </Button>
            </>
          )}
          <Button disabled={busy} onClick={close}>
            Close
          </Button>
        </DialogActions>
      </CustomDialog>
    </Box>
  );
}
