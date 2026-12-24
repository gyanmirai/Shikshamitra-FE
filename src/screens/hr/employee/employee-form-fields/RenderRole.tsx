import type { FormikProps } from 'formik';
import type { RootState } from 'src/redux/store';

import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { hasGrantedPermission } from 'src/utils/permissions';
import { Button, TextField, Autocomplete } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';
import { useGetEmployeeAssignableRolesQuery } from 'src/redux/hr/employeeApi';

import { canEditStaffInformation } from './profile-card-actions';
import {
  isEmployeeAssignableRole,
  getEmployeeAssignableRoles,
  shouldClearEmployeeRoleSelection,
} from '../employee-role-options';

interface RenderRoleProps {
  formik: Pick<
    FormikProps<{ employeeGroup: string | number; role?: string | null; employeeId?: string }>,
    'values' | 'setFieldValue' | 'touched' | 'errors'
  >;
  disabled?: boolean;
  currentRoleName?: string | null;
}

export const RenderRole = ({ formik, disabled, currentRoleName }: RenderRoleProps) => {
  const { data, isLoading, isFetching, isError, error, refetch } =
    useGetEmployeeAssignableRolesQuery(undefined, { refetchOnMountOrArgChange: true });

  const { employeeGroup: group, role: selectedRoleId, employeeId } = formik.values;
  const canChangeRole = useSelector((state: RootState) =>
    !employeeId || (
      employeeId !== state.auth?.employee?.id &&
      canEditStaffInformation(state) &&
      hasGrantedPermission(state.auth?.permissions, 'AbpIdentity.Users.Update')
    )
  );
  const employeeGroup = group === 0 || group === 1 ? group : undefined;
  const { setFieldValue, touched, errors } = formik;
  const roleOptions = isError ? [] : getEmployeeAssignableRoles(data?.items ?? [], employeeGroup);
  const roleValue = data?.items.find((item) => item.id === selectedRoleId) ?? null;
  const retainedRole = Boolean(
    employeeId && selectedRoleId && data?.items && (!roleValue || !isEmployeeAssignableRole(roleValue))
  );
  const readOnly = !canChangeRole || retainedRole;
  const accessDenied = error && 'status' in error && error.status === 403;
  const queryError = isError
    ? accessDenied
      ? 'Staff role access is unavailable. Ask your administrator to review your Staff Directory permissions.'
      : 'Staff roles could not be loaded. Try again.'
    : undefined;
  const fieldError = Boolean(queryError || (touched.role && errors.role));

  useEffect(() => {
    if (
      readOnly ||
      isFetching ||
      isError ||
      !data?.items ||
      !shouldClearEmployeeRoleSelection(data.items, selectedRoleId, employeeGroup)
    ) {
      return;
    }

    setFieldValue('role', null);
  }, [readOnly, data?.items, employeeGroup, isFetching, isError, selectedRoleId, setFieldValue]);

  if (readOnly && !roleValue) {
    return (
      <TextField
        label="Role"
        size="small"
        fullWidth
        value={currentRoleName || 'Current role'}
        disabled
        helperText="The current role will be kept."
      />
    );
  }

  return (
    <ShakingTextField error={fieldError}>
      <Autocomplete
        disabled={isLoading || isFetching || isError || readOnly || !!disabled}
        loading={isFetching}
        options={roleOptions}
        value={roleValue}
        getOptionLabel={(option) => option.name}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Role *"
            size="small"
            fullWidth
            sx={{ width: '100%', minWidth: '200px' }}
            error={fieldError}
            helperText={queryError || (touched.role && errors.role)}
          />
        )}
        onChange={(e, value) => {
          setFieldValue('role', value?.id || null);
        }}
      />
      {isError && (
        <Button size="small" onClick={() => refetch()} disabled={isFetching || !!disabled}>
          Retry staff roles
        </Button>
      )}
    </ShakingTextField>
  );
};
