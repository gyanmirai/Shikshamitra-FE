import { academicPermissions } from 'src/constants/academic-menu';
import StudentPermissionGuard from 'src/components/student-permission-guard';

export default function ReportCardTemplatesLayout({ children }: { children: React.ReactNode }) {
  return (
    <StudentPermissionGuard
      permissionKey={`${academicPermissions.examination.settings.reportCardTemplates}.View`}
    >
      {children}
    </StudentPermissionGuard>
  );
}
