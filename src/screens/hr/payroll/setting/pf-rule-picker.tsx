import type { PfRuleOption } from 'src/redux/PF/PFApi';
import type { AutocompleteInputChangeReason } from '@mui/material/Autocomplete';

import { useState, useEffect } from 'react';
import { Button, TextField, Autocomplete } from '@mui/material';
import { useGetPFQuery, useGetPFRuleQuery } from 'src/redux/PF/PFApi';

export function usePfRuleOptions(month: string, value: string, enabled: boolean) {
  const skip = !enabled || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  const catalogue = useGetPFQuery({ effectiveMonth: month }, { skip });
  const items: PfRuleOption[] = catalogue.currentData?.items ?? [];
  const option = items.find((item) => item.id === value);
  const selected = useGetPFRuleQuery(value, { skip: skip || !value || Boolean(option) });
  const rule = option ?? selected.currentData;
  const selectedError = selected.error;
  const missingRule = selectedError && 'status' in selectedError && selectedError.status === 404;
  const firstDay = `${month}-01`;
  const valid = Boolean(
    rule?.isActive &&
    rule.effectiveFrom.slice(0, 10) <= firstDay &&
    (!rule.effectiveTo || rule.effectiveTo.slice(0, 10) >= firstDay) &&
    (rule.employeePercentage > 0 || rule.employerPercentage > 0)
  );

  return {
    items,
    rule,
    valid,
    pending: catalogue.isFetching || selected.isFetching,
    failed: catalogue.isError,
    selectedFailed: selected.isError && !missingRule,
    onlyRuleId: catalogue.currentData?.totalCount === 1 ? items[0]?.id : undefined,
    refresh: async () => {
      if (skip) return;
      await Promise.all([
        catalogue.refetch().unwrap(),
        ...(value && !option && !selected.isUninitialized ? [selected.refetch().unwrap()] : []),
      ]);
    },
  };
}

type Props = {
  id: string;
  label: string;
  month: string;
  value: string;
  options: ReturnType<typeof usePfRuleOptions>;
  onChange: (id: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  validationError?: string | false;
};

export function PfRulePicker({
  id,
  label,
  month,
  value,
  options,
  onChange,
  onBlur,
  disabled,
  validationError,
}: Props) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const term = input.trim();
  useEffect(() => {
    const timer = setTimeout(() => setSearch(term), 250);
    return () => clearTimeout(timer);
  }, [term]);
  const results = useGetPFQuery(
    { effectiveMonth: month, search },
    {
      skip: !open || !search || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month),
    }
  );
  const choices: Pick<PfRuleOption, 'id' | 'name' | 'code'>[] = term
    ? term === search
      ? (results.currentData?.items ?? [])
      : []
    : options.items;
  const selection = options.rule ?? (value ? { id: value, name: 'Saved PF rule', code: '' } : null);
  const unavailable = Boolean(value && !options.valid && !options.pending);
  const failed = options.failed || results.isError;
  const handleInput = (_: unknown, next: string, reason: AutocompleteInputChangeReason) =>
    setInput(reason === 'input' ? next : '');

  return (
    <Autocomplete
      id={id}
      size="small"
      fullWidth
      disabled={disabled}
      value={selection}
      options={choices}
      filterOptions={(items) => items}
      isOptionEqualToValue={(option, selected) => option.id === selected.id}
      getOptionLabel={(option) => option.name}
      renderOption={(props, option) => {
        const { key, ...attributes } = props;
        return (
          <li key={key} {...attributes}>
            {option.name}
            {option.code ? ` · ${option.code}` : ''}
          </li>
        );
      }}
      loading={options.pending || Boolean(term && (term !== search || results.isFetching))}
      noOptionsText={failed ? 'PF rules could not be loaded.' : 'No eligible PF rules found.'}
      onOpen={() => setOpen(true)}
      onClose={() => {
        setOpen(false);
        setInput('');
      }}
      onInputChange={handleInput}
      onChange={(_, next) => onChange(next?.id ?? '')}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          name="pfRuleId"
          onBlur={onBlur}
          error={Boolean(validationError || unavailable || failed)}
          helperText={
            validationError ||
            (failed || options.selectedFailed ? (
              <>
                PF rule details could not be loaded.{' '}
                <Button
                  size="small"
                  onClick={() => {
                    const refresh = results.isError
                      ? results.refetch().unwrap()
                      : options.refresh();
                    refresh.catch(() => undefined);
                  }}
                >
                  Retry
                </Button>
              </>
            ) : unavailable ? (
              'This PF rule is unavailable for the selected month. Choose an eligible rule.'
            ) : (
              'Search eligible rules by name or code.'
            ))
          }
        />
      )}
    />
  );
}
