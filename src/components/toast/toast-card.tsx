import type { AlertProps } from '@mui/material/Alert';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { styled } from '@mui/material/styles';
import COLORS from 'src/theme/core/colors.json';
import { Iconify } from 'src/components/iconify';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import { stylesMode } from 'src/theme/styles/utils';
import { useState, useSyncExternalStore } from 'react';
import Alert, { alertClasses } from '@mui/material/Alert';
import Button, { buttonClasses } from '@mui/material/Button';

import { useToastTimeout } from './use-toast-timeout';
import { createToastLifecycle } from './toast-lifecycle';
import { getToastPresentation, defaultToastPreferences } from './toast-preferences';

import type { ToastButtonMode } from './toast-preferences';

const ToastAlert = styled(Alert)(({ theme }) => ({
  [`${stylesMode.light}.${alertClasses.filled}.${alertClasses.colorWarning}`]: {
    backgroundColor: COLORS.toast.warningLightBackground,
    boxShadow: theme.shadows[2],
    [`& .${alertClasses.icon}`]: { color: (theme.vars ?? theme).palette.warning.dark },
  },
  [`& .${alertClasses.action}`]: {
    paddingInlineStart: theme.spacing(1),
  },
  [theme.breakpoints.down('sm')]: {
    [`&:has(> .${alertClasses.action} .${buttonClasses.root})`]: {
      flexWrap: 'wrap',
      [`& .${alertClasses.message}`]: { flex: '1 1 0%' },
      [`& .${alertClasses.action}`]: {
        flexBasis: '100%',
        justifyContent: 'flex-end',
        marginInline: 0,
        paddingInlineStart: 0,
      },
    },
  },
}));

export type ToastAction = {
  prompt: string;
  onOk: () => void | Promise<void>;
};

type Props = {
  message: React.ReactNode;
  buttonMode: ToastButtonMode;
  onDismiss: () => void;
  durationMs?: number;
  lifecycle?: ReturnType<typeof createToastLifecycle>;
  action?: ToastAction;
  alertProps?: AlertProps;
};

export function ToastCard({
  message,
  buttonMode,
  onDismiss,
  durationMs,
  lifecycle,
  action,
  alertProps,
}: Props) {
  const { ok, cancel, close, showAction } = getToastPresentation(
    { ...defaultToastPreferences, buttonMode },
    Boolean(action)
  );
  const [localLifecycle] = useState(createToastLifecycle);
  const control = lifecycle ?? localLifecycle;
  const state = useSyncExternalStore(control.subscribe, control.action, control.action);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const working = state === 'pending';
  const card = useToastTimeout(control.timer, durationMs, hovered || focused || working, onDismiss);

  const dismissFromButton = (event: React.SyntheticEvent) => {
    if (alertProps?.onClose) alertProps.onClose(event);
    else onDismiss();
  };
  const handleOk = (event: React.SyntheticEvent) => {
    if (showAction && action) control.run(action.onOk, onDismiss);
    else dismissFromButton(event);
  };

  return (
    <ToastAlert
      {...alertProps}
      ref={card}
      onClose={undefined}
      aria-busy={working || undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      action={
        <Stack
          direction="row"
          useFlexGap
          spacing={0.5}
          sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end' }}
        >
          {alertProps?.action}
          <Stack
            direction="row"
            alignItems="center"
            spacing={0.5}
            useFlexGap
            sx={{
              flexShrink: 0,
              [`& > .${buttonClasses.root}`]: { minWidth: 44, px: 1, whiteSpace: 'nowrap' },
            }}
          >
            {ok && (
              <Button size="small" color="inherit" disabled={working} onClick={handleOk}>
                {working ? 'Working…' : state === 'failed' ? 'Retry' : 'OK'}
              </Button>
            )}
            {cancel && (
              <Button size="small" color="inherit" disabled={working} onClick={dismissFromButton}>
                Cancel
              </Button>
            )}
            {close && (
              <IconButton
                size="small"
                color="inherit"
                aria-label="Dismiss notification"
                disabled={working}
                onClick={dismissFromButton}
              >
                <Iconify icon="mdi:close" width={18} />
              </IconButton>
            )}
          </Stack>
        </Stack>
      }
    >
      {message}
      {showAction && <Box>{action?.prompt}</Box>}
      {state === 'failed' && (
        <Typography variant="caption" component="div" role="status">
          The action could not be completed. Try again.
        </Typography>
      )}
    </ToastAlert>
  );
}
