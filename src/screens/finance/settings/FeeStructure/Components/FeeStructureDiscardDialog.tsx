import { useId } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import ErrorIcon from '@mui/icons-material/Error';
import { Iconify } from 'src/components/iconify';
import CustomDialog from 'src/components/customDialog';
import { Box, Button, DialogActions, DialogContent } from '@mui/material';

type FeeStructureDiscardDialogProps = {
  message: string;
  onKeepEditing: () => void;
  onDiscard: () => void;
  busy?: boolean;
  disableDiscard?: boolean;
};

export default function FeeStructureDiscardDialog({
  message,
  onKeepEditing,
  onDiscard,
  busy = false,
  disableDiscard = false,
}: FeeStructureDiscardDialogProps) {
  const messageId = useId();

  return (
    <CustomDialog
      open
      title={
        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ErrorIcon color="error" sx={{ flexShrink: 0 }} />
          Discard Unsaved Changes?
        </Box>
      }
      handleClose={onKeepEditing}
      hasForm={false}
      guardUnsavedChanges={false}
      disableClose={busy}
      aria-describedby={messageId}
      headerSx={{ py: 1, boxShadow: 'none' }}
      paperProps={{ sx: { backgroundImage: 'none' } }}
      sx={{ zIndex: (theme) => theme.zIndex.modal + 2 }}
      onKeyDown={(event) => {
        if (busy && event.key === 'Escape') event.stopPropagation();
      }}
    >
      <DialogContent id={messageId} sx={{ p: 2, typography: 'body2' }}>
        {message}
      </DialogContent>
      <DialogActions>
        <Button
          type="button"
          autoFocus
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={onKeepEditing}
          disabled={busy}
        >
          Keep editing
        </Button>
        <Button
          type="button"
          size="small"
          variant="contained"
          color="error"
          startIcon={<Iconify icon={GlobalIcons.delete} />}
          onClick={onDiscard}
          disabled={busy || disableDiscard}
        >
          Discard changes
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
