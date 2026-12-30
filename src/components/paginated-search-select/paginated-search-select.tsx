import type { PaperProps } from '@mui/material/Paper';

import React from 'react';
import TextField from '@mui/material/TextField';
import Autocomplete from '@mui/material/Autocomplete';
import CircularProgress from '@mui/material/CircularProgress';
import { Box, Paper, Button, Typography } from '@mui/material';

import { SearchNotFound } from '../search-not-found';
import { usePaginatedSearch } from './use-paginated-search';

import type { PaginatedSearchSelectProps } from './types';

type SearchResultsPaperProps = PaperProps & {
  searchError?: string | null;
  retry?: () => void;
  retryDisabled?: boolean;
};

function SearchResultsPaper({
  children,
  searchError,
  retry,
  retryDisabled,
  ...props
}: SearchResultsPaperProps) {
  return (
    <Paper {...props}>
      {children}
      {searchError && (
        <Box sx={{ p: 1, borderTop: 1, borderColor: 'divider' }}>
          <Button
            size="small"
            disabled={retryDisabled}
            onMouseDown={(event) => event.preventDefault()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
            }}
            onClick={retry}
          >
            Retry results
          </Button>
        </Box>
      )}
    </Paper>
  );
}

export function PaginatedSearchSelect<
  T,
  Multiple extends boolean | undefined = undefined,
  DisableClearable extends boolean | undefined = undefined,
  FreeSolo extends boolean | undefined = undefined,
>({
  label,
  inputAriaLabelledBy,
  inputAriaDescribedBy,
  name,
  required,
  fetchOptions,
  minChars = 2,
  debounceMs = 400,
  submitOnEnter = false,
  onKeyDown,
  placeholder,
  helperText,
  noOptionsText,
  error,
  isLoading,
  loadingLabel = 'Loading options',
  clearSearchOnOpen = false,
  searchOnValueReset = true,
  getOptionLabel,
  getOptionKey,
  renderOption,
  onHighlightChange,
  ...props
}: PaginatedSearchSelectProps<T, Multiple, DisableClearable, FreeSolo>) {
  const {
    options,
    loading: internalLoading,
    inputValue,
    handleInputChange,
    submitTyping,
    loadMore,
    error: searchError,
    retry,
  } = usePaginatedSearch<T>({
    fetchOptions,
    minChars,
    debounceMs,
  });

  const loading = internalLoading || isLoading;
  const [open, setOpen] = React.useState(false);
  const fieldHelp = helperText || (searchError && <span role="alert">{searchError}</span>);

  const getOptionText = React.useCallback(
    (option: T | string) => {
      if (getOptionLabel) {
        return getOptionLabel(option as T);
      }

      if (typeof option === 'string') {
        return option;
      }

      const optionRecord = option as Record<string, unknown> | null;
      return String(optionRecord?.label ?? optionRecord?.name ?? optionRecord?.title ?? '');
    },
    [getOptionLabel]
  );

  const getStableOptionKey = React.useCallback(
    (option: T | string) => {
      if (getOptionKey) {
        return getOptionKey(option as T);
      }

      if (typeof option === 'string') {
        return option;
      }

      const optionRecord = option as Record<string, unknown> | null;
      const explicitKey =
        optionRecord?.id ?? optionRecord?.value ?? optionRecord?.key ?? optionRecord?.code;

      if (explicitKey !== undefined && explicitKey !== null) {
        return String(explicitKey);
      }

      return getOptionText(option);
    },
    [getOptionKey, getOptionText]
  );

  const handleScroll = (event: React.UIEvent<HTMLUListElement>) => {
    const listboxNode = event.currentTarget;
    const position = listboxNode.scrollTop + listboxNode.offsetHeight;
    // Trigger loadMore when within 20px of the bottom
    if (position + 20 >= listboxNode.scrollHeight) {
      loadMore();
    }
  };

  return (
    <Autocomplete
      open={open}
      onOpen={(event) => {
        // Typing into a focused, closed picker already supplied the new search.
        if (clearSearchOnOpen && (searchOnValueReset || event.type !== 'change')) {
          handleInputChange('', '');
        } else if (searchError) retry();
        setOpen(true);
      }}
      onClose={() => {
        setOpen(false);
        if (clearSearchOnOpen && props.value && !Array.isArray(props.value)) {
          handleInputChange(getOptionText(props.value as T), searchOnValueReset ? undefined : '');
        }
      }}
      openOnFocus
      options={options || []}
      loading={loading}
      slots={{ paper: SearchResultsPaper }}
      slotProps={{
        paper: { searchError, retry, retryDisabled: Boolean(loading) } as SearchResultsPaperProps,
      }}
      inputValue={inputValue}
      getOptionLabel={getOptionText}
      getOptionKey={getStableOptionKey}
      renderOption={(optionProps, option, state, ownerState) => {
        const { key: optionKey, ...restOptionProps } = optionProps;
        const stableKey = getStableOptionKey(option) ?? optionKey;

        if (renderOption) {
          return renderOption({ ...restOptionProps, key: stableKey }, option, state, ownerState);
        }

        return (
          <li key={stableKey} {...restOptionProps}>
            {getOptionText(option)}
          </li>
        );
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (
          !submitOnEnter ||
          !open ||
          event.key !== 'Enter' ||
          event.defaultPrevented ||
          event.defaultMuiPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey
        )
          return;
        if (event.nativeEvent.isComposing || event.keyCode === 229) {
          event.defaultMuiPrevented = true;
          return;
        }
        // A held Enter must not select a result that just arrived.
        if (event.repeat || submitTyping()) {
          event.preventDefault();
          event.defaultMuiPrevented = true;
        }
      }}
      onInputChange={(_, newInputValue, reason) => {
        if (reason === 'input') handleInputChange(newInputValue, undefined, submitOnEnter);
        if (reason === 'reset')
          handleInputChange(newInputValue, searchOnValueReset ? undefined : '');
        if (reason === 'clear') {
          handleInputChange('');
        }
      }}
      onHighlightChange={(event, option, reason) => {
        onHighlightChange?.(event, option, reason);
        // Keyboard navigation does not reliably fire the list's scroll event.
        if (reason === 'keyboard' && option && option === options.at(-1)) loadMore();
      }}
      ListboxProps={{
        onScroll: handleScroll,
        style: { maxHeight: 300 },
      }}
      //   Ensure we don't show "No options" when we are just waiting for the user to type
      noOptionsText={
        searchError ? (
          <Typography variant="body2" color="error.main" sx={{ p: 2 }}>
            Results are unavailable. Retry below.
          </Typography>
        ) : noOptionsText !== undefined ? (
          noOptionsText
        ) : inputValue.length < minChars ? (
          <Box p={2} textAlign="center">
            <Typography variant="body2" color="text.secondary">
              Type at least {minChars} {minChars === 1 ? 'character' : 'characters'} to search...
            </Typography>
          </Box>
        ) : loading ? (
          <Box display="flex" justifyContent="center" p={2}>
            <CircularProgress size={16} aria-label={loadingLabel} />
          </Box>
        ) : options?.length === 0 ? (
          <SearchNotFound query={inputValue} />
        ) : undefined
      }
      renderInput={(params) => (
        <TextField
          {...params}
          inputProps={{
            ...params.inputProps,
            'aria-labelledby': inputAriaLabelledBy ?? params.inputProps['aria-labelledby'],
            'aria-describedby':
              [
                inputAriaDescribedBy,
                params.inputProps['aria-describedby'],
                fieldHelp ? `${params.id}-helper-text` : undefined,
              ]
                .filter(Boolean)
                .join(' ') || undefined,
          }}
          label={label}
          name={name}
          required={required}
          placeholder={placeholder}
          error={error}
          helperText={fieldHelp}
          InputProps={{
            ...params.InputProps,
            endAdornment: (
              <>
                {loading ? (
                  <CircularProgress color="inherit" size={16} aria-label={loadingLabel} />
                ) : null}
                {params.InputProps.endAdornment}
              </>
            ),
          }}
        />
      )}
      {...props}
    />
  );
}
