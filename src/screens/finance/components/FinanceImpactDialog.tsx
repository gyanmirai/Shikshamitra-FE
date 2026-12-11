import type { ReactNode } from 'react';

import { useId, cloneElement, isValidElement } from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import WarningAmber from '@mui/icons-material/WarningAmber';
import { Box, Button, DialogActions } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

interface FinanceImpactDialogProps {
  open: boolean;
  title: ReactNode;
  maxWidth?: 'xs' | 'sm';
  content: ReactNode;
  action: ReactNode;
  onClose: () => void;
  icon?: ReactNode;
  cancelText?: string;
  showCancel?: boolean;
  disableCancel?: boolean;
  disableBackdropClick?: boolean;
  disableEscapeKeyDown?: boolean;
}

const statusIcons = {
  info: <InfoOutlined color="info" fontSize="small" aria-hidden />,
  warning: <WarningAmber color="warning" fontSize="small" aria-hidden />,
  error: <Iconify icon={GlobalIcons.delete} width={20} color="error.main" aria-hidden />,
};

export function FinanceImpactDialog({
  open,
  title,
  maxWidth = 'sm',
  content,
  action,
  onClose,
  icon = 'error',
  cancelText = 'Cancel',
  showCancel = true,
  disableCancel = false,
  disableBackdropClick = true,
  disableEscapeKeyDown = false,
}: FinanceImpactDialogProps) {
  const contentId = useId();
  if (!open) return null;

  const actionElement = isValidElement<{ loading?: boolean; size?: 'small' }>(action)
    ? action
    : null;
  const busy = disableCancel || Boolean(actionElement?.props.loading);
  const showFooterCancel = showCancel && cancelText.trim().toLowerCase() !== 'close';
  const statusIcon =
    typeof icon === 'string' ? statusIcons[icon as keyof typeof statusIcons] : icon;

  return (
    <CustomDialog
      open
      title={title}
      titleIcon={statusIcon}
      handleClose={onClose}
      closeButtonLabel="Close dialog"
      maxWidth={maxWidth}
      hasForm={false}
      guardUnsavedChanges={false}
      disableClose={busy}
      disableEscapeKeyDown={disableEscapeKeyDown}
      closeOnBackdropClick={!disableBackdropClick}
      aria-describedby={content ? contentId : undefined}
    >
      <DialogScrollContent id={contentId} sx={{ typography: 'body2', overflowWrap: 'anywhere' }}>
        <Box component="fieldset" disabled={busy} sx={{ m: 0, p: 0, border: 0, minWidth: 0 }}>
          <Box inert={busy || undefined}>{content}</Box>
        </Box>
      </DialogScrollContent>
      {(showFooterCancel || Boolean(action)) && (
        <DialogActions>
          {showFooterCancel && (
            <Button
              type="button"
              autoFocus
              variant="outlined"
              color="inherit"
              size="small"
              startIcon={<Iconify icon={GlobalIcons.cancel} />}
              disabled={busy}
              onClick={onClose}
            >
              {cancelText}
            </Button>
          )}
          {actionElement ? cloneElement(actionElement, { size: 'small' }) : action}
        </DialogActions>
      )}
    </CustomDialog>
  );
}
