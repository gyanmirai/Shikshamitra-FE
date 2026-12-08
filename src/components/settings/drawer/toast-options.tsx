import { useId } from 'react';
import Radio from '@mui/material/Radio';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { useTheme } from '@mui/material/styles';
import FormLabel from '@mui/material/FormLabel';
import RadioGroup from '@mui/material/RadioGroup';
import Typography from '@mui/material/Typography';
import FormControl from '@mui/material/FormControl';
import useMediaQuery from '@mui/material/useMediaQuery';
import CustomSelect from 'src/components/custom-select';
import FormHelperText from '@mui/material/FormHelperText';
import FormControlLabel from '@mui/material/FormControlLabel';

import { Block } from './styles';
import { ToastPreview } from './toast-preview';
import { useToastPreferences } from '../../toast/toast-preferences-provider';
import {
  toastPositions,
  toastButtonModes,
  toastDisplayTimes,
  type ToastPosition,
  type ToastButtonMode,
  resolveToastPosition,
} from '../../toast/toast-preferences';

const buttonLabels: Record<ToastButtonMode, string> = {
  none: 'No action buttons',
  'ok-only': 'OK only',
  'cancel-only': 'Cancel only',
  'ok-and-cancel': 'OK and Cancel',
};

const buttonOptions = toastButtonModes.map((value) => ({ value, label: buttonLabels[value] }));

const displayOptions = toastDisplayTimes.map((time) => ({
  value: String(time),
  label: time === null ? 'Until dismissed' : `${time / 1000} seconds`,
}));

function PositionIcon({ position }: { position: ToastPosition }) {
  const [edge, alignment] = position.split('-');

  return (
    <Stack
      component="span"
      aria-hidden="true"
      sx={{
        width: 26,
        height: 18,
        p: 0.25,
        border: 1,
        borderRadius: 0.5,
        justifyContent: edge === 'middle' ? 'center' : edge === 'top' ? 'flex-start' : 'flex-end',
        alignItems: alignment === 'center' ? 'center' : `flex-${alignment}`,
        '&::after': {
          content: '""',
          width: 8,
          height: 3,
          borderRadius: 0.5,
          bgcolor: 'currentColor',
        },
      }}
    />
  );
}

export function ToastOptions() {
  const {
    preferences,
    update,
    available,
    loading,
    saving,
    loadFailed,
    saveFailed,
    retryLoad,
    retrySave,
  } = useToastPreferences();
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down('sm'));
  const positionId = useId();

  if (!available) return null;

  const disabled = loading || loadFailed;

  return (
    <Block title="Toast messages">
      <Stack spacing={2}>
        <FormControl component="fieldset" disabled={disabled} sx={{ minWidth: 0 }}>
          <FormLabel
            component="legend"
            id={positionId}
            sx={{ mb: 1, typography: 'subtitle2', '&.Mui-focused': { color: 'text.secondary' } }}
          >
            Position
          </FormLabel>
          <RadioGroup
            name={`${positionId}-toast-position`}
            dir={theme.direction}
            aria-labelledby={positionId}
            aria-describedby={narrow ? `${positionId}-hint` : undefined}
            value={preferences.position}
            onChange={(_, value) => {
              const position = toastPositions.find((option) => option === value);
              if (position) update({ position });
            }}
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gridAutoRows: '1fr',
              gap: 0.75,
              '& .MuiFormControlLabel-root': {
                m: 0,
                p: 0.75,
                gap: 0.5,
                minWidth: 0,
                justifyContent: 'center',
                textAlign: 'center',
                border: 1,
                borderRadius: 1,
                borderColor: 'divider',
                color: 'text.secondary',
                '&:hover:not(.Mui-disabled)': { bgcolor: 'action.hover' },
                '&:has(.Mui-checked)': {
                  borderColor: 'primary.main',
                  bgcolor: 'action.selected',
                  color: 'text.primary',
                },
                '&:has(.Mui-checked.Mui-disabled)': { borderColor: 'divider' },
                '&:has(.Mui-focusVisible)': { outline: '2px solid', outlineColor: 'primary.main' },
              },
              '& .MuiRadio-root': { p: 0, color: 'inherit' },
            }}
          >
            {toastPositions.map((position) => {
              const icon = <PositionIcon position={position} />;
              const label = resolveToastPosition(position, theme.direction).replace('-', ' ');
              const middle = position === 'middle-center';
              return (
                <FormControlLabel
                  key={position}
                  value={position}
                  disabled={disabled}
                  label={
                    <Typography component="span" variant="caption">
                      {label.charAt(0).toUpperCase() + label.slice(1)}
                    </Typography>
                  }
                  labelPlacement="bottom"
                  control={<Radio disableRipple icon={icon} checkedIcon={icon} />}
                  sx={{
                    gridRow: middle ? 2 : position.startsWith('top') ? 1 : 3,
                    gridColumn: middle ? 2 : undefined,
                  }}
                />
              );
            })}
          </RadioGroup>
          {narrow && (
            <FormHelperText id={`${positionId}-hint`} sx={{ mx: 0 }}>
              Toasts are centered on phones.
            </FormHelperText>
          )}
        </FormControl>
        <CustomSelect
          fullWidth
          size="small"
          name="toastButtonMode"
          label="Buttons"
          options={buttonOptions}
          value={preferences.buttonMode}
          disabled={disabled}
          onChange={(value) => {
            const buttonMode = toastButtonModes.find((mode) => mode === value);
            if (buttonMode) update({ buttonMode });
          }}
        />
        <CustomSelect
          fullWidth
          size="small"
          name="toastDisplayTime"
          label="Display time"
          options={displayOptions}
          value={String(preferences.displayTimeMs)}
          disabled={disabled}
          onChange={(value) => {
            const displayTimeMs = toastDisplayTimes.find((time) => String(time) === value);
            if (displayTimeMs !== undefined) update({ displayTimeMs });
          }}
        />
        {loading && (
          <Typography role="status" variant="caption">
            Loading toast settings…
          </Typography>
        )}
        {saving && (
          <Typography role="status" variant="caption">
            Saving toast settings…
          </Typography>
        )}
        {(loadFailed || saveFailed) && (
          <Alert
            severity="error"
            action={
              <Button size="small" color="inherit" onClick={loadFailed ? retryLoad : retrySave}>
                Retry
              </Button>
            }
          >
            {loadFailed
              ? 'Toast settings could not be loaded.'
              : 'Toast settings could not be saved.'}
          </Alert>
        )}
        <ToastPreview preferences={preferences} narrow={narrow} disabled={disabled} />
      </Stack>
    </Block>
  );
}
