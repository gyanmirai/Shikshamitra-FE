'use client';

import type { RootState } from 'src/redux/store';
import type { ButtonBaseProps } from '@mui/material/ButtonBase';

import { useSelector } from 'react-redux';
import { useSession } from 'next-auth/react';
import { useRouter } from 'src/routes/hooks';
import { useId, useRef, useState } from 'react';
import { hrPilotPermissions } from 'src/constants/hr-menus';
import { hasGrantedPermission } from 'src/utils/permissions';
import { libraryPersonalPaths } from 'src/constants/library-personal';
import { staffSelfServicePaths } from 'src/constants/staff-self-service';
import { useGetSchoolCpdAccessQuery } from 'src/redux/hr/school-cpd-api';
import { useGetStaffSelfServiceAccessQuery } from 'src/redux/hr/staff-self-service-api';
import { useStaffSessionOwner } from 'src/screens/hr/staff-self-service/use-staff-session-owner';

import { AccountButton } from './account-button';
import { AccountDialogs } from './account-dialogs';
import { AccountMenuContent } from './account-menu-content';
import { AccountMenuSurface } from './account-menu-surface';
import { hasAccountRole, getAccountIdentity } from './account-identity';

import type { AccountDialog } from './account-dialogs';
import type { AccountProfile } from './account-identity';

export type AccountDrawerProps = ButtonBaseProps & {
  institutionName?: string;
  data?: { label: string; href: string; icon?: React.ReactNode; info?: React.ReactNode }[];
};

export function AccountDrawer({ data: _data, institutionName, sx, ...other }: AccountDrawerProps) {
  const menuId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const { employee, sessionContext, permissions, permissionsInitialized } = useSelector(
    (state: RootState) => state.auth
  );
  const { data } = useSession();
  const session = data as { profile?: AccountProfile } | null;
  const profile = session?.profile;
  const identity = getAccountIdentity(profile, employee);
  const canUseSelfLeaveCenter =
    sessionContext?.accountMode === 'tenant' &&
    !hasAccountRole(profile?.role, 'admin') &&
    !hasAccountRole(profile?.role, 'student');
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [activeDialog, setActiveDialog] = useState<AccountDialog>(null);
  const owner = useStaffSessionOwner();
  const staffQuery = useGetStaffSelfServiceAccessQuery(owner ?? '', {
    skip: !owner || !anchorEl || sessionContext?.accountMode !== 'tenant',
    refetchOnMountOrArgChange: true,
  });
  const staffAccess = staffQuery.error ? undefined : staffQuery.currentData;
  const { currentData: trainingAccess } = useGetSchoolCpdAccessQuery(owner ?? '', {
    skip: !owner || !anchorEl || sessionContext?.accountMode !== 'tenant' || !permissionsInitialized ||
      !hasGrantedPermission(permissions, hrPilotPermissions.cpdSelf),
    refetchOnMountOrArgChange: true,
  });

  const closeMenu = () => setAnchorEl(null);
  const openDialog = (dialog: AccountDialog) => {
    closeMenu();
    setActiveDialog(dialog);
  };
  const closeDialog = () => {
    setActiveDialog(null);
    trigger.current?.focus();
  };

  return (
    <>
      <AccountButton
        ref={trigger}
        open={Boolean(anchorEl)}
        identity={identity}
        aria-controls={anchorEl ? menuId : undefined}
        onClick={(event) => setAnchorEl(event.currentTarget)}
        sx={sx}
        {...other}
      />
      <AccountMenuSurface
        id={menuId}
        anchorEl={anchorEl}
        onClose={closeMenu}
        disableRestoreFocus={Boolean(activeDialog)}
      >
        <AccountMenuContent
          identity={identity}
          titleId={`${menuId}-title`}
          institutionName={institutionName}
          canUseSelfLeaveCenter={canUseSelfLeaveCenter}
          canUseLibraryInbox={sessionContext?.accountMode === 'tenant'}
          checkingStaffAccess={staffQuery.isFetching && !staffAccess}
          onRetryStaffAccess={staffQuery.isError ? staffQuery.refetch : undefined}
          onMyAttendance={staffAccess?.attendance ? () => {
            closeMenu();
            router.push(staffSelfServicePaths.attendance);
          } : undefined}
          onMyPayslips={staffAccess?.payslips ? () => {
            closeMenu();
            router.push(staffSelfServicePaths.payslips);
          } : undefined}
          onMyTraining={trainingAccess?.own ? () => {
            closeMenu();
            router.push(staffSelfServicePaths.training);
          } : undefined}
          onMyLibrary={
            sessionContext?.accountMode === 'tenant' &&
            permissionsInitialized &&
            hasGrantedPermission(permissions, 'Library.Portal.View')
              ? () => {
                  closeMenu();
                  router.push(libraryPersonalPaths.library);
                }
              : undefined
          }
          onLibraryInbox={() => {
            closeMenu();
            router.push(libraryPersonalPaths.inbox);
          }}
          onClose={closeMenu}
          onAuthenticator={() => openDialog('authenticator')}
          onPassword={() => openDialog('password')}
          onProfile={() => openDialog('profile')}
          onLeaveCenter={() => {
            closeMenu();
            router.push('/dashboard/my-leave');
          }}
        />
      </AccountMenuSurface>
      <AccountDialogs active={activeDialog} onClose={closeDialog} />
    </>
  );
}
