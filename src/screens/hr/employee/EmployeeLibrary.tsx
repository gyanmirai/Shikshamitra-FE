import type { RootState } from 'src/redux/store';

import { Button } from '@mui/material';
import { useSelector } from 'react-redux';
import { RouterLink } from 'src/routes/components/router-link';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { hasNavigationPermission } from 'src/utils/permissions';
import { libraryPaths, libraryPermissions } from 'src/constants/library-menus';

export default function EmployeeLibrary() {
  const { permissions, permissionsInitialized, loading } = useSelector(
    (state: RootState) => state.auth
  );
  const canOpen =
    permissionsInitialized &&
    !loading &&
    hasNavigationPermission(permissions, libraryPermissions.members);

  return (
    <HrNotice
      action={
        canOpen ? (
          <Button
            component={RouterLink}
            href={libraryPaths.members}
            size="small"
            variant="outlined"
          >
            Open library members
          </Button>
        ) : undefined
      }
    >
      Library loans, reservations and charges for this staff member are unavailable in the profile.
    </HrNotice>
  );
}
