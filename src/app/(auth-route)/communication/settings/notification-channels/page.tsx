import { communicationPermissions } from 'src/constants/comminication-menu';
import StudentPermissionGuard from 'src/components/student-permission-guard';
import NotificationChannelsSettings from 'src/screens/communication/settings/NotificationChannels';

export default function NotificationChannelsPage() {
  return (
    <StudentPermissionGuard permissionKey={communicationPermissions.root}>
      <StudentPermissionGuard permissionKey={communicationPermissions.settings.providerSettings}>
        <NotificationChannelsSettings />
      </StudentPermissionGuard>
    </StudentPermissionGuard>
  );
}
