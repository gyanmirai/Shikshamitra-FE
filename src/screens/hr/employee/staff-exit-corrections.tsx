'use client';

import type { RootState } from 'src/redux/store';
import type { StaffExitCorrection } from 'src/redux/hr/staff-exit-api';

import dayjs from 'dayjs';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { hrPermissions } from 'src/constants/hr-menus';
import CustomDialog from 'src/components/customDialog';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { LoadingButton } from 'src/components/loading-button';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Card, Alert, Stack, Button, TextField, Typography } from '@mui/material';
import {
  ExitCorrectionType,
  ExitCorrectionStatus,
  useRestoreStaffSignInMutation,
  useGetStaffExitCorrectionsQuery,
  useDecideStaffExitCorrectionMutation,
} from 'src/redux/hr/staff-exit-api';

import { StaffExitCorrectionForm } from './staff-exit-correction-form';

const formatDate = (value: string) => dayjs(value).format('DD/MM/YYYY');

const describe = (correction: StaffExitCorrection) =>
  correction.type === ExitCorrectionType.UndoExit || !correction.newLastDay
    ? `Undo the exit recorded for ${formatDate(correction.previousLastDay)}`
    : `Change the last working day from ${formatDate(correction.previousLastDay)} to ${formatDate(correction.newLastDay)}`;

type StaffExitCorrectionsProps = {
  employeeId: string;
  employeeName: string;
  exited: boolean;
  lastDay: string | null;
  today: string;
};

/** Requests, approvals and sign-in follow-up for a recorded exit. */
export function StaffExitCorrections({
  employeeId,
  employeeName,
  exited,
  lastDay,
  today,
}: StaffExitCorrectionsProps) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canEdit = hasGrantedPermission(permissions, 'HR.Employee.EmployeeList.Edit');
  const canApprove = hasGrantedPermission(permissions, hrPermissions.payroll.runPayrollLock);
  const canRestoreSignIn =
    canEdit && hasGrantedPermission(permissions, 'AbpIdentity.Users.Update');
  const [form, setForm] = useState<'date' | 'undo' | null>(null);
  const [remarks, setRemarks] = useState('');
  const corrections = useGetStaffExitCorrectionsQuery(employeeId, {
    refetchOnMountOrArgChange: true,
  });
  const [decide, { isLoading: deciding }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDecideStaffExitCorrectionMutation,
  });
  const [restoreSignIn, { isLoading: restoring }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRestoreStaffSignInMutation,
  });
  const latest = corrections.currentData?.[0];
  const pending = latest?.status === ExitCorrectionStatus.Pending ? latest : undefined;

  const submitDecision = async (approve: boolean) => {
    if (!pending) return;
    try {
      await decide({ employeeId, id: pending.id, approve, remarks: remarks.trim() }).unwrap();
      shikshaMitraToast.success({
        message: approve ? 'Exit correction approved.' : 'Exit correction closed. Nothing changed.',
      });
      setRemarks('');
    } catch {
      // The shared mutation hook shows the failure.
    }
  };
  const turnSignInOn = async () => {
    try {
      await restoreSignIn(employeeId).unwrap();
      shikshaMitraToast.success({ message: `Sign-in turned on for ${employeeName}.` });
    } catch {
      // The shared mutation hook shows the failure.
    }
  };

  if (corrections.isError)
    return (
      <Alert
        severity="warning"
        action={
          <Button color="inherit" size="small" onClick={() => corrections.refetch()}>
            Retry
          </Button>
        }
      >
        Exit corrections could not be loaded.
      </Alert>
    );
  if (!corrections.currentData || (!exited && !latest?.signInOff)) return null;

  return (
    <Card variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1.5} alignItems="flex-start">
        <Typography variant="subtitle1" component="h3">
          Exit corrections
        </Typography>
        {latest?.signInOff && (
          <>
            <Typography variant="body2">
              The exit was undone. Sign-in is still off, and any access scopes removed at the exit
              need to be assigned again.
            </Typography>
            {canRestoreSignIn && (
              <LoadingButton
                size="small"
                variant="outlined"
                loading={restoring}
                onClick={turnSignInOn}
              >
                Turn on sign-in
              </LoadingButton>
            )}
          </>
        )}
        {pending && (
          <>
            <Typography variant="body2">
              Waiting for approval · {describe(pending)}. Reason · {pending.reason}
            </Typography>
            {pending.requestedByMe ? (
              <Typography variant="body2" color="text.secondary">
                You requested this, so another person must approve it.
              </Typography>
            ) : (
              canApprove && (
                <TextField
                  fullWidth
                  size="small"
                  label="Remarks"
                  value={remarks}
                  disabled={deciding}
                  onChange={(event) => setRemarks(event.target.value)}
                  slotProps={{ htmlInput: { maxLength: 240 } }}
                />
              )
            )}
            <Stack direction="row" spacing={1}>
              {(pending.requestedByMe || canApprove) && (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  disabled={deciding}
                  onClick={() => submitDecision(false)}
                >
                  {pending.requestedByMe ? 'Withdraw request' : 'Decline'}
                </Button>
              )}
              {!pending.requestedByMe && canApprove && (
                <LoadingButton
                  size="small"
                  variant="contained"
                  loading={deciding}
                  onClick={() => submitDecision(true)}
                >
                  Approve correction
                </LoadingButton>
              )}
            </Stack>
          </>
        )}
        {exited && !pending && (
          <>
            <Typography variant="body2" color="text.secondary">
              A second person who can lock payroll must approve a change. The original entry stays
              in the service book.
            </Typography>
            {canEdit && lastDay && (
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Button size="small" variant="outlined" onClick={() => setForm('date')}>
                  Correct exit date
                </Button>
                <Button size="small" variant="outlined" onClick={() => setForm('undo')}>
                  Undo exit
                </Button>
              </Stack>
            )}
          </>
        )}
      </Stack>
      {form && lastDay && (
        <CustomDialog
          title={form === 'undo' ? 'Undo Exit' : 'Correct Exit Date'}
          open
          handleClose={() => setForm(null)}
        >
          <StaffExitCorrectionForm
            employeeId={employeeId}
            employeeName={employeeName}
            lastDay={lastDay}
            today={today}
            undo={form === 'undo'}
            handleClose={() => setForm(null)}
          />
        </CustomDialog>
      )}
    </Card>
  );
}
