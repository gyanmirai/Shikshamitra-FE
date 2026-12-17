'use client';

import type {
  CommunicationPriorityOption,
  CommunicationPriorityReference,
} from 'src/redux/communication/setting/catalogSettingsApi';

import { Box, TextField, Autocomplete } from '@mui/material';
import { priorityBadgeColors } from 'src/utils/communication-priority-colors';

interface Props {
  options: CommunicationPriorityOption[];
  value: CommunicationPriorityReference | null;
  onChange: (value: CommunicationPriorityOption | null) => void;
  onBlur: () => void;
  loading: boolean;
  error?: boolean;
  helperText?: string;
  required?: boolean;
  testId?: string;
}

export default function CommunicationPrioritySelect({
  options,
  value,
  onChange,
  onBlur,
  loading,
  error,
  helperText,
  required,
  testId,
}: Props) {
  const activeOption = value && options.find((option) => option.id === value.id);
  const visibleOptions = value && !activeOption ? [...options, value] : options;

  return (
    <Autocomplete<CommunicationPriorityReference>
      options={visibleOptions}
      openOnFocus
      getOptionDisabled={(option) => !options.some((active) => active.id === option.id)}
      value={activeOption || value}
      loading={loading}
      fullWidth
      isOptionEqualToValue={(option, selected) => option.id === selected.id}
      getOptionLabel={(option) => option.name}
      onChange={(_event, selected) => {
        onChange(options.find((option) => option.id === selected?.id) ?? null);
      }}
      onBlur={onBlur}
      renderOption={({ key, ...props }, option) => (
        <Box key={key} component="li" {...props}>
          <Box
            component="span"
            aria-hidden
            sx={{
              width: 10,
              height: 10,
              flexShrink: 0,
              borderRadius: '50%',
              mr: 1,
              bgcolor: priorityBadgeColors[option.badgeColor ?? 'neutral'],
            }}
          />
          {option.name}
        </Box>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          label="Priority"
          required={required}
          size="small"
          error={error}
          helperText={helperText}
          slotProps={{ htmlInput: { ...params.inputProps, 'data-testid': testId } }}
        />
      )}
    />
  );
}
