import * as Yup from 'yup';
import { useRef } from 'react';
import { useFormik } from 'formik';
import { LoadingButton } from '@mui/lab';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatNumber } from 'src/utils/formate_number';
import { shikshaMitraToast } from 'src/components/toast';
import ShakingTextField from 'src/components/shaking-text-field';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { Stack, Button, TextField, Typography, DialogActions } from '@mui/material';
import { DetailField } from 'src/screens/finance/components/detail-view';
import { FinanceListSkeleton } from 'src/screens/finance/components/FinanceContentSkeletons';
import {
  useRejectConcessionRequestMutation,
  useGetConcessionApprovalContextQuery,
} from 'src/redux/finance/ConcessionManagement/concessionManagementApi';

import ConcessionDialogStudentDetails from './ConcessionDialogStudentDetails';

import type { IReasonApprovalFormProps } from '../type';

const ReasonApprovalForm = ({
  onClose,
  selectedConcession,
  asDialog = false,
}: IReasonApprovalFormProps) => {
  const command = useRef<{ reason: string; key: string } | null>(null);
  const requestId =
    selectedConcession?.studentConcessionTypeRequestId ||
    selectedConcession?.concessionRequestId ||
    selectedConcession?.id ||
    '';
  const { data: impact, isLoading: impactLoading } = useGetConcessionApprovalContextQuery(
    requestId,
    {
      skip: asDialog || !requestId,
    }
  );
  const [rejectConcessionRequest, { isLoading: isRejectLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRejectConcessionRequestMutation,
  });

  const formik = useFormik({
    initialValues: {
      reason: '',
    },
    validationSchema: Yup.object().shape({
      reason: Yup.string()
        .trim()
        .min(10, 'Reason must be at least 10 characters')
        .max(2000, 'Reason cannot exceed 2000 characters')
        .required('Reason is required'),
    }),
    onSubmit: async (values) => {
      if (!requestId) return;
      try {
        const reason = values.reason.trim();
        if (command.current?.reason !== reason) {
          command.current = { reason, key: window.crypto.randomUUID() };
        }
        await rejectConcessionRequest({
          studentConcessionTypeRequestId: requestId,
          body: {
            message: reason,
            requestConcurrencyStamp: selectedConcession?.concurrencyStamp ?? '',
            idempotencyKey: command.current.key,
          },
        }).unwrap();
        shikshaMitraToast.success({ message: 'Concession request rejected successfully' });
        onClose(null, true);
      } catch (error) {
        shikshaMitraToast.error({ message: parseApiProblemDetail(error).detail });
      }
    },
  });

  const busy = formik.isSubmitting || isRejectLoading;
  const close = () => onClose(null, false);
  const reasonError = formik.touched.reason ? formik.errors.reason : undefined;

  const form = (
    <>
      <DialogScrollContent
        onSubmit={asDialog ? undefined : () => formik.handleSubmit()}
        sx={asDialog ? { pb: 4 } : undefined}
      >
        <Stack spacing={2} aria-busy={busy}>
          {asDialog && selectedConcession?.concessionTypeName && (
            <DetailField label="Concession type" value={selectedConcession.concessionTypeName} />
          )}
          {asDialog && <ConcessionDialogStudentDetails student={selectedConcession} />}
          {!asDialog && impactLoading && (
            <FinanceListSkeleton label="Loading request impact" rows={1} />
          )}
          {!asDialog && impact && (
            <Stack spacing={0.5}>
              <Typography variant="subtitle2">
                Requested impact: {formatNumber(impact.totalRequestedConcessionAmount, 'INR')}
              </Typography>
              {impact.feeHeadGroups.map((group) => (
                <Typography key={group.feeHeadId} variant="body2">
                  {group.feeHeadName}: {formatNumber(group.requestedConcessionAmount, 'INR')}
                </Typography>
              ))}
            </Stack>
          )}
          <ShakingTextField error={Boolean(reasonError)}>
            <TextField
              fullWidth
              required={asDialog}
              label={asDialog ? 'Reason' : 'Reason *'}
              name="reason"
              size="small"
              multiline
              rows={3}
              value={formik.values.reason}
              disabled={busy}
              onChange={(event) => {
                formik.handleChange(event);
                if (!asDialog) formik.setFieldTouched('reason', true);
              }}
              onBlur={formik.handleBlur}
              error={Boolean(reasonError)}
              helperText={reasonError}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
            />
          </ShakingTextField>
        </Stack>
      </DialogScrollContent>

      <DialogActions sx={asDialog ? { p: 2, boxShadow: 'var(--shadows-10)' } : undefined}>
        <Button
          type="button"
          onClick={close}
          variant="outlined"
          size="small"
          disabled={busy}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>

        <LoadingButton
          type="button"
          variant={asDialog ? 'contained' : 'soft'}
          color="error"
          size="small"
          loading={busy}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={() => formik.handleSubmit()}
        >
          Reject
        </LoadingButton>
      </DialogActions>
    </>
  );

  if (!asDialog) {
    return (
      <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
        {form}
      </BackPopUpChecked>
    );
  }

  return (
    <CustomDialog
      open
      title="Reject Concession"
      titleInfo="Record why you are rejecting this concession request."
      handleClose={close}
      guardUnsavedChanges={false}
      disableClose={busy}
      maxWidth="xs"
    >
      {form}
    </CustomDialog>
  );
};

export default ReasonApprovalForm;
