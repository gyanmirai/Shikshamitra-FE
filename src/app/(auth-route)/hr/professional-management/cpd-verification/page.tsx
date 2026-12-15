import { teacherPilotCpdPermissions } from 'src/constants/hr-menus';
import ExactPermissionGuard from 'src/components/exact-permission-guard';
import TeacherCpdVerification from 'src/screens/hr/professional-management/pilot/teacher-cpd-verification';

export default function TeacherCpdVerificationPage() {
  return (
    <ExactPermissionGuard permissionKey={teacherPilotCpdPermissions}>
      <TeacherCpdVerification />
    </ExactPermissionGuard>
  );
}
