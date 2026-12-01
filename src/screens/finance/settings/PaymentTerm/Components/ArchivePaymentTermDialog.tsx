import * as Yup from 'yup';
import { useFormik } from 'formik';
import { Iconify } from 'src/components/iconify';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ShakingTextField from 'src/components/shaking-text-field';
import { Stack, Button, TextField, Typography } from '@mui/material';

const REASON_LIMIT = 500;
const validationSchema = Yup.object({
  reason: Yup.string()
    .trim()
    .required('Archive reason is required.')
    .max(REASON_LIMIT, `Archive reason must be ${REASON_LIMIT} characters or fewer.`),
});

interface ArchivePaymentTermDialogProps {
  name: string;
  onClose: () => void;
  onArchive: (reason: string) => Promise<void>;
}

export function ArchivePaymentTermDialog({
  name,
  onClose,
  onArchive,
}: ArchivePaymentTermDialogProps) {
  const formik = useFormik({
    initialValues: { reason: '' },
    validationSchema,
    onSubmit: async ({ reason }) => onArchive(reason.trim()),
  });
  const reasonError = formik.touched.reason ? formik.errors.reason : undefined;

  return (
    <ConfirmDialog
      open
      icon="warning"
      title="Archive Payment Term?"
      onClose={onClose}
      content={
        <Stack spacing={2}>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            <strong>{name}</strong> will no longer be available for new fee structures. Existing fee
            structures and student schedules will keep their saved payment term.
          </Typography>
          <ShakingTextField error={Boolean(reasonError)}>
            <TextField
              {...formik.getFieldProps('reason')}
              label="Archive reason"
              size="small"
              required
              fullWidth
              multiline
              minRows={2}
              slotProps={{ htmlInput: { maxLength: REASON_LIMIT } }}
              disabled={formik.isSubmitting}
              error={Boolean(reasonError)}
              helperText={reasonError}
            />
          </ShakingTextField>
        </Stack>
      }
      action={
        <Button
          type="button"
          size="small"
          variant="contained"
          color="inherit"
          disabled={!formik.values.reason.trim() || !formik.isValid}
          loading={formik.isSubmitting}
          onClick={() => formik.handleSubmit()}
          startIcon={<Iconify icon="mdi:archive-outline" />}
        >
          Archive
        </Button>
      }
    />
  );
}
