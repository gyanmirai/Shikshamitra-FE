import dynamic from 'next/dynamic';
import { lazy, Suspense } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import CustomDialog from 'src/components/customDialog';
import LinearProgress from '@mui/material/LinearProgress';
import EmployeeViewSkeleton from 'src/screens/hr/employee/employee-view-skeleton';

import { AuthenticatorDialog } from './authenticator-dialog';

const HrProfile = dynamic(() => import('src/screens/hr/profile'), {
  loading: EmployeeViewSkeleton,
});
const ChangePasswordDialog = lazy(async () => ({
  default: (await import('./change-password-dialog')).ChangePasswordDialog,
}));

export type AccountDialog = 'password' | 'authenticator' | 'profile' | null;

export function AccountDialogs({
  active,
  onClose,
}: {
  active: AccountDialog;
  onClose: () => void;
}) {
  return (
    <>
      {active === 'authenticator' && <AuthenticatorDialog onClose={onClose} />}
      {active === 'password' && (
        <Suspense
          fallback={
            <CustomDialog
              open
              title="Change Password"
              handleClose={onClose}
              guardUnsavedChanges={false}
            >
              <LinearProgress aria-label="Loading password form" />
            </CustomDialog>
          }
        >
          <ChangePasswordDialog onClose={onClose} />
        </Suspense>
      )}
      <CustomDialog
        title="User Profile"
        open={active === 'profile'}
        handleClose={onClose}
        maxWidth="lg"
      >
        {active === 'profile' && (
          <Scrollbar sx={{ p: 2 }}>
            <HrProfile />
          </Scrollbar>
        )}
      </CustomDialog>
    </>
  );
}
