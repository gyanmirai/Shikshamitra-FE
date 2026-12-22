import type { PfRuleOption } from 'src/redux/PF/PFApi';

import dayjs from 'dayjs';
import Button from '@mui/material/Button';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { useGetPFQuery, useGetPFRuleQuery, useLazyGetPFQuery } from 'src/redux/PF/PFApi';

export function usePfRuleOptions(month: string, value: string, enabled: boolean) {
  const skip = !enabled || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month);
  const catalogue = useGetPFQuery(
    { effectiveMonth: month },
    { skip, refetchOnMountOrArgChange: true, refetchOnFocus: true }
  );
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
    enabled: !skip,
    catalogueLoading: catalogue.isFetching,
    catalogueVersion: catalogue.fulfilledTimeStamp,
    hasMore: catalogue.currentData?.totalPages > 1,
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
  const [fetchRules] = useLazyGetPFQuery();
  const selection = options.rule ?? (value ? { id: value, name: 'Saved PF rule', code: '' } : null);
  const unavailable = Boolean(value && !options.valid && !options.pending);
  const failed = options.failed || options.selectedFailed;
  const firstDay = dayjs(`${month}-01`);
  const eligibility = options.enabled
    ? `Rules must be active on the first day of ${firstDay.format('MMMM YYYY')} with a positive staff or employer rate.`
    : 'Choose a valid payroll month to see PF rules.';
  const helper = failed ? (
    <>
      PF rule details could not be loaded.{' '}
      <Button size="small" onClick={() => options.refresh().catch(() => undefined)}>
        Retry
      </Button>
    </>
  ) : (
    <>
      {validationError || (unavailable && 'This PF rule is unavailable. Choose an eligible rule.')}{' '}
      {eligibility}
    </>
  );

  return (
    <PaginatedSearchSelect<Pick<PfRuleOption, 'id' | 'name' | 'code'>>
      key={`${month}-${options.catalogueVersion}-${options.enabled}`}
      id={id}
      label={label}
      name="pfRuleId"
      size="small"
      required
      fullWidth
      minChars={1}
      debounceMs={250}
      clearSearchOnOpen
      searchOnValueReset={false}
      disabled={disabled || !options.enabled || options.catalogueLoading}
      value={selection}
      placeholder="Search by name or code"
      fetchOptions={async (query, page) => {
        const search = query.trim();
        if (!options.enabled || (!search && page === 1)) {
          return { data: options.items, hasMore: options.hasMore };
        }
        const result = await fetchRules({ effectiveMonth: month, search, page }).unwrap();
        return { data: result.items, hasMore: result.currentPage < result.totalPages };
      }}
      filterOptions={(items) => items}
      isOptionEqualToValue={(option, selected) => option.id === selected.id}
      getOptionLabel={(option) => option.name}
      renderOption={({ key, ...attributes }, option) => (
        <li key={key} {...attributes}>
          {option.name}
          {option.code ? ` · ${option.code}` : ''}
        </li>
      )}
      isLoading={options.pending}
      noOptionsText={
        options.failed
          ? 'PF rules could not be loaded.'
          : 'No eligible PF rules found. For a mid-month start, choose the following payroll month.'
      }
      onBlur={onBlur}
      onChange={(_, next) => onChange(next?.id ?? '')}
      error={Boolean(validationError || unavailable || failed)}
      helperText={helper}
    />
  );
}
