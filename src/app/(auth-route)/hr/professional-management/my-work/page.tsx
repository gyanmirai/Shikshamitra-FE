import { teacherPilotWorkPermissions } from 'src/constants/hr-menus';
import ExactPermissionGuard from 'src/components/exact-permission-guard';
import TeacherPilotMyWork from 'src/screens/hr/professional-management/pilot/teacher-pilot-my-work';

export default function TeacherWorkPage() {
  return (
    <ExactPermissionGuard permissionKey={teacherPilotWorkPermissions}>
      <TeacherPilotMyWork />
    </ExactPermissionGuard>
  );
}
