import type { ChangeEvent } from 'react';
import type { TextFieldProps } from '@mui/material';

import { useRef } from 'react';
import { useForkRef } from '@mui/material/utils';
import { TextField, IconButton } from '@mui/material';

import { Iconify } from '../../iconify';

type TableSearchProps = {
  searchValue: string;
  onSearch: (event: ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
  searchFieldProps?: TextFieldProps;
};

export function TableSearch({
  searchValue,
  onSearch,
  onClear,
  searchFieldProps,
}: TableSearchProps) {
  const { inputRef, inputProps, InputProps, sx, ...field } = searchFieldProps ?? {};
  const input = useRef<HTMLInputElement>(null);
  const ref = useForkRef(input, inputRef);

  return (
    <TextField
      size="small"
      placeholder="Search..."
      value={searchValue}
      onChange={onSearch}
      {...field}
      inputRef={ref}
      inputProps={{ 'aria-label': 'Search table', ...inputProps }}
      InputProps={{
        startAdornment: (
          <Iconify
            icon="solar:magnifer-linear"
            width={18}
            sx={{ mr: 1, color: 'text.secondary' }}
          />
        ),
        endAdornment: searchValue ? (
          <IconButton
            size="small"
            aria-label="Clear search"
            disabled={field.disabled}
            onClick={() => {
              onClear();
              input.current?.focus();
            }}
          >
            <Iconify icon="mingcute:close-line" width={18} />
          </IconButton>
        ) : undefined,
        ...InputProps,
      }}
      sx={[{ width: { xs: '100%', sm: 300 } }, ...(Array.isArray(sx) ? sx : [sx])]}
    />
  );
}
