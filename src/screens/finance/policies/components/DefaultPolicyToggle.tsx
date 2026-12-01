'use client';

import { useId } from 'react';
import { Label } from 'src/components/label';
import { alpha } from '@mui/material/styles';

import { Box, Card, Stack, Switch, Typography, FormControlLabel, IconButton } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';

interface DefaultPolicyToggleProps {
  policyLabel: string;
  status: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  automaticallyDefault?: boolean;
  currentDefault?: boolean;
  compact?: boolean;
  descriptionDisplay?: 'inline' | 'tooltip';
}

export default function DefaultPolicyToggle({
  policyLabel,
  status,
  checked: explicitlyChecked,
  onChange,
  automaticallyDefault = false,
  currentDefault = false,
  compact = false,
  descriptionDisplay = 'inline',
}: DefaultPolicyToggleProps) {
  const automaticNoteId = useId();
  // The server applies the automatic default during save. Only explicit choices request a replacement.
  const automatic = status === 'Active' && automaticallyDefault && !currentDefault;
  const checked = explicitlyChecked || automatic;
  const label = descriptionDisplay === 'tooltip' ? 'Set as default' : `Default ${policyLabel} Policy`;
  const helpText = currentDefault
    ? 'Designate another Active policy as Default before removing this default or archiving this policy.'
    : status !== 'Active'
      ? 'Only an Active policy can be selected as the default.'
      : 'Sets this policy as the academic-year default. If there is no active default, the first active policy becomes the default automatically.';

  const disabled = status !== 'Active' || currentDefault || automatic;

  return (
    <Box sx={{ height: compact ? '100%' : undefined }}>
      <Card
        variant="outlined"
        aria-disabled={disabled}
        sx={{
          p: compact ? 0.5 : 2,
          height: compact ? '100%' : undefined,
          display: 'flex',
          alignItems: 'center',
          borderRadius: 1.5,
          bgcolor: (theme) =>
            checked ? alpha(theme.palette.primary.main, 0.05) : 'background.neutral',
          borderColor: (theme) =>
            checked ? alpha(theme.palette.primary.main, 0.4) : theme.palette.divider,
          boxShadow: (theme) =>
            checked ? `0 0 0 1px ${alpha(theme.palette.primary.main, 0.2)}` : 'none',
          transition: 'all 0.2s ease',
          cursor: disabled ? 'not-allowed' : 'pointer',
          '&:hover': disabled
            ? undefined
            : {
                borderColor: (theme) =>
                  checked ? 'primary.main' : alpha(theme.palette.text.primary, 0.2),
              },
        }}
        onClick={() => {
          if (!disabled) onChange(!checked);
        }}
      >
        <FormControlLabel
          disabled={disabled}
          sx={{ m: 0, flex: 1, minWidth: 0 }}
          onClick={(event) => event.stopPropagation()}
          control={
            <Switch
              size="small"
              checked={checked}
              onChange={(_event, value) => onChange(value)}
              color="primary"
              slotProps={{
                input: automatic
                  ? { 'aria-label': label, 'aria-describedby': automaticNoteId }
                  : undefined,
              }}
              sx={{ mr: 1 }}
            />
          }
          label={
            <Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle2" fontWeight={600} color="text.primary">
                  {label}
                </Typography>
                {checked && descriptionDisplay === 'inline' && (
                  <Label color="primary" sx={{ height: 18, fontSize: '0.65rem' }}>
                    Default Selected
                  </Label>
                )}
              </Stack>
              {automatic && (
                <Typography
                  id={automaticNoteId}
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block' }}
                >
                  The first active policy is set as default automatically.
                </Typography>
              )}
            </Box>
          }
        />
        {descriptionDisplay === 'tooltip' && (
          <CustomTooltip subtleShadow arrow placement="right" title={helpText}>
            <IconButton
              size="small"
              aria-label={`Default ${policyLabel.toLowerCase()} policy information`}
              onClick={(event) => event.stopPropagation()}
            >
              <Iconify icon="lucide:info" width={16} sx={{ color: 'info.main' }} aria-hidden />
            </IconButton>
          </CustomTooltip>
        )}
      </Card>
    </Box>
  );
}
