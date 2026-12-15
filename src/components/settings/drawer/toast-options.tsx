import Box from '@mui/material/Box';
import Tab from '@mui/material/Tab';
import { useId, useState } from 'react';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Info from '@mui/icons-material/Info';
import Error from '@mui/icons-material/Error';
import { useTheme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import CustomSelect from 'src/components/custom-select';
import { CustomTabs } from 'src/components/custom-tabs';
import CheckCircle from '@mui/icons-material/CheckCircle';
import WarningAmber from '@mui/icons-material/WarningAmber';

import { Block } from './styles';
import { NotificationPreview } from './toast-preview';
import { useToastPreferences } from '../../toast/toast-preferences-provider';
import {
  toastPositions,
  toastButtonModes,
  toastDisplayTimes,
  notificationLabels,
  resolveToastPosition,
  type ToastButtonMode,
  notificationSeverities,
  resolveNotificationRule,
  type NotificationSeverity,
} from '../../toast/toast-preferences';

const icons = {
  success: <CheckCircle color="success" fontSize="small" />,
  error: <Error color="error" fontSize="small" />,
  warning: <WarningAmber color="warning" fontSize="small" />,
  info: <Info color="info" fontSize="small" />,
};

const buttonLabels: Record<ToastButtonMode, string> = {
  none: 'No action buttons',
  'ok-only': 'OK only',
  'cancel-only': 'Cancel only',
  'ok-and-cancel': 'OK and Cancel',
};
const buttonOptions = toastButtonModes.map((value) => ({ value, label: buttonLabels[value] }));
const dialogButtonOptions = buttonOptions.filter(({ value }) => value !== 'none');
const displayOptions = toastDisplayTimes.map((time) => ({
  value: String(time),
  label: time === null ? 'Until dismissed' : `${time / 1000} seconds`,
}));
const presentationOptions = [
  { value: 'toast', label: 'Toast' },
  { value: 'dialog', label: 'Dialog' },
];

export function ToastOptions() {
  const {
    preferences, update, available, loading, saving, loadFailed, saveFailed, retryLoad, retrySave,
  } = useToastPreferences();
  const theme = useTheme();
  const narrow = useMediaQuery(theme.breakpoints.down('sm'));
  const [severity, setSeverity] = useState<NotificationSeverity>('success');
  const tabId = useId();

  if (!available) return null;

  const disabled = loading || loadFailed;
  const rule = resolveNotificationRule(preferences, severity);
  const isToast = rule.presentation === 'toast';
  const positionOptions = toastPositions.map((value) => {
    const placement = resolveToastPosition(value, theme.direction).replace('-', ' ');
    return { value, label: placement.charAt(0).toUpperCase() + placement.slice(1) };
  });

  return (
    <Block title="Response display settings" sx={{ px: { xs: 1.5, sm: 2 }, pt: 3 }}>
      <Stack spacing={1.5}>
        <CustomTabs
          aria-label="Response type"
          value={severity}
          onChange={(_, next: NotificationSeverity) => setSeverity(next)}
          guardUnsavedChanges={false}
          density="compact"
          slotProps={{
            scroller: { p: 0 },
            flexContainer: {
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 1,
            },
            indicator: { display: 'none' },
            tab: {
              px: 0.75, minWidth: 0, border: 1, borderColor: 'divider',
              borderRadius: 1, typography: 'caption', gap: 0.5,
              '& .MuiSvgIcon-root': { fontSize: '1rem' },
            },
            selected: { bgcolor: 'action.selected', borderColor: 'primary.main', color: 'text.primary' },
          }}
        >
          {notificationSeverities.map((value) => (
            <Tab
              key={value}
              value={value}
              id={`${tabId}-tab-${value}`}
              aria-controls={`${tabId}-panel-${value}`}
              icon={icons[value]}
              iconPosition="start"
              label={notificationLabels[value]}
            />
          ))}
        </CustomTabs>
        {notificationSeverities.map((value) => (
          <Box
            key={value}
            role="tabpanel"
            id={`${tabId}-panel-${value}`}
            aria-labelledby={`${tabId}-tab-${value}`}
            hidden={severity !== value}
            aria-busy={severity === value && (loading || saving)}
          >
            {severity === value && (
              <Stack spacing={1.5}>
                <Box sx={{
                  display: 'grid', gap: 1.25,
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                }}>
                  <CustomSelect
                    fullWidth size="small" name="notificationPresentation" label="Show as"
                    options={presentationOptions} value={rule.presentation} disabled={disabled}
                    onChange={(presentation) => {
                      if (presentation === 'toast' || presentation === 'dialog') {
                        update({ [severity]: { presentation } });
                      }
                    }}
                  />
                  <CustomSelect
                    fullWidth size="small" name="notificationButtons" label="Buttons"
                    options={isToast ? buttonOptions : dialogButtonOptions}
                    value={isToast ? rule.toastButtonMode : rule.dialogButtonMode} disabled={disabled}
                    onChange={(selection) => {
                      const buttonMode = toastButtonModes.find((mode) => mode === selection);
                      if (!buttonMode) return;
                      if (isToast) update({ [severity]: { toastButtonMode: buttonMode } });
                      else if (buttonMode !== 'none') update({ [severity]: { dialogButtonMode: buttonMode } });
                    }}
                  />
                  <CustomSelect
                    fullWidth size="small" name="notificationPosition" label="Position"
                    options={positionOptions}
                    value={isToast ? rule.toastPosition : rule.dialogPosition} disabled={disabled}
                    onChange={(selection) => {
                      const position = toastPositions.find((option) => option === selection);
                      if (position) {
                        update({ [severity]: isToast ? { toastPosition: position } : { dialogPosition: position } });
                      }
                    }}
                  />
                  {isToast && (
                    <CustomSelect
                      fullWidth size="small" name="notificationDisplayTime" label="Display time"
                      options={displayOptions} value={String(rule.toastDisplayTimeMs)} disabled={disabled}
                      onChange={(selection) => {
                        const toastDisplayTimeMs = toastDisplayTimes.find((time) => String(time) === selection);
                        if (toastDisplayTimeMs !== undefined) update({ [severity]: { toastDisplayTimeMs } });
                      }}
                    />
                  )}
                </Box>
                {narrow && !disabled && (
                  <Typography variant="caption" color="text.secondary">
                    Left and right positions are centered on small screens.
                  </Typography>
                )}
                <NotificationPreview severity={severity} rule={rule} narrow={narrow} disabled={disabled} />
              </Stack>
            )}
          </Box>
        ))}
        {(loading || saving) && (
          <Typography role="status" variant="caption">
            {loading ? 'Loading response display settings…' : 'Saving response display settings…'}
          </Typography>
        )}
        {(loadFailed || saveFailed) && (
          <Alert severity="error" action={
            <Button size="small" color="inherit" onClick={loadFailed ? retryLoad : retrySave}>
              Retry
            </Button>
          }>
            {loadFailed ? 'Response display settings could not be loaded.' : 'Response display settings could not be saved.'}
          </Alert>
        )}
      </Stack>
    </Block>
  );
}
