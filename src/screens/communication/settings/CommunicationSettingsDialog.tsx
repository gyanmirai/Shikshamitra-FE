'use client';

import type { ReactNode } from 'react';
import type { ButtonProps } from '@mui/material/Button';

import { useId } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Button, DialogActions } from '@mui/material';
import { FormBusyRegion } from 'src/components/form-busy-region';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';

const titleIcons = {
  info: 'mdi:information-outline',
  warning: 'mdi:alert-outline',
  error: 'mdi:alert-circle-outline',
} as const;

interface Props {
  open: boolean;
  title: string;
  titleInfo: string;
  severity: keyof typeof titleIcons;
  actionLabel: string;
  actionIcon: string;
  actionColor?: ButtonProps['color'];
  busy?: boolean;
  confirmDisabled?: boolean;
  onClose: () => void;
  onConfirm: () => void;
  children: ReactNode;
}

export function CommunicationSettingsDialog({
  open,
  title,
  titleInfo,
  severity,
  actionLabel,
  actionIcon,
  actionColor = severity === 'info' ? 'primary' : severity,
  busy = false,
  confirmDisabled,
  onClose,
  onConfirm,
  children,
}: Props) {
  const contentId = useId();

  return (
    <CustomDialog
      open={open}
      title={title}
      titleInfo={titleInfo}
      titleIcon={<Iconify icon={titleIcons[severity]} sx={{ color: `${severity}.main` }} />}
      aria-describedby={contentId}
      bodyId={`${contentId}-body`}
      handleClose={onClose}
      disableClose={busy}
      guardUnsavedChanges={false}
      hasForm={false}
    >
      <DialogScrollContent id={contentId} sx={{ typography: 'body2' }}>
        <FormBusyRegion busy={busy} label="Updating setting…" showOverlay={false}>
          {children}
        </FormBusyRegion>
      </DialogScrollContent>
      <DialogActions>
        <Button
          autoFocus
          type="button"
          size="small"
          variant="outlined"
          color="inherit"
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
          onClick={onClose}
          disabled={busy}
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="small"
          variant="contained"
          color={actionColor}
          startIcon={<Iconify icon={actionIcon} />}
          loading={busy}
          disabled={confirmDisabled}
          onClick={onConfirm}
        >
          {actionLabel}
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}
