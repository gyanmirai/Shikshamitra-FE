'use client';

import * as Yup from 'yup';
import { useState } from 'react';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { LoadingButton } from 'src/components/loading-button';
import { DialogScrollContent } from 'src/components/customDialog';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { EmployeeLeaveStatusType } from 'src/enums/employee-leave-status';
import { attendanceSetupMessage } from 'src/screens/hr/recovery/hr-failure';
import { Alert, Button, TextField, Typography, DialogActions } from '@mui/material';
import {
  useGetLeaveRequestByIdQuery,
  useRejectLeaveRequestMutation,
  useApproveLeaveRequestMutation,
  useGetLeaveApprovalHalfDayPreviewQuery,
} from 'src/redux/hr/leaveApi';

import { leaveRemarksSchema } from './leave-decision-validation';
import { LeaveWorkedDaysAlert } from './leave-worked-days-alert';
import {
  parseApiProblemDetail,
  getWorkedDatesToConfirm,
  buildHalfDayConfirmation,
} from './leave-request.utils';

import type { LeaveSelection } from './leave-request-row';

export const ApproveRejectForm = ({
  handleClose,
  editData,
}: {
  handleClose: (e: unknown, isSubmit?: boolean) => void;
  editData: LeaveSelection;
}) => {
  const [approveLeaveRequest, { isLoading: isApproveLeaveRequestLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useApproveLeaveRequestMutation,
    popupConfig: { handlesError: (error) => getWorkedDatesToConfirm(error).length > 0 },
  });
  const [workedDates, setWorkedDates] = useState<string[]>([]);
  const [rejectLeaveRequest, { isLoading: isRejectLeaveRequestLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRejectLeaveRequestMutation,
  });
  const isApproval = editData.type === EmployeeLeaveStatusType.Approved;
  const requiresShiftAuthorization = Boolean(
    editData.shiftHalf || editData.approvedSchoolTimeZoneId
  );
  const requiresShiftConfirmation = isApproval && requiresShiftAuthorization;
  const detailQuery = useGetLeaveRequestByIdQuery(
    { id: editData.id },
    { skip: !requiresShiftAuthorization, refetchOnMountOrArgChange: true }
  );
  const detail = detailQuery.currentData;
  const canReviewShift = detail?.canApprove === true;
  const previewQuery = useGetLeaveApprovalHalfDayPreviewQuery(editData.id, {
    skip: !requiresShiftConfirmation || !canReviewShift,
    refetchOnMountOrArgChange: true,
  });
  const preview = previewQuery.currentData;
  const authorizationBlocked =
    requiresShiftAuthorization &&
    (detailQuery.isFetching || detailQuery.isError || detail?.canApprove !== true);
  const approvalBlocked =
    requiresShiftConfirmation &&
    (!canReviewShift ||
      detailQuery.isFetching ||
      detailQuery.isError ||
      !preview ||
      previewQuery.isFetching ||
      previewQuery.isError);

  const { values, handleChange, errors, touched, handleSubmit } = useFormik({
    initialValues: {
      rejectionReason: '',
    },
    validationSchema: Yup.object({
      rejectionReason: leaveRemarksSchema(editData.type === EmployeeLeaveStatusType.Rejected),
    }),
    onSubmit: async (formikValues) => {
      try {
        if (authorizationBlocked) return;
        if (isApproval) {
          if (approvalBlocked) return;
          await approveLeaveRequest({
            id: editData?.id,
            body: {
              remarks: formikValues.rejectionReason.trim(),
              ...(requiresShiftConfirmation && preview ? buildHalfDayConfirmation(preview) : {}),
              ...(workedDates.length ? { confirmedWorkedDates: workedDates } : {}),
            },
          }).unwrap();
        } else if (editData.type === EmployeeLeaveStatusType.Rejected) {
          await rejectLeaveRequest({
            id: editData?.id,
            body: {
              remarks: formikValues.rejectionReason.trim(),
            },
          }).unwrap();
        }
        handleClose(null, true);
      } catch (error) {
        setWorkedDates(getWorkedDatesToConfirm(error));
        if (
          requiresShiftConfirmation &&
          parseApiProblemDetail(error).errorCode === 'HR:Leave:HalfDayPreviewStale'
        ) {
          await previewQuery.refetch();
        }
      }
    },
  });

  return (
    <>
      <DialogScrollContent>
        {requiresShiftAuthorization && !isApproval && authorizationBlocked && (
          <Alert severity="warning">Rejection is unavailable for this request.</Alert>
        )}
        {requiresShiftConfirmation &&
          (detailQuery.isFetching || previewQuery.isFetching ? (
            <Typography role="status" variant="body2">
              Loading shift hours…
            </Typography>
          ) : detailQuery.isError || !canReviewShift ? (
            <Alert severity="warning">Approval is unavailable for this request.</Alert>
          ) : previewQuery.isError || !preview ? (
            <Alert
              severity="warning"
              action={<Button onClick={() => previewQuery.refetch()}>Retry</Button>}
            >
              {attendanceSetupMessage(parseApiProblemDetail(previewQuery.error).errorCode) ??
                'Shift hours are unavailable for this date.'}
            </Alert>
          ) : (
            <Typography variant="body2" aria-live="polite">
              Leave {preview.leaveStart} to {preview.leaveEnd}. Expected work{' '}
              {preview.expectedWorkStart} to {preview.expectedWorkEnd} ({preview.schoolTimeZoneId}).
            </Typography>
          ))}
        <LeaveWorkedDaysAlert dates={workedDates} action="Approve anyway" />
        <TextField
          fullWidth
          multiline
          rows={4}
          label={editData.type === EmployeeLeaveStatusType.Rejected ? 'Remarks *' : 'Remarks'}
          onChange={handleChange}
          name="rejectionReason"
          value={values.rejectionReason}
          error={touched.rejectionReason && !!errors.rejectionReason}
          helperText={touched.rejectionReason && errors.rejectionReason}
          sx={{ mb: 2 }}
        />
      </DialogScrollContent>
      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          variant="outlined"
          size="small"
          onClick={() => handleClose(null, false)}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <LoadingButton
          variant="contained"
          loading={isApproveLeaveRequestLoading || isRejectLeaveRequestLoading}
          disabled={authorizationBlocked || approvalBlocked}
          onClick={() => handleSubmit()}
          size="small"
          startIcon={
            <Iconify
              icon={
                editData.type === EmployeeLeaveStatusType.Rejected
                  ? GlobalIcons.reject
                  : GlobalIcons.approvedIcon
              }
            />
          }
        >
          {editData.type === EmployeeLeaveStatusType.Rejected
            ? 'Reject'
            : workedDates.length
              ? 'Approve anyway'
              : 'Approve'}
        </LoadingButton>
      </DialogActions>
    </>
  );
};
