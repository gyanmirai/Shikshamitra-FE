'use client';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { DialogScrollContent } from 'src/components/customDialog';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Alert, Stack, Button, TextField, Typography, DialogActions } from '@mui/material';
import {
  type LeaveEarlyReturn,
  useGetLeaveRequestByIdQuery,
  useDecideLeaveCreditMutation,
} from 'src/redux/hr/leaveApi';

import { formatLeaveDays } from './leave-early-return-form';
import { formatLeaveCalendarDateForDisplay } from './leave-dates';

import type { LeaveSelection } from './leave-request-row';

type LeaveCreditFormProps = {
  leave: LeaveSelection;
  handleClose: () => void;
};

export const LeaveCreditForm = ({ leave, handleClose }: LeaveCreditFormProps) => {
  const detailQuery = useGetLeaveRequestByIdQuery(
    { id: leave.id },
    { refetchOnMountOrArgChange: true }
  );
  const earlyReturn: LeaveEarlyReturn | null | undefined = detailQuery.currentData?.earlyReturn;
  const pending = earlyReturn?.creditStatus === 'Pending';
  const [decideCredit, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDecideLeaveCreditMutation,
  });
  const { values, errors, touched, handleChange, setFieldTouched, validateForm } = useFormik({
    initialValues: { remarks: '' },
    validationSchema: Yup.object({
      remarks: Yup.string().trim().max(500, 'Keep remarks to 500 characters or fewer.'),
    }),
    onSubmit: () => undefined,
  });

  const decide = async (approve: boolean) => {
    setFieldTouched('remarks', true, false);
    if (Object.keys(await validateForm()).length > 0) return;
    try {
      await decideCredit({ id: leave.id, approve, remarks: values.remarks.trim() }).unwrap();
      shikshaMitraToast.success({
        message: approve
          ? 'Leave balance credit approved.'
          : 'Leave balance credit declined. The balance is unchanged.',
      });
      handleClose();
    } catch {
      // The shared mutation hook shows the failure and the form keeps its values.
    }
  };
  const actionsDisabled = !pending || detailQuery.isFetching || isLoading;

  return (
    <>
      <DialogScrollContent>
        <Stack spacing={2}>
          {detailQuery.isFetching && !earlyReturn ? (
            <Typography role="status" variant="body2">
              Loading leave credit…
            </Typography>
          ) : detailQuery.isError ? (
            <Alert
              severity="warning"
              action={
                <Button color="inherit" size="small" onClick={() => detailQuery.refetch()}>
                  Retry
                </Button>
              }
            >
              Unable to load this leave credit.
            </Alert>
          ) : !earlyReturn || !pending ? (
            <Alert severity="info">This credit no longer needs a decision.</Alert>
          ) : (
            <>
              <Typography variant="body2">
                {leave.name} returned on {formatLeaveCalendarDateForDisplay(earlyReturn.returnDate)}{' '}
                instead of after {formatLeaveCalendarDateForDisplay(earlyReturn.previousEndDate)}.
                Approving returns {formatLeaveDays(earlyReturn.creditUnits)} to the leave balance.
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Reason: {earlyReturn.reason}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                These days are in a locked payroll month, so this does not change pay. Use a payslip
                correction if pay should change.
              </Typography>
              {earlyReturn.recordedByCurrentUser && (
                <Alert severity="info">
                  You ended this leave, so another person must approve the credit. You can still
                  decline it.
                </Alert>
              )}
              <TextField
                fullWidth
                multiline
                rows={3}
                size="small"
                name="remarks"
                label="Remarks"
                value={values.remarks}
                onChange={handleChange}
                disabled={isLoading}
                error={touched.remarks && Boolean(errors.remarks)}
                helperText={touched.remarks && errors.remarks}
              />
            </>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          variant="outlined"
          size="small"
          disabled={isLoading}
          onClick={handleClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <Button
          variant="outlined"
          color="error"
          size="small"
          disabled={actionsDisabled}
          onClick={() => decide(false)}
          startIcon={<Iconify icon={GlobalIcons.reject} />}
        >
          Decline credit
        </Button>
        <LoadingButton
          variant="contained"
          size="small"
          loading={isLoading}
          disabled={actionsDisabled || earlyReturn?.recordedByCurrentUser}
          onClick={() => decide(true)}
          startIcon={<Iconify icon={GlobalIcons.approvedIcon} />}
        >
          Approve credit
        </LoadingButton>
      </DialogActions>
    </>
  );
};
