'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { View403 } from 'src/sections/error';
import { usePathname } from 'next/navigation';
import { SplashScreen } from 'src/components/loading-screen';
import { hasGrantedPermission } from 'src/utils/permissions';
import { studentPermissions } from 'src/constants/student-menu';
import StudentSetupEntry from 'src/screens/student/setup/StudentSetupEntry';
import { StudentFeedbackScope } from 'src/screens/student/student-feedback-scope';
import { TableRefreshIndicatorContext } from 'src/components/customizabaleTable/refresh-indicator-context';
import { StudentDrawerMotionProvider } from 'src/screens/student/components/student-drawer-motion-provider';
import {
  isStudentDashboardPath,
  StudentDashboardSkeleton,
} from 'src/screens/student/dashboard/components/student-dashboard-skeleton';

const StudentLayout: React.FC<{ children: React.ReactNode }> = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { permissions, loading, permissionsInitialized } = useSelector(
    (state: RootState) => state.auth
  );

  const hasPermission = hasGrantedPermission(permissions, studentPermissions.root);
  const pathname = usePathname();
  if (loading || !permissionsInitialized) {
    return isStudentDashboardPath(pathname) ? <StudentDashboardSkeleton /> : <SplashScreen />;
  }
  return hasPermission ? (
    <StudentDrawerMotionProvider>
      <StudentFeedbackScope>
        <TableRefreshIndicatorContext.Provider value="none">
          <StudentSetupEntry>{children}</StudentSetupEntry>
        </TableRefreshIndicatorContext.Provider>
      </StudentFeedbackScope>
    </StudentDrawerMotionProvider>
  ) : (
    <View403 />
  );
};

export default StudentLayout;
