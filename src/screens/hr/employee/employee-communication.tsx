import type { RootState } from 'src/redux/store';

import { Button } from '@mui/material';
import { useSelector } from 'react-redux';
import { RouterLink } from 'src/routes/components/router-link';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { hasNavigationPermission } from 'src/utils/permissions';
import { communicationPaths, communicationPermissions } from 'src/constants/comminication-menu';

export default function EmployeeCommunication() {
  const { permissions, permissionsInitialized, loading } = useSelector(
    (state: RootState) => state.auth
  );
  const canOpen =
    permissionsInitialized &&
    !loading &&
    hasNavigationPermission(permissions, communicationPermissions.announcement, [
      communicationPermissions.announcementView,
    ]);

  return (
    <HrNotice
      action={
        canOpen ? (
          <Button
            component={RouterLink}
            href={communicationPaths.announcements}
            size="small"
            variant="outlined"
          >
            Open school announcements
          </Button>
        ) : undefined
      }
    >
      Communication history for this staff member is unavailable in the profile.
    </HrNotice>
  );
}
