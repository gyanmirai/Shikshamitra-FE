import type { FinanceNotificationStaff, FinanceNotificationIdentity } from 'src/redux/finance/notifications/api';

import { useMemo, useCallback } from 'react';
import ShakingTextField from 'src/components/shaking-text-field';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { useFinanceNotificationStaffQuery, useLazyFinanceNotificationStaffQuery } from 'src/redux/finance/notifications/api';

const pageSize = 25;

export function FinanceNotificationStaffField({ identity, eventKey, selected, onChange, error, required }: {
  identity: FinanceNotificationIdentity;
  eventKey: string;
  selected: string[];
  onChange: (staff: string[]) => void;
  error?: string;
  required: boolean;
}) {
  const { userCacheKey, tenantCacheKey } = identity;
  const [fetchStaff] = useLazyFinanceNotificationStaffQuery();
  const assigned = useFinanceNotificationStaffQuery({ ...identity, eventKey, selected }, { skip: !selected.length });
  const value = useMemo(() => selected.map((userId) => assigned.currentData?.items.find((person) => person.userId === userId)
    ?? { userId, name: assigned.isFetching ? 'Loading staff…' : 'Unavailable staff member' }),
  [assigned.currentData, assigned.isFetching, selected]);

  const fetchOptions = useCallback(async (search: string, page: number) => {
    const result = await fetchStaff({ userCacheKey, tenantCacheKey, eventKey, search, skipCount: (page - 1) * pageSize }).unwrap();
    return { data: result.items, hasMore: page * pageSize < result.totalCount };
  }, [eventKey, fetchStaff, tenantCacheKey, userCacheKey]);

  return (
    <ShakingTextField error={Boolean(error)}>
      <PaginatedSearchSelect<FinanceNotificationStaff, true> multiple label="Staff recipients" placeholder="Search staff"
        minChars={0} size="small" fullWidth required={required} value={value} fetchOptions={fetchOptions}
        getOptionLabel={(person) => person.name} isOptionEqualToValue={(one, two) => one.userId === two.userId}
        getOptionDisabled={(person) => selected.length >= 25 && !selected.includes(person.userId)}
        onChange={(_, people) => onChange(people.map((person) => person.userId))}
        error={Boolean(error)} helperText={error || 'Select up to 25 staff members with access to this Finance submodule.'} />
    </ShakingTextField>
  );
}
