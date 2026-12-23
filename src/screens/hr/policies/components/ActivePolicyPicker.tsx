import type { LeavePolicySummary } from 'src/redux/hr/hr-policy-api';

import { useMemo, useState } from 'react';
import { useLazyGetLeavePoliciesQuery } from 'src/redux/hr/leaveApi';
import { getAuthSessionCacheRevision } from 'src/redux/session-cache';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import {
  useLazyGetPayrollPoliciesQuery,
  useLazyGetAttendancePoliciesQuery,
  useLazyGetWorkCalendarPoliciesQuery,
} from 'src/redux/hr/hr-policy-api';

import { getAssignmentLeavePolicyName } from '../leave-policy-workspace-utils';

type PolicyChoice = { id: string; name: string };
type PolicyKind = 'payroll' | 'attendance' | 'leave' | 'calendar';
const pageSize = 25;

export function ActivePolicyPicker({
  kind,
  academicYearId,
  label,
  selectedId,
  selectedName,
  onChange,
  disabled,
  error,
}: {
  kind: PolicyKind;
  academicYearId?: string;
  label: string;
  selectedId?: string | null;
  selectedName?: string | null;
  onChange: (choice: PolicyChoice | null) => void;
  disabled?: boolean;
  error?: string;
}) {
  const revision = getAuthSessionCacheRevision();
  const [payroll] = useLazyGetPayrollPoliciesQuery();
  const [attendance] = useLazyGetAttendancePoliciesQuery();
  const [calendar] = useLazyGetWorkCalendarPoliciesQuery();
  const [leave] = useLazyGetLeavePoliciesQuery();
  const [lastChoice, setLastChoice] = useState<PolicyChoice | null>(null);
  const value = useMemo(() => {
    if (!selectedId) return null;
    return lastChoice?.id === selectedId
      ? lastChoice
      : { id: selectedId, name: selectedName || selectedId };
  }, [lastChoice, selectedId, selectedName]);
  const fetchOptions = async (query: string, page: number) => {
    const empty = { data: [], hasMore: false };
    if (!academicYearId || disabled || getAuthSessionCacheRevision() !== revision) return empty;
    const search = query.trim() || undefined;
    if (kind === 'leave') {
      const result: { items: (LeavePolicySummary & { isActive?: boolean })[]; totalCount: number } =
        await leave({ academicYearId, page, pageSize, search }).unwrap();
      if (getAuthSessionCacheRevision() !== revision) return empty;
      return {
        data: result.items
          .filter((item) => item.status?.toLowerCase() === 'active' || item.isActive)
          .map((item) => ({ id: item.id, name: getAssignmentLeavePolicyName(item) })),
        hasMore: page * pageSize < result.totalCount,
      };
    }
    const load = { payroll, attendance, calendar }[kind];
    const result = await load({
      academicYearId,
      isActive: true,
      search,
      skipCount: (page - 1) * pageSize,
      maxResultCount: pageSize,
    }).unwrap();
    if (getAuthSessionCacheRevision() !== revision) return empty;
    return {
      data: result.items
        .filter((item) => item.status === 'active')
        .map(({ id, name }) => ({ id, name })),
      hasMore: page * pageSize < result.totalCount,
    };
  };
  return (
    <PaginatedSearchSelect<PolicyChoice>
      key={`${academicYearId}-${revision}-${kind}`}
      size="small"
      fullWidth
      fetchOptions={fetchOptions}
      label={label}
      disabled={disabled || !academicYearId}
      minChars={1}
      value={value}
      getOptionLabel={(item) => item.name}
      isOptionEqualToValue={(item, selected) => item.id === selected.id}
      filterOptions={(items) => items}
      clearSearchOnOpen
      searchOnValueReset={false}
      onChange={(_, choice) => {
        setLastChoice(choice);
        onChange(choice);
      }}
      error={Boolean(error)}
      helperText={error}
    />
  );
}
