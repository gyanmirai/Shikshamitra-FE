import { studentPermissions } from 'src/constants/student-menu';
import StudentPermissionGuard from 'src/components/student-permission-guard';
import CertificateSettings from 'src/screens/student/records/certificate-settings';

export default function Page() {
  return (
    <StudentPermissionGuard permissionKey={studentPermissions.records.certificateTemplates}>
      <CertificateSettings />
    </StudentPermissionGuard>
  );
}
