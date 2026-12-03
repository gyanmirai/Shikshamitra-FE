'use client';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { LoadingButton } from '@mui/lab';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import ShakingTextField from 'src/components/shaking-text-field';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { Stack, Button, TextField, DialogActions } from '@mui/material';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';

import { AdjustmentDialogStudentDetails } from './AdjustmentStudentCard';

import type { IAdjustmentApproveRejectProps } from '../types/adjustment.types';

const AdjustmentApproveRejectForm: React.FC<IAdjustmentApproveRejectProps> = ({
  mode,
  adjustment,
  onClose,
  loading = false,
}) => {
  const isReject = mode === 'Reject';

  const formik = useFormik({
    initialValues: { reason: '' },
    validationSchema: Yup.object().shape({
      reason: isReject
        ? Yup.string()
            .trim()
            .required('Rejection reason is required')
            .min(5, 'Provide a meaningful reason')
        : Yup.string(),
    }),
    enableReinitialize: true,
    onSubmit: async (values) => {
      await onClose(null, true, values.reason);
    },
  });

  return (
    <CustomDialog
      open
      title={isReject ? 'Reject Adjustment Request' : 'Approve Adjustment Request'}
      titleInfo={
        isReject
          ? 'Record a meaningful reason to reject this request. The requester cannot reject their own adjustment.'
          : 'Record optional notes for this adjustment review.'
      }
      guardUnsavedChanges={false}
      disableClose={loading || formik.isSubmitting}
      handleClose={() => onClose(null, false)}
      maxWidth="xs"
      formProps={{
        noValidate: true,
        onSubmit: (event) => {
          event.preventDefault();
          formik.handleSubmit();
        },
      }}
    >
      <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
        <DialogScrollContent sx={{ pb: 4 }} onSubmit={() => formik.handleSubmit()}>
          <Stack spacing={2}>
            <AdjustmentDialogStudentDetails adjustment={adjustment} />
            <ShakingTextField error={!!(formik.touched.reason && formik.errors.reason)}>
              <TextField
                fullWidth
                required={isReject}
                disabled={loading || formik.isSubmitting}
                label={isReject ? 'Reason' : 'Approval notes'}
                name="reason"
                size="small"
                multiline
                rows={3}
                value={formik.values.reason}
                onChange={(e) => {
                  formik.setFieldValue('reason', e.target.value);
                  formik.setFieldTouched('reason', true);
                }}
                error={formik.touched.reason && Boolean(formik.errors.reason)}
                helperText={formik.touched.reason && formik.errors.reason}
              />
            </ShakingTextField>
          </Stack>
        </DialogScrollContent>

        <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
          <Button
            type="button"
            onClick={() => onClose(null, false)}
            variant="outlined"
            disabled={loading || formik.isSubmitting}
            size="small"
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>

          <LoadingButton
            type="submit"
            variant="contained"
            color={isReject ? 'error' : 'success'}
            size="small"
            loading={loading || formik.isSubmitting}
            startIcon={<Iconify icon={isReject ? GlobalIcons.cancel : GlobalIcons.tick} />}
          >
            {mode}
          </LoadingButton>
        </DialogActions>
      </BackPopUpChecked>
    </CustomDialog>
  );
};

export default AdjustmentApproveRejectForm;
