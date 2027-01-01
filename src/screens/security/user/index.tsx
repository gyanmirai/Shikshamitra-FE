'use client';

import { Box } from '@mui/material';
import React, { useRef, useState } from 'react';
import { useBoolean } from 'src/hooks/use-boolean';
import CustomDialog from 'src/components/customDialog';
import { securityPaths } from 'src/constants/security-menu';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import SupportAccess from './support-access';
import UserTable from './user-table';
import RecoveryDialog from './recovery-dialog';
import { getUserAccountLabel } from './user-record';
import PermissionAccessForm from '../role/permission-access-form';
import AcademicPermissionDialog from './academic-permission-dialog';
import { restorePermissionDialogFocus } from '../restore-permission-dialog-focus';

import type { UserRecord, UserActionHandler } from './user-record';

const UserManagementScreen = () => {
  const dialog = useBoolean();
  const academicDialog = useBoolean();
  const recoveryDialog = useBoolean();
  const visibilityDialog = useBoolean();
  const screenRef = useRef<HTMLDivElement>(null);
  const [user, setUser] = useState<UserRecord | null>(null);
  const accountLabel = user ? getUserAccountLabel(user) : '';
  const [permissionBusy, setPermissionBusy] = useState(false);
  const closePermissions = () => {
    dialog.onFalse();
    if (user?.id) restorePermissionDialogFocus(screenRef.current, user.id, 'permissions');
  };
  const closeVisibility = () => {
    visibilityDialog.onFalse();
    if (user?.id) restorePermissionDialogFocus(screenRef.current, user.id, 'visibility');
  };
  const onAction: UserActionHandler = (action, selectedUser) => {
    setUser(selectedUser);
    if (action === 'visibility') visibilityDialog.onTrue();
    if (action === 'permissions') dialog.onTrue();
    if (action === 'academic') academicDialog.onTrue();
    if (action === 'recovery') recoveryDialog.onTrue();
  };

  return (
    <Box ref={screenRef} sx={{ display: 'flex', flexDirection: 'column', height: 1, minHeight: 0, minWidth: 0 }}>
      <CustomBreadcrumbs
        heading="User Management"
        action={<SupportAccess />}
        description="Review user accounts and manage module visibility, permissions, and academic access."
        links={[
          { name: 'Security', href: securityPaths.roleAndPermission.role },
          { name: 'Role And Permission', href: securityPaths.roleAndPermission.role },
          { name: 'User Management' },
        ]}
      />
      <UserTable onAction={onAction} />
      {recoveryDialog.value && user && (
        <RecoveryDialog key={user.id} user={user} onClose={recoveryDialog.onFalse} />
      )}
      <CustomDialog
        fullScreen
        title={accountLabel ? `Permissions of ${accountLabel}` : 'Permissions'}
        open={dialog.value}
        disableClose={permissionBusy}
        paperProps={{ sx: { '& [aria-label="close"]': { minWidth: 44, minHeight: 44 } } }}
        handleClose={() => {
          closePermissions();
          setUser(null);
        }}
      >
        <PermissionAccessForm
          editData={{ id: user?.id, userName: accountLabel }}
          handleClose={closePermissions}
          providerName="U"
          onBusyChange={setPermissionBusy}
        />
      </CustomDialog>
      <AcademicPermissionDialog
        key={`${academicDialog.value}:${user?.id}`}
        open={academicDialog.value}
        user={user}
        onClose={academicDialog.onFalse}
      />
      <CustomDialog
        fullScreen
        title={accountLabel ? `Set Visibility for ${accountLabel}` : 'Set Visibility'}
        open={visibilityDialog.value}
        disableClose={permissionBusy}
        paperProps={{ sx: { '& [aria-label="close"]': { minWidth: 44, minHeight: 44 } } }}
        handleClose={closeVisibility}
      >
        <VisibilityForm
          editData={{ id: user?.id, userName: accountLabel }}
          handleClose={closeVisibility}
          onBusyChange={setPermissionBusy}
        />
      </CustomDialog>
    </Box>
  );
};
export default UserManagementScreen;

const VisibilityForm = (
  props: Omit<React.ComponentProps<typeof PermissionAccessForm>, 'providerName' | 'mode'>
) => <PermissionAccessForm {...props} providerName="U" mode="visibility" />;
