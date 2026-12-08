import * as Yup from 'yup';
import { useState } from 'react';
import { useFormik } from 'formik';
import { Iconify } from 'src/components/iconify';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import ShakingTextField from 'src/components/shaking-text-field';
import { Alert, Stack, Button, TextField, Typography } from '@mui/material';

import { paymentTermUsage } from './PaymentTermUsage';
import { BOARD_DEFAULT_REPLACEMENT_MESSAGE } from '../paymentTermLabels';
import { FinanceLifecycleImpact } from '../../components/FinanceLifecycleImpact';
import { getFinanceSettingErrorMessage } from '../../components/finance-setting-error';

import type { PaymentTermListItem } from 'src/redux/finance/paymentTerm';

const REASON_LIMIT = 500;
const validationSchema = Yup.object({
  reason: Yup.string()
    .trim()
    .required('Archive reason is required.')
    .max(REASON_LIMIT, `Archive reason must be ${REASON_LIMIT} characters or fewer.`),
});

interface ArchivePaymentTermDialogProps {
  term: PaymentTermListItem;
  onClose: () => void;
  onArchive: (reason: string) => Promise<void>;
}

export function ArchivePaymentTermDialog({
  term,
  onClose,
  onArchive,
}: ArchivePaymentTermDialogProps) {
  const [requestError, setRequestError] = useState('');
  const blocker = term.isDefault
    ? BOARD_DEFAULT_REPLACEMENT_MESSAGE
    : (term.archiveBlockingMappingCount ?? 0) > 0
      ? 'Replace or remove this payment term from draft fee structures before archiving it.'
      : undefined;
  const formik = useFormik({
    initialValues: { reason: '' },
    validationSchema,
    onSubmit: async ({ reason }) => {
      if (blocker) return;
      setRequestError('');
      try {
        await onArchive(reason.trim());
      } catch (error) {
        setRequestError(
          getFinanceSettingErrorMessage(
            error,
            'Could not archive the payment term. Refresh its usage before retrying.'
          )
        );
      }
    },
  });
  const reasonError = formik.touched.reason ? formik.errors.reason : undefined;

  return (
    <FinanceImpactDialog
      open
      icon="warning"
      title="Archive Payment Term?"
      onClose={onClose}
      cancelText={blocker ? 'Close' : 'Cancel'}
      content={
        <Stack spacing={2}>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            <strong>{term.name}</strong>
            {blocker
              ? ' cannot be archived yet.'
              : ' becomes unavailable for new fee structures when archived. Saved student schedules keep their payment term.'}
          </Typography>
          <FinanceLifecycleImpact
            usages={[
              ...paymentTermUsage(term),
              { label: 'Draft fee head mappings', count: term.archiveBlockingMappingCount ?? 0 },
            ]}
            blocker={blocker}
          />
          {requestError && <Alert severity="error">{requestError}</Alert>}
          {!blocker && (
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
          )}
        </Stack>
      }
      action={
        blocker ? null : (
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
        )
      }
    />
  );
}
