import type { ReactNode } from 'react';

import { useId } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  Alert,
  Stack,
  Button,
  Checkbox,
  Skeleton,
  FormLabel,
  FormControl,
  FormHelperText,
  FormControlLabel,
} from '@mui/material';

interface ChannelChoice {
  id: string;
  label: ReactNode;
  checked: boolean;
  onChange: () => void;
}

export default function CommunicationChannelChoices({
  choices,
  loading,
  loadError,
  empty,
  retry,
  descriptionTooltip,
  required = false,
  error,
  hideErrorText = false,
  name,
  onBlur,
  action,
  sideControl,
  children,
}: {
  choices: ChannelChoice[];
  loading: boolean;
  loadError: boolean;
  empty: boolean;
  retry: () => void;
  descriptionTooltip: string;
  required?: boolean;
  error?: string;
  hideErrorText?: boolean;
  name?: string;
  onBlur?: () => void;
  action?: ReactNode;
  sideControl?: ReactNode;
  children?: ReactNode;
}) {
  const labelId = useId();
  const errorId = useId();
  return (
    <FormSectionCard
      title="Channels"
      icon={GlobalIcons.sendNotification}
      descriptionTooltip={descriptionTooltip}
      action={action}
      actionFullWidthOnMobile
    >
      {!loading && loadError && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={retry}>
              Retry
            </Button>
          }
        >
          Could not load configured delivery channels.
        </Alert>
      )}
      {!loading && !loadError && empty && (
        <Alert severity="info">No delivery channels are configured.</Alert>
      )}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'flex-end' }}
        gap={1}
      >
        <ShakingTextField error={Boolean(error)} sx={{ width: 1, minWidth: 0, flex: { sm: 1 } }}>
          <FormControl required={required} error={Boolean(error)} fullWidth>
            <FormLabel id={labelId}>Delivery channels</FormLabel>
            {loading ? (
              <Stack
                role="status"
                aria-label="Loading delivery channels"
                aria-busy="true"
                direction="row"
                flexWrap="wrap"
                gap={1}
                sx={{ py: 0.5 }}
              >
                {[1, 2, 3].map((channel) => (
                  <Skeleton aria-hidden key={channel} variant="rounded" width={96} height={28} />
                ))}
              </Stack>
            ) : (
              <Stack
                direction="row"
                flexWrap="wrap"
                gap={1}
                role="group"
                id={name ? `${name}-group` : undefined}
                aria-labelledby={labelId}
                aria-describedby={error ? errorId : undefined}
                data-announcement-invalid={Boolean(error)}
                tabIndex={error ? -1 : undefined}
              >
                {choices.map(({ id, label, checked, onChange }) => (
                  <FormControlLabel
                    key={id}
                    control={
                      <Checkbox checked={checked} name={name} onBlur={onBlur} onChange={onChange} />
                    }
                    label={label}
                  />
                ))}
              </Stack>
            )}
            {error && (
              <FormHelperText
                id={errorId}
                sx={hideErrorText ? { position: 'absolute', clipPath: 'inset(50%)' } : undefined}
              >
                {error}
              </FormHelperText>
            )}
          </FormControl>
        </ShakingTextField>
        {sideControl}
      </Stack>
      {children}
    </FormSectionCard>
  );
}
