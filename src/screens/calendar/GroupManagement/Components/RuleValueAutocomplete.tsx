import type { ApiFilterField } from './AdditionalFilters';

import { useMemo, useCallback } from 'react';
import { TextField, Autocomplete } from '@mui/material';
import CreateTableDropdown from 'src/components/customAutoComplete';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { useLazyGetGroupRuleValuesQuery } from 'src/redux/calendar/GroupManagement/groupManagementApi';

type RuleValue = { value: string; label: string };

type ValueProps = {
  field: ApiFilterField;
  value: string;
  onChange: (value: string) => void;
  academicYearId: string;
  memberType: 0 | 1;
  operator: number;
  name?: string;
  errorMessage?: string;
};

function SearchableRuleValue({
  field,
  value,
  onChange,
  academicYearId,
  memberType,
  operator,
  name,
  errorMessage,
}: ValueProps) {
  const [getValues] = useLazyGetGroupRuleValuesQuery();
  const selected = useMemo(() => (value ? { value, label: value } : null), [value]);
  const fetchOptions = useCallback(
    async (query: string, page: number) => {
      const pageSize = 20;
      const result = await getValues(
        {
          academicYearId,
          memberType,
          field: field.fieldValue,
          search: query || undefined,
          skipCount: (page - 1) * pageSize,
          maxResultCount: pageSize,
        },
        true
      ).unwrap();
      return { data: result.items, hasMore: page * pageSize < result.totalCount };
    },
    [academicYearId, field.fieldValue, getValues, memberType]
  );
  const allowsPattern = operator === 2 || operator === 3 || operator === 4;

  return (
    <PaginatedSearchSelect<RuleValue>
      label="Value"
      name={name}
      error={Boolean(errorMessage)}
      helperText={errorMessage}
      size="small"
      placeholder={`Search ${field.name.toLowerCase()}`}
      fetchOptions={fetchOptions}
      minChars={0}
      clearSearchOnOpen
      searchOnValueReset={false}
      value={selected}
      getOptionLabel={(option) => option.label}
      getOptionKey={(option) => option.value}
      isOptionEqualToValue={(option, selected) => option.value === selected.value}
      filterOptions={(options, { inputValue }) => {
        const literal = inputValue.trim();
        return allowsPattern && literal && !options.some((option) => option.value === literal)
          ? [{ value: literal, label: `Use “${literal}”` }, ...options]
          : options;
      }}
      onChange={(_, option) => onChange(option?.value ?? '')}
      fullWidth
    />
  );
}

export function RuleValueAutocomplete(props: ValueProps) {
  const { field, value, onChange, operator, name, errorMessage } = props;
  if (field.type === 'String') return <SearchableRuleValue {...props} />;

  if (field.type === 'Enum' || field.type === 'Boolean') {
    const multiple = operator === 9;
    const selected = multiple ? value.split(',').filter(Boolean) : value || null;
    const options = field.options ?? [];
    return (
      <Autocomplete<string, boolean, false, false>
        fullWidth
        size="small"
        multiple={multiple}
        options={options.map((option) => option.value)}
        value={selected}
        getOptionLabel={(option) => options.find((item) => item.value === option)?.label ?? option}
        onChange={(_, next) => onChange(Array.isArray(next) ? next.join(',') : (next ?? ''))}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Value"
            name={name}
            error={Boolean(errorMessage)}
            helperText={errorMessage}
          />
        )}
      />
    );
  }

  const isDate = field.type === 'Date';
  const maxValue = field.field === 'PublishedExamPercentage' ? 100 : Number.MAX_VALUE;
  return (
    <CreateTableDropdown
      label="Value"
      placeholder="Value"
      name={name}
      error={Boolean(errorMessage)}
      helperText={errorMessage}
      options={value ? [{ name: value }] : []}
      value={value ? { name: value } : null}
      setValue={(next) => {
        if (typeof next !== 'function') onChange(next?.name ?? '');
      }}
      fullWidth
      freeSolo={false}
      id={undefined}
      noOptionsText={
        isDate
          ? 'Enter a date in YYYY-MM-DD format'
          : maxValue === 100
            ? 'Enter a number from 0 to 100'
            : 'Enter a number'
      }
      filterOptions={(_options: unknown, { inputValue }: { inputValue: string }) => {
        const input = inputValue.trim();
        const valid = isDate
          ? /^\d{4}-\d{2}-\d{2}$/.test(input) &&
            !input.startsWith('0000') &&
            !Number.isNaN(Date.parse(input)) &&
            new Date(input).toISOString().slice(0, 10) === input
          : /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(input) && Number(input) <= maxValue;
        return valid ? [{ name: `Use ${input}`, inputValue: input }] : [];
      }}
    />
  );
}
