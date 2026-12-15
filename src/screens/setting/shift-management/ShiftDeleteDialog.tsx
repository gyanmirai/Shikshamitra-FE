import { Alert } from '@mui/material';
import { LoadingButton } from '@mui/lab';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { ConfirmDialog } from 'src/components/confirm-dialog';

type Props = {
  open: boolean;
  name?: string;
  busy: boolean;
  errorMessage?: string;
  onClose: () => void;
  onDelete: () => void;
};

export function ShiftDeleteDialog({ open, name, busy, errorMessage, onClose, onDelete }: Props) {
  return (
    <ConfirmDialog
      open={open}
      disableBackdropClick
      onClose={onClose}
      title="Delete Shift"
      icon={<Iconify icon={GlobalIcons.delete} sx={{ color: 'error.main' }} />}
      content={
        <>
          Delete the shift <strong>{name}</strong>?
          {errorMessage && (
            <Alert severity="error" sx={{ mt: 1.5 }}>
              {errorMessage}
            </Alert>
          )}
        </>
      }
      action={
        <LoadingButton
          type="button"
          size="small"
          variant="contained"
          loading={busy}
          color="error"
          startIcon={<Iconify icon={GlobalIcons.delete} />}
          onClick={onDelete}
        >
          Delete
        </LoadingButton>
      }
    />
  );
}
