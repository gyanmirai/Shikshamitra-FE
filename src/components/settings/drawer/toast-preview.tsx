import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import { useRef, useState } from 'react';
import Button from '@mui/material/Button';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';

import { ToastCard } from '../../toast/toast-card';
import { getToastPresentation, type ToastPreferences } from '../../toast/toast-preferences';

type Props = {
  preferences: ToastPreferences;
  narrow: boolean;
  disabled: boolean;
};

export function ToastPreview({ preferences, narrow, disabled }: Props) {
  const { direction } = useTheme();
  const [playback, setPlayback] = useState<number | null>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [edge, alignment] = preferences.position.split('-');

  const dismissPreview = () => {
    if (viewport.current?.contains(document.activeElement)) playButton.current?.focus();
    setPlayback(null);
  };

  return (
    <Box
      component="section"
      aria-label="Toast preview"
      dir={direction}
      sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, overflow: 'hidden' }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ gap: 1, px: 1.25, py: 0.75, borderBottom: 1, borderColor: 'divider' }}
      >
        <Stack direction="row" spacing={0.5} useFlexGap aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <Box key={dot} sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: 'divider' }} />
          ))}
        </Stack>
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
          Preview toast
        </Button>
      </Stack>
      <Box
        ref={viewport}
        sx={{ display: 'grid', minHeight: 136, p: 1, bgcolor: 'background.neutral' }}
      >
        <Stack
          aria-hidden="true"
          spacing={0.75}
          sx={{
            gridArea: '1 / 1',
            placeSelf: 'center',
            width: '62%',
            p: 1.25,
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            bgcolor: 'background.paper',
          }}
        >
          <Box sx={{ height: 5, width: '45%', borderRadius: 1, bgcolor: 'divider' }} />
          <Box sx={{ height: 4, borderRadius: 1, bgcolor: 'background.neutral' }} />
          <Box sx={{ height: 4, width: '70%', borderRadius: 1, bgcolor: 'background.neutral' }} />
        </Stack>
        {playback !== null && (
          <ToastCard
            key={`${playback}:${preferences.buttonMode}:${preferences.displayTimeMs}`}
            message="Sample toast"
            buttonMode={preferences.buttonMode}
            durationMs={getToastPresentation(preferences, false).duration}
            alertProps={{
              severity: 'info',
              variant: 'filled',
              role: 'status',
              sx: {
                gridArea: '1 / 1',
                zIndex: 1,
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
        )}
      </Box>
    </Box>
  );
}
