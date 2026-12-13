import AcademicSetup from 'src/components/academic-setup';
import ExactPermissionGuard from 'src/components/exact-permission-guard';
import { instituteSetupPermissions } from 'src/constants/institute-setup';

export default function AcademicSetupPage() {
  return (
    <ExactPermissionGuard permissionKey={instituteSetupPermissions.academicSetupView}>
      <AcademicSetup />
    </ExactPermissionGuard>
  );
}
