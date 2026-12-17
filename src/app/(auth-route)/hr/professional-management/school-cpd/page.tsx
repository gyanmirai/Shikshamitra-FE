import { schoolCpdPermissions } from 'src/constants/hr-menus';
import ExactPermissionGuard from 'src/components/exact-permission-guard';
import CpdWorkspace from 'src/screens/hr/professional-management/school-cpd/cpd-workspace';

export default function SchoolCpdPage() {
  return (
    <ExactPermissionGuard permissionKey={schoolCpdPermissions}>
      <CpdWorkspace />
    </ExactPermissionGuard>
  );
}
