import React from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useLazyGetEmployeeQuery } from 'src/redux/hr/employeeApi';
import { EmployeeStatusType } from 'src/enums/employee-status-type';
import { PaginatedSearchSelect } from 'src/components/paginated-search-select';
import { Box, Stack, TextField, Typography, Autocomplete } from '@mui/material';

import { DrawerField } from './HRPolicySharedUI';
import { optionLabel, formatNumber } from '../hr-policy-workspace-utils';

import type { HRPolicyWorkspaceContext } from '../hooks/useHRPolicyWorkspace';

export function AssignmentTargetPicker({
  ctx,
  disabled = false,
}: {
  ctx: HRPolicyWorkspaceContext;
  disabled?: boolean;
}) {
  const { assignmentForm, setAssignmentForm, employeeOptions, groupOptions } = ctx;
  const targetId = React.useId();

  const [getEmployees] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useLazyGetEmployeeQuery,
  });

  const setTarget = (key: string, displayName?: string) => {
    setAssignmentForm((current) => ({
      ...current,
      targetKey: key,
      targetDisplayName: displayName || '',
    }));
  };

  const selectedEmployee = React.useMemo(() => {
    if (!assignmentForm.targetKey) return null;
    const found = employeeOptions.find((item) => item.id === assignmentForm.targetKey);
    if (found) return found;
    return {
      id: assignmentForm.targetKey,
      name: assignmentForm.targetDisplayName || assignmentForm.targetKey,
      label: assignmentForm.targetDisplayName || assignmentForm.targetKey,
    };
  }, [employeeOptions, assignmentForm.targetKey, assignmentForm.targetDisplayName]);

  if (assignmentForm.targetType === 'employee') {
    return (
      <DrawerField label="Staff *" inputId={targetId}>
        <PaginatedSearchSelect
          id={targetId}
          inputAriaLabelledBy={`${targetId}-label`}
          label=""
          placeholder="Search staff..."
          fetchOptions={async (query, page) => {
            if (page > 1) return { data: [], hasMore: false };
            try {
              const res = await getEmployees({
                page: 1,
                pageSize: 500,
                search: query,
                status: EmployeeStatusType.Active,
              }).unwrap();
              const items = (Array.isArray(res) ? res : res?.items || []).map((item: any) => ({
                id: item.id,
                name: item.fullName || item.name || '',
                label: item.fullName || item.name || '',
              }));
              if (items.length > 0) {
                return { data: items, hasMore: false };
              }
            } catch {
              // Fall back to the loaded staff options.
            }
            const q = query.trim().toLowerCase();
            const fallback = employeeOptions.filter(
              (item) => !q || optionLabel(item).toLowerCase().includes(q)
            );
            return { data: fallback, hasMore: false };
          }}
          value={selectedEmployee}
          isOptionEqualToValue={(option: any, value: any) => option.id === value.id}
          getOptionLabel={(option: any) => optionLabel(option)}
          renderOption={(props: any, option: any) => {
            const { key, ...optionProps } = props;
            return (
              <li key={key || option.id} {...optionProps}>
                {optionLabel(option)}
              </li>
            );
          }}
          minChars={0}
          onChange={(_, value: any) => {
            setTarget(value?.id || '', optionLabel(value));
          }}
          debounceMs={400}
          disabled={disabled}
          size="small"
        />
      </DrawerField>
    );
  }

  return (
    <DrawerField label="Group *" inputId={targetId}>
      <Autocomplete
        id={targetId}
        key="group-target-autocomplete"
        options={groupOptions}
        getOptionLabel={optionLabel}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        value={groupOptions.find((item) => item.id === assignmentForm.targetKey) || null}
        onChange={(_, value) => setTarget(value?.id || '', optionLabel(value))}
        disabled={disabled}
        renderOption={(props, option) => {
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
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            size="small"
            placeholder="Select group..."
            inputProps={{ ...params.inputProps, 'aria-labelledby': `${targetId}-label` }}
          />
        )}
      />
    </DrawerField>
  );
}
