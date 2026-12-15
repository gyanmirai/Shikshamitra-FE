import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { useRef, useState } from 'react';
import Button from '@mui/material/Button';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import Typography from '@mui/material/Typography';

import { ToastCard } from '../../toast/toast-card';
import { NotificationDialog } from '../../toast/notification-dialog';

import type { NotificationRule, NotificationSeverity } from '../../toast/toast-preferences';

const samples: Record<NotificationSeverity, string> = {
  success: 'Student record saved.',
  error: 'Student record could not be saved.',
  warning: 'Some attendance records need review.',
  info: 'The report is being prepared.',
};

type Props = {
  severity: NotificationSeverity;
  rule: NotificationRule;
  narrow: boolean;
  disabled: boolean;
};

export function NotificationPreview({ severity, rule, narrow, disabled }: Props) {
  const { direction } = useTheme();
  const [playback, setPlayback] = useState<number | null>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [edge, alignment] = rule.toastPosition.split('-');
  const isToast = rule.presentation === 'toast';

  const dismissPreview = () => {
    if (viewport.current?.contains(document.activeElement)) playButton.current?.focus();
    setPlayback(null);
  };

  return (
    <Stack component="section" aria-label="Sample response" dir={direction} spacing={1}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
        <Typography variant="caption" color="text.secondary">Sample response</Typography>
        <Button
        ref={playButton}
        type="button"
        size="small"
        color="inherit"
        variant="outlined"
        disabled={disabled}
        startIcon={<Iconify icon="mdi:play" width={16} />}
          onClick={() => setPlayback((current) => (current ?? 0) + 1)}
        >
          Preview
        </Button>
      </Stack>
      {playback !== null && isToast && (
        <Box ref={viewport} sx={{ display: 'grid', minHeight: 136, p: 1, border: 1, borderColor: 'divider', borderRadius: 1, bgcolor: 'background.neutral' }}>
          <ToastCard
            key={`${playback}:${rule.toastButtonMode}:${rule.toastDisplayTimeMs}`}
            message={samples[severity]}
            buttonMode={rule.toastButtonMode}
            durationMs={rule.toastDisplayTimeMs ?? Infinity}
            alertProps={{
              severity,
              variant: 'filled',
              role: 'status',
              sx: {
                alignSelf: edge === 'middle' ? 'center' : edge === 'top' ? 'start' : 'end',
                justifySelf: narrow ? 'center' : alignment,
                alignItems: 'center',
                flexWrap: 'wrap',
                width: 'fit-content',
                maxWidth: 'min(100%, 14rem)',
                minHeight: 52,
                boxShadow: 2,
                '& .MuiAlert-message': { minWidth: 0, overflowWrap: 'anywhere' },
              },
            }}
            onDismiss={dismissPreview}
          />
        </Box>
      )}
      {playback !== null && !isToast && (
        <NotificationDialog
          severity={severity}
          message={samples[severity]}
          buttonMode={rule.dialogButtonMode}
          position={rule.dialogPosition}
          onClose={dismissPreview}
        />
      )}
    </Stack>
  );
}
