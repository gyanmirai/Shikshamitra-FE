import { studentPermissions } from 'src/constants/student-menu';
import StudentPermissionGuard from 'src/components/student-permission-guard';
import { AdmissionPaymentDraftProvider } from 'src/screens/student/admissions/fee-selection/admission-payment-drafts';

const StudentAdmissionsLayout = ({ children }: { children: React.ReactNode }) => (
  <StudentPermissionGuard permissionKey={studentPermissions.enrollment.root}>
    <AdmissionPaymentDraftProvider>{children}</AdmissionPaymentDraftProvider>
  </StudentPermissionGuard>
);

export default StudentAdmissionsLayout;
