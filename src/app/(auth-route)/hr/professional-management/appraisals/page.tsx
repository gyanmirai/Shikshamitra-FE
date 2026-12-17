import { appraisalPermissions } from 'src/constants/hr-menus';
import ExactPermissionGuard from 'src/components/exact-permission-guard';
import Workspace from 'src/screens/hr/professional-management/appraisals/workspace';

export default function AppraisalsPage() {
  return (
    <ExactPermissionGuard permissionKey={appraisalPermissions}>
      <Workspace />
    </ExactPermissionGuard>
  );
}
