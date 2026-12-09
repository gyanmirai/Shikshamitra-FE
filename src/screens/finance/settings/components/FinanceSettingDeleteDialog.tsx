import type { ReactNode } from 'react';
import type { FinanceImpactUsage } from './FinanceLifecycleImpact';

import { LoadingButton } from '@mui/lab';
import { Alert, Box, Stack } from '@mui/material';
import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import { getFinanceSettingErrorMessage } from './finance-setting-error';
import { FinanceLifecycleImpact } from './FinanceLifecycleImpact';

interface FinanceSettingDeleteDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  onDelete: (() => Promise<unknown>) | undefined;
  successMessage: string;
  usages?: readonly FinanceImpactUsage[];
  blocker?: string | null;
  impactDetails?: ReactNode;
}

export function FinanceSettingDeleteDialog({
  open,
  title,
  children,
  onClose,
  onDelete,
  successMessage,
  usages,
  blocker,
  impactDetails,
}: FinanceSettingDeleteDialogProps) {
  const [error, setError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const inFlight = useRef(false);

  const close = () => {
    if (inFlight.current) return;
    setError('');
    onClose();
  };

  const confirm = async () => {
    if (!onDelete || blocker || inFlight.current) return;
    inFlight.current = true;
    setIsDeleting(true);
    setError('');
    try {
      await onDelete();
    } catch (requestError) {
      setError(
        getFinanceSettingErrorMessage(
          requestError,
          `Could not ${title.replace(/\?$/, '').toLowerCase()}. Refresh the list to check this record before retrying.`
        )
      );
      return;
    } finally {
      inFlight.current = false;
      setIsDeleting(false);
    }
    shikshaMitraToast.success({ message: successMessage });
    close();
  };

  return (
    <FinanceImpactDialog
      open={open}
      onClose={close}
      title={title.endsWith('?') ? title : `${title}?`}
      icon={
        <Iconify
          icon={blocker ? GlobalIcons.warning : GlobalIcons.delete}
          width={24}
          color={blocker ? 'warning.main' : 'error.main'}
        />
      }
      cancelText={blocker ? 'Close' : 'Cancel'}
      content={
        <Stack spacing={2}>
          <Box sx={{ overflowWrap: 'anywhere' }}>{children}</Box>
          <FinanceLifecycleImpact usages={usages} blocker={blocker} />
          {impactDetails}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      }
      action={
        blocker ? null : (
          <LoadingButton
            type="button"
            startIcon={<Iconify icon={GlobalIcons.delete} />}
            variant="contained"
            color="error"
            size="small"
            loading={isDeleting}
            disabled={!onDelete}
            onClick={confirm}
          >
            Delete
          </LoadingButton>
        )
      }
    />
  );
}
