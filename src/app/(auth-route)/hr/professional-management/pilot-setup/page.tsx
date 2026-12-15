import { hrPilotPermissions } from 'src/constants/hr-menus';
import ExactPermissionGuard from 'src/components/exact-permission-guard';
import TeacherPilotSetup from 'src/screens/hr/professional-management/pilot/teacher-pilot-setup';

export default function TeacherPilotSetupPage() {
  return (
    <ExactPermissionGuard permissionKey={hrPilotPermissions.manageCohort}>
      <TeacherPilotSetup />
    </ExactPermissionGuard>
  );
}
