import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Alert, Stack, Button } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { ConfirmDialog } from 'src/components/confirm-dialog';

import { settingErrorMessage } from './vehicle-settings-model';

type Props = {
  label: string;
  name: string;
  onDelete: () => Promise<unknown>;
  onClose: () => void;
};

export default function SettingDeleteDialog({ label, name, onDelete, onClose }: Props) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      await onDelete();
      shikshaMitraToast.success({ message: `${label} deleted.` });
      onClose();
    } catch (failure) {
      setError(
        settingErrorMessage(failure, `Could not delete this ${label.toLowerCase()}. Try again.`)
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  return (
    <ConfirmDialog
      open
      compactBody
      title={`Delete ${label}?`}
      icon={<Iconify icon={GlobalIcons.delete} sx={{ color: 'error.main' }} />}
      onClose={() => {
        if (!running.current) onClose();
      }}
      disableCancel={busy}
      content={
        <Stack spacing={1.5}>
          <span>
            Delete <strong>{name}</strong>?
          </span>
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      }
      action={
        <Button
          type="button"
          size="small"
          variant="contained"
          color="error"
          loading={busy}
          startIcon={<Iconify icon={GlobalIcons.delete} />}
          onClick={confirm}
        >
          Delete
        </Button>
      }
    />
  );
}
