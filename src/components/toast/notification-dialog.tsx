'use client';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { useSyncExternalStore } from 'react';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';

import { ConfirmDialog } from '../confirm-dialog';
import { notificationLabels, resolveToastPosition } from './toast-preferences';
import { notificationDialogs, type NotificationDialogEntry } from './notification-dialog-store';

type Props = Omit<NotificationDialogEntry, 'id'> & { onClose: () => void };

export function NotificationDialog({
  title,
  message,
  severity,
  buttonMode,
  position,
  onClose,
}: Props) {
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down('sm'));
  const [edge, alignment] = resolveToastPosition(position, theme.direction, narrow).split('-');
  const alignItems = edge === 'middle' ? 'center' : edge === 'top' ? 'flex-start' : 'flex-end';
  const justifyContent = alignment === 'center' ? 'center'
    : (alignment === 'left') === (theme.direction === 'ltr') ? 'flex-start' : 'flex-end';

  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={title ?? (severity === 'info' ? 'Information' : notificationLabels[severity])}
      content={<Box sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{message}</Box>}
      icon={severity}
      compactBody
      secondaryAction={buttonMode === 'ok-only' ? false : undefined}
      action={buttonMode === 'cancel-only' ? null : (
        <Button
          type="button"
          variant="contained"
          color="inherit"
          autoFocus={buttonMode === 'ok-only'}
          onClick={onClose}
        >
          OK
        </Button>
      )}
      slotProps={{
        container: { sx: { alignItems, justifyContent } },
        paper: { sx: { m: 2, maxHeight: 'calc(100% - 32px)', width: 'calc(100% - 32px)' } },
      }}
    />
  );
}

export function NotificationDialogHost() {
  const entry = useSyncExternalStore(
    notificationDialogs.subscribe,
    notificationDialogs.snapshot,
    () => null
  );
  return entry && (
    <NotificationDialog
      key={entry.id}
      {...entry}
      onClose={() => notificationDialogs.dismiss(entry.id)}
    />
  );
}
