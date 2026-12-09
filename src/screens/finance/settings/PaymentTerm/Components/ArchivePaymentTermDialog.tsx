import type { PaymentTermListItem } from 'src/redux/finance/paymentTerm';

import { useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { Alert, Stack, Button } from '@mui/material';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import { FinanceArchiveMessage } from 'src/screens/finance/components/FinanceArchiveMessage';

import { BOARD_DEFAULT_REPLACEMENT_MESSAGE } from '../paymentTermLabels';
import { getFinanceSettingErrorMessage } from '../../components/finance-setting-error';

interface ArchivePaymentTermDialogProps {
  term: PaymentTermListItem;
  onClose: () => void;
  onArchive: () => Promise<void>;
}

export function ArchivePaymentTermDialog({
  term,
  onClose,
  onArchive,
}: ArchivePaymentTermDialogProps) {
  const [requestError, setRequestError] = useState('');
  const [isArchiving, setIsArchiving] = useState(false);
  const blocker = term.isDefault
    ? BOARD_DEFAULT_REPLACEMENT_MESSAGE
    : (term.archiveBlockingMappingCount ?? 0) > 0
      ? 'Replace or remove this payment term from draft fee structures before archiving it.'
      : undefined;
  const handleArchive = async () => {
    if (blocker || isArchiving) return;
    setRequestError('');
    setIsArchiving(true);
    try {
      await onArchive();
    } catch (error) {
      setRequestError(
        getFinanceSettingErrorMessage(
          error,
          'Could not archive the payment term. Refresh the list before retrying.'
        )
      );
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <FinanceImpactDialog
      open
      icon="warning"
      title="Archive Payment Term?"
      onClose={onClose}
      cancelText={blocker ? 'Close' : 'Cancel'}
      content={
        <Stack spacing={2}>
          <FinanceArchiveMessage name={term.name} blocker={blocker} />
          {requestError && <Alert severity="error">{requestError}</Alert>}
        </Stack>
      }
      action={
        blocker ? null : (
          <Button
            type="button"
            size="small"
            variant="contained"
            color="inherit"
            loading={isArchiving}
            onClick={handleArchive}
            startIcon={<Iconify icon="mdi:archive-outline" />}
          >
            Archive
          </Button>
        )
      }
    />
  );
}
