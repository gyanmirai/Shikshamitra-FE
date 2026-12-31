import type { IParams, ICustomizableTableProps } from 'src/components/customizabaleTable/types';
import type {
  SalaryPayment,
  SalaryPaymentQuery,
  SalaryPaymentSelectionRequest,
} from 'src/redux/hr/salary-payments-api';

import { useMemo, useState, useEffect } from 'react';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { useGetSalaryPaymentsQuery } from 'src/redux/hr/salary-payments-api';

import { validPaymentPage } from './payment-validation';

import type { PaymentTab } from './salary-payment-columns';

type QueryState = Pick<IParams, 'sorts' | 'filters'> & {
  page: number;
  size: number;
  tab: PaymentTab;
  search: string;
};

export function paymentCriteria(
  monthYear: string,
  search: string,
  filters: IParams['filters']
): SalaryPaymentSelectionRequest {
  return {
    monthYear,
    ...(search && { search }),
    ...(filters.length && {
      filters: filters.map(({ column, type, value }) =>
        type === 'between'
          ? { column, type, value: String(value.min), maximum: String(value.max) }
          : { column, type, value: String(value) }
      ),
    }),
  };
}

const empty: SalaryPayment[] = [];

export function usePaymentPage(monthYear: string, accessKey: string) {
  const [query, setQuery] = useState<QueryState>({
    page: 0,
    size: 25,
    tab: 'unpaid',
    search: '',
    filters: [],
    sorts: [],
  });
  const [input, setInput] = useState('');
  const { page, size, tab, search, filters, sorts } = query;
  const [sort] = sorts;
  const criteria = useMemo(
    () => paymentCriteria(monthYear, search, filters),
    [monthYear, search, filters]
  );
  const request: SalaryPaymentQuery & { accessKey: string } = {
    ...criteria,
    accessKey,
    status: tab,
    skipCount: page * size,
    maxResultCount: size,
    ...(sort && { sorting: `${sort.column} ${sort.direction}` }),
  };
  const payments = useGetSalaryPaymentsQuery(request, {
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
  });
  const data = payments.isError ? undefined : payments.currentData;
  const invalid = data !== undefined && (!data || !validPaymentPage(data, request));
  const result = invalid ? undefined : data;
  const totalCount = result?.totalCount;
  useEffect(() => {
    if (totalCount !== undefined && page > 0 && page * size >= totalCount) {
      setQuery((previous) => ({
        ...previous,
        page: Math.max(0, Math.ceil(totalCount / size) - 1),
      }));
    }
  }, [page, size, totalCount]);

  const update = (changes: Partial<QueryState>) =>
    setQuery((previous) => ({ ...previous, page: 0, ...changes }));
  const onExport = useHrTableExport('hr-salary-payments', { monthYear, status: tab });
  const waiting = payments.isFetching || search !== input.trim() || !result;
  const table = {
    serverSideFilter: true,
    serverSideSort: true,
    serverSideSortMode: 'single',
    serverSidePagination: true,
    serverSideSearch: true,
    searchTerm: input,
    onSearchInputChange: setInput,
    filters,
    sorts,
    onServerFilter: (next) => update({ filters: next }),
    onServerSearch: (next) => {
      if (next.trim() !== search) update({ search: next.trim() });
    },
    onClearCriteria: () => {
      setInput('');
      update({ search: '', filters: [] });
    },
    onServerSort: (_, next) => update({ sorts: next }),
    page,
    rowsPerPage: size,
    totalCount: totalCount ?? 0,
    onServerPagination: (next, rowsPerPage) => update({ page: next - 1, size: rowsPerPage }),
    maxServerRowsPerPage: 100,
    rowsPerPageOptions: [10, 25, 50, 100],
    onExport,
    exportDisabled: waiting,
    isLoading: payments.isFetching && !result,
    isRefreshing: payments.isFetching && Boolean(result),
    error: payments.error,
    onRetry: payments.refetch,
  } satisfies Partial<ICustomizableTableProps>;
  return {
    tab,
    setTab: (next: PaymentTab) =>
      update({ tab: next, filters: [], sorts: [], search: input.trim() }),
    rows: result?.items ?? empty,
    summary: result?.summary,
    criteria,
    table,
    waiting,
    invalid,
  };
}
