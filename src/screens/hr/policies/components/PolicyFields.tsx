import type { SelectChangeEvent } from '@mui/material/Select';

import React from 'react';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import {
  Box,
  Paper,
  Stack,
  Select,
  Switch,
  TextField,
  Typography,
  IconButton,
  FormControl,
  FormControlLabel,
} from '@mui/material';

export function InfoTooltipIcon({ title, label }: { title: string; label?: string }) {
  return (
    <CustomTooltip subtleShadow arrow placement="right" sx={{ textAlign: 'justify' }} title={title}>
      <IconButton
        type="button"
        size="small"
        aria-label={label || `Help: ${title}`}
        sx={{ p: 0.5, color: 'info.main', flexShrink: 0 }}
      >
        <Iconify icon="lucide:info" width={16} height={16} aria-hidden />
      </IconButton>
    </CustomTooltip>
  );
}

export function PolicySection({
  title,
  description,
  help,
  compact = false,
  children,
}: {
  title: string;
  description?: string;
  help?: string;
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Paper
      variant="outlined"
      sx={{
        p: compact ? { xs: 2, sm: 2.25 } : { xs: 2, sm: 2.5 },
        bgcolor: 'background.paper',
        borderColor: (theme) =>
          theme.palette.mode === 'dark' ? 'rgba(145, 158, 171, 0.24)' : 'divider',
        borderRadius: 1,
      }}
    >
      <Stack spacing={compact ? 1.5 : 2}>
        <Box>
          <Stack direction="row" spacing={0.75} alignItems="center">
            <Typography variant="subtitle1" sx={{ lineHeight: 1.35 }}>
              {title}
            </Typography>
            {help ? <InfoTooltipIcon title={help} /> : null}
          </Stack>
          {description ? (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 720 }}>
              {description}
            </Typography>
          ) : null}
        </Box>
        {children}
      </Stack>
    </Paper>
  );
}

export function DrawerFormGrid({
  children,
  columns = 2,
  alignItems = 'flex-start',
  rowGap = 2,
}: {
  children: React.ReactNode;
  columns?: 2 | 3 | 4;
  alignItems?: 'center' | 'flex-start';
  rowGap?: number;
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          sm: `repeat(${columns}, minmax(0, 1fr))`,
        },
        columnGap: 2,
        rowGap,
        alignItems,
      }}
    >
      {children}
    </Box>
  );
}

export function FieldLabel({ label, help }: { label: React.ReactNode; help?: string }) {
  return (
    <Stack component="span" direction="row" spacing={0.5} alignItems="center">
      <Box component="span">{label}</Box>
      {help ? <InfoTooltipIcon title={help} /> : null}
    </Stack>
  );
}

export function DrawerField({
  label,
  help,
  helperText,
  children,
  inputId,
}: {
  label: React.ReactNode;
  help?: string;
  helperText?: React.ReactNode;
  children: React.ReactNode;
  inputId?: string;
}) {
  const generatedId = React.useId();
  const id = inputId || generatedId;
  const labelId = `${id}-label`;
  const descriptionId = helperText || help ? `${id}-description` : undefined;
  const fields = React.Children.map(children, (child) => {
    if (!React.isValidElement(child) || child.type !== TextField) return child;
    const field = child as React.ReactElement<React.ComponentProps<typeof TextField>>;
    return React.cloneElement(field, {
      id,
      inputProps: {
        ...field.props.inputProps,
        'aria-labelledby': labelId,
        'aria-describedby':
          [
            descriptionId,
            field.props.helperText ? `${id}-helper-text` : undefined,
            field.props.inputProps?.['aria-describedby'],
          ]
            .filter(Boolean)
            .join(' ') || undefined,
      },
    });
  });
  return (
    <Stack spacing={0.75} sx={{ minWidth: 0 }}>
      <Stack direction="row" spacing={0.5} alignItems="center">
        <Typography
          component="label"
          id={labelId}
          htmlFor={id}
          variant="caption"
          color="text.secondary"
          sx={{ lineHeight: 1.2 }}
        >
          {label}
        </Typography>
        {help ? <InfoTooltipIcon title={help} /> : null}
      </Stack>
      {fields}
      {helperText || help ? (
        <Typography
          id={descriptionId}
          variant="caption"
          color="text.secondary"
          sx={{ lineHeight: 1.35 }}
        >
          {helperText || help}
        </Typography>
      ) : null}
    </Stack>
  );
}

export function DrawerSelectField({
  label,
  help,
  value,
  onChange,
  children,
  disabled,
}: {
  label: React.ReactNode;
  help?: string;
  value: string;
  onChange: (event: SelectChangeEvent<string>) => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  const id = React.useId();
  return (
    <DrawerField label={label} help={help} inputId={id}>
      <FormControl fullWidth size="small" disabled={disabled}>
        <Select
          id={id}
          labelId={`${id}-label`}
          inputProps={{ 'aria-describedby': help ? `${id}-description` : undefined }}
          value={value}
          onChange={onChange}
        >
          {children}
        </Select>
      </FormControl>
    </DrawerField>
  );
}

export function DrawerSwitchField({
  label,
  help,
  checked,
  onChange,
  disabled,
  compact = false,
}: {
  label: React.ReactNode;
  help?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
}) {
  return (
    <Box
      sx={{
        minHeight: compact ? 40 : 65,
        display: 'flex',
        alignItems: compact ? 'center' : 'flex-end',
      }}
    >
      <FormControlLabel
        sx={{ m: 0 }}
        control={
          <Switch
            checked={checked}
            disabled={disabled}
            onChange={(event) => onChange(event.target.checked)}
          />
        }
        label={label}
      />
      {help ? <InfoTooltipIcon title={help} /> : null}
    </Box>
  );
}
