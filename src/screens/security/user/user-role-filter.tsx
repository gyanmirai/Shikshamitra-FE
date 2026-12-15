import type { IdentityRoleOption } from 'src/redux/role/roleApi';

import CustomSelect from 'src/components/custom-select';

const allRoles = 'all';
const excludedRoles = new Set(['student', 'parent']);

type UserRoleFilterProps = {
  roles: IdentityRoleOption[];
  roleId?: string;
  loading: boolean;
  unavailable: boolean;
  onChange: (roleId: string | undefined) => void;
};

export default function UserRoleFilter({
  roles,
  roleId,
  loading,
  unavailable,
  onChange,
}: UserRoleFilterProps) {
  const options = roles
    .filter((role) => !excludedRoles.has(role.name.toLowerCase()))
    .sort((left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: 'base' }))
    .map((role) => ({ value: role.id, label: role.name }));
  const missingRole =
    roleId && !options.some((option) => option.value === roleId) ? roleId : undefined;

  return (
    <CustomSelect
      label="Role"
      name="roleId"
      value={roleId ?? allRoles}
      disabled={loading}
      error={unavailable}
      helperText={unavailable ? 'Roles could not be loaded.' : undefined}
      options={[
        { value: allRoles, label: 'All Roles' },
        ...options,
        ...(missingRole ? [{ value: missingRole, label: 'Unavailable role' }] : []),
      ]}
      disabledValues={missingRole ? [missingRole] : undefined}
      onChange={(value) => onChange(value === allRoles ? undefined : String(value))}
      formControlProps={{ sx: { width: { xs: '100%', sm: 180 } } }}
      sx={{ minHeight: { xs: 44 } }}
    />
  );
}
