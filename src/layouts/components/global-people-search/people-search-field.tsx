import type { Ref } from 'react';

import Box from '@mui/material/Box';
import { GlobalIcons } from 'src/utils/icons';
import TextField from '@mui/material/TextField';
import { Iconify } from 'src/components/iconify';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';

import { peopleSearchMaxLength } from './use-people-search';

type Props = {
  label: string;
  query: string;
  compact: boolean;
  panelId: string;
  open: boolean;
  inputRef: Ref<HTMLInputElement>;
  onOpen: () => void;
  onQueryChange: (value: string) => void;
  onClear: () => void;
};

export function PeopleSearchField({
  label,
  query,
  compact,
  panelId,
  open,
  inputRef,
  onOpen,
  onQueryChange,
  onClear,
}: Props) {
  return (
    <TextField
      autoFocus={compact}
      fullWidth
      type="search"
      size="small"
      placeholder={label}
      value={query}
      onClick={onOpen}
      onChange={(event) => onQueryChange(event.target.value)}
      inputRef={inputRef}
      slotProps={{
        htmlInput: {
          maxLength: peopleSearchMaxLength,
          autoComplete: 'off',
          'aria-label': label,
          'aria-controls': open ? panelId : undefined,
          'aria-keyshortcuts': compact ? undefined : '/',
        },
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <Iconify icon={GlobalIcons.search} width={17} />
            </InputAdornment>
          ),
          endAdornment: (
            <InputAdornment position="end" sx={{ gap: 0.5 }}>
              {query && (
                <IconButton
                  aria-label="Clear search"
                  onClick={onClear}
                  size="small"
                  sx={{ minWidth: compact ? 44 : undefined, minHeight: compact ? 44 : undefined }}
                >
                  <Iconify icon={GlobalIcons.cancel} width={16} />
                </IconButton>
              )}
              {!compact && !open && (
                <Box
                  component="kbd"
                  aria-hidden
                  sx={{
                    typography: 'caption',
                    px: 0.5,
                    borderRadius: 0.5,
                    border: '1px solid',
                    borderColor: 'divider',
                    color: 'text.secondary',
                  }}
                >
                  /
                </Box>
              )}
            </InputAdornment>
          ),
        },
      }}
      sx={{
        '& .MuiInputBase-root': { bgcolor: 'background.paper', minHeight: 44, borderRadius: 1.5 },
        '& input::-webkit-search-cancel-button': { display: 'none' },
        ...(compact && { '& input': { fontSize: 16 } }),
      }}
    />
  );
}
