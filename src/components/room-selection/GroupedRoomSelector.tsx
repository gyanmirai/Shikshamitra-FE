import { Chip, TextField, Autocomplete, createFilterOptions } from '@mui/material';

import { renderRoomGroup, renderRoomOption } from './room-option-renderers';

import type { RoomOption } from './roomOptions';

interface GroupedRoomSelectorProps {
  name?: string;
  required?: boolean;
  label: string;
  options: RoomOption[];
  value: RoomOption | RoomOption[] | null;
  multiple?: boolean;
  loading?: boolean;
  disabled?: boolean;
  showRoomNameOnly?: boolean;
  chipVariant?: 'filled' | 'soft';
  noOptionsText?: string;
  error?: boolean;
  helperText?: string;
  onBlur?: React.FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onChange: (value: RoomOption | RoomOption[] | null) => void;
}

const filterRooms = createFilterOptions<RoomOption>({ stringify: (option) => option.label });

export function GroupedRoomSelector({
  name,
  required = false,
  label,
  options,
  value,
  multiple = false,
  loading = false,
  disabled = false,
  showRoomNameOnly = false,
  chipVariant = 'filled',
  noOptionsText,
  error = false,
  helperText = '',
  onBlur,
  onChange,
}: GroupedRoomSelectorProps) {
  return (
    <Autocomplete<RoomOption, boolean, false, false>
      fullWidth
      multiple={multiple}
      disableCloseOnSelect={multiple}
      size="small"
      loading={loading}
      disabled={disabled}
      noOptionsText={noOptionsText}
      options={options}
      value={value}
      groupBy={(option) => option.group}
      getOptionKey={(option) => option.id}
      getOptionLabel={(option) => (showRoomNameOnly ? option.roomName : option.label)}
      filterOptions={filterRooms}
      isOptionEqualToValue={(option, selected) => option.id === selected.id}
      onChange={(_event, nextValue) => onChange(nextValue)}
      slotProps={{
        paper: {
          sx: { mt: 0.5, border: '1px solid', borderColor: 'divider', maxHeight: 360 },
        },
      }}
      renderGroup={renderRoomGroup}
      renderOption={renderRoomOption}
      renderTags={(tagValues, getTagProps) =>
        tagValues.map((option, index) => {
          const { key, ...tagProps } = getTagProps({ index });
          return (
            <Chip
              key={key}
              {...tagProps}
              label={option.roomName}
              size="small"
              color="default"
              variant={chipVariant}
            />
          );
        })
      }
      renderInput={(params) => (
        <TextField
          {...params}
          name={name}
          label={label}
          onBlur={onBlur}
          inputProps={{ ...params.inputProps, 'aria-required': required }}
          InputLabelProps={{ required }}
          error={error}
          helperText={helperText}
          slotProps={{ formHelperText: { sx: { fontWeight: error ? 600 : 400 } } }}
        />
      )}
    />
  );
}
