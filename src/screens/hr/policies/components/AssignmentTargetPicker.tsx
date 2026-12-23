import React from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { getAuthSessionCacheRevision } from 'src/redux/session-cache';
import { useLazyGetEmployeeOptionsQuery } from 'src/redux/hr/employeeApi';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { groupManagementApi } from 'src/redux/calendar/GroupManagement/groupManagementApi';

import { DrawerField } from './HRPolicySharedUI';
import { optionLabel, formatNumber } from '../hr-policy-workspace-utils';

import type { LookupOption } from '../types/hr-policy-workspace.types';
import type { HRPolicyWorkspaceContext } from '../hooks/useHRPolicyWorkspace';

const pageSize = 25;
export function AssignmentLookup({
  kind,
  academicYearId,
  selectedId,
  selectedName,
  onChange,
  disabled = false,
}: {
  kind: 'employee' | 'group' | 'sample';
  academicYearId?: string;
  selectedId?: string;
  selectedName?: string;
  onChange: (id: string, name: string) => void;
  disabled?: boolean;
}) {
  const inputId = React.useId();
  const [employees] = useLazyGetEmployeeOptionsQuery();
  const [groups] = groupManagementApi.endpoints.getGroups.useLazyQuery();
  const [choice, setChoice] = React.useState<LookupOption | null>(null);
  const revision = getAuthSessionCacheRevision();
  const selected = React.useMemo(() => {
    if (!selectedId) return null;
    return choice?.id === selectedId
      ? choice
      : { id: selectedId, name: selectedName || selectedId };
  }, [choice, selectedId, selectedName]);
  const group = kind === 'group';
  const sample = kind === 'sample';
  const load = async (query: string, page: number) => {
    const empty = { data: [], hasMore: false };
    if (!academicYearId || disabled || revision !== getAuthSessionCacheRevision()) return empty;
    if (group) {
      const result: { items: LookupOption[]; totalCount: number } = await groups({
        academicYearId,
        filter: query.trim() || undefined,
        skipCount: (page - 1) * pageSize,
        maxResultCount: pageSize,
        includeDetails: false,
      }).unwrap();
      return revision === getAuthSessionCacheRevision()
        ? { data: result.items, hasMore: page * pageSize < result.totalCount }
        : empty;
    }
    const result = await employees({
      page,
      pageSize,
      search: query.trim(),
      status: sample ? undefined : 'Active',
    }).unwrap();
    return revision === getAuthSessionCacheRevision()
      ? { data: result.items, hasMore: result.hasMore }
      : empty;
  };
  return (
    <DrawerField
      label={group ? 'Group *' : sample ? 'Sample staff' : 'Staff *'}
      inputId={inputId}
      helperText={
        sample
          ? 'Select staff to include their other groups and staff override. Without a sample, this preview covers only the selected group.'
          : undefined
      }
    >
      <PaginatedSearchSelect<LookupOption>
        id={inputId}
        key={`${academicYearId}-${revision}-${kind}`}
        inputAriaLabelledBy={`${inputId}-label`}
        inputAriaDescribedBy={sample ? `${inputId}-description` : undefined}
        label=""
        placeholder={group ? 'Select group...' : sample ? 'Select sample staff' : 'Search staff...'}
        fetchOptions={load}
        value={selected}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        getOptionLabel={optionLabel}
        filterOptions={(items) => items}
        searchOnValueReset={false}
        minChars={0}
        onChange={(_, value) => {
          setChoice(value);
          onChange(value?.id || '', optionLabel(value));
        }}
        disabled={disabled}
        size="small"
        renderOption={
          group
            ? (props, option) => {
                const { key, ...optionProps } = props;
                return (
                  <Box component="li" key={key || option.id} {...optionProps}>
                    <Stack spacing={0} sx={{ minWidth: 0 }}>
                      <Typography variant="body2">{optionLabel(option)}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatNumber(option.employeeCount ?? option.memberCount ?? 0)} members
                      </Typography>
                    </Stack>
                  </Box>
                );
              }
            : undefined
        }
      />
    </DrawerField>
  );
}

export function AssignmentTargetPicker({
  ctx,
  disabled = false,
}: {
  ctx: HRPolicyWorkspaceContext;
  disabled?: boolean;
}) {
  const { assignmentForm, setAssignmentForm, academicYearId } = ctx;
  return (
    <AssignmentLookup
      kind={assignmentForm.targetType}
      key={assignmentForm.targetType}
      academicYearId={academicYearId}
      disabled={disabled}
      selectedId={assignmentForm.targetKey}
      selectedName={assignmentForm.targetDisplayName}
      onChange={(targetKey, targetDisplayName) =>
        setAssignmentForm((current) => ({ ...current, targetKey, targetDisplayName }))
      }
    />
  );
}
