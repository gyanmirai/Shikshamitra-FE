import type { Ref } from 'react';

import Box from '@mui/material/Box';
import { GlobalIcons } from 'src/utils/icons';
import TextField from '@mui/material/TextField';
import { Iconify } from 'src/components/iconify';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import { searchInputFocus } from 'src/theme/styles/search-input-focus';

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
            <InputAdornment
              position="start"
              sx={{
                justifyContent: 'center',
                width: 28,
                height: 28,
                maxHeight: 'none',
                flexShrink: 0,
                mr: 1,
                borderRadius: 1,
                bgcolor: 'action.hover',
                color: 'text.secondary',
              }}
            >
              <Iconify icon={GlobalIcons.search} width={18} aria-hidden />
            </InputAdornment>
          ),
          endAdornment: (
            <InputAdornment position="end" sx={{ ml: 0.5 }}>
              {query ? (
                <IconButton
                  aria-label="Clear search"
                  onClick={onClear}
                  size="small"
                  sx={{ width: compact ? 44 : 32, height: compact ? 44 : 32 }}
                >
                  <Iconify icon={GlobalIcons.cancel} width={16} />
                </IconButton>
              ) : (
                !compact &&
                !open && (
                  <Box
                    component="kbd"
                    aria-hidden
                    sx={{
                      display: 'grid',
                      placeItems: 'center',
                      width: 24,
                      height: 22,
                      typography: 'caption',
                      fontWeight: 'fontWeightMedium',
                      borderRadius: 0.75,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: 'background.paper',
                      color: 'text.secondary',
                    }}
                  >
                    /
                  </Box>
                )
              )}
            </InputAdornment>
          ),
        },
      }}
      sx={(theme) => {
        const { borderColor, ...focus } = searchInputFocus(theme);
        return {
          '& .MuiOutlinedInput-root': {
            minHeight: 44,
            px: 0.875,
            borderRadius: 1.5,
            bgcolor: 'action.hover',
            '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
            '&:hover': {
              bgcolor: 'action.focus',
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'text.secondary' },
            },
            '&.Mui-focused': {
              ...focus,
              '& .MuiOutlinedInput-notchedOutline': { borderColor },
            },
          },
          '& .MuiOutlinedInput-input': {
            py: 1,
            fontSize: compact ? 16 : undefined,
            '&::placeholder': { color: 'text.secondary', opacity: 1 },
          },
          '& input::-webkit-search-cancel-button': { display: 'none' },
        };
      }}
    />
  );
}
