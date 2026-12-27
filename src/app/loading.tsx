'use client';

import { usePathname } from 'next/navigation';
import { SplashScreen } from 'src/components/loading-screen';
import { HRSessionLoading } from 'src/screens/hr/hr-workspace-loading';
import {
  isStudentDashboardPath,
  StudentDashboardSkeleton,
} from 'src/screens/student/dashboard/components/student-dashboard-skeleton';

// ----------------------------------------------------------------------

export default function Loading() {
  const pathname = usePathname();
  if (pathname?.startsWith('/hr/')) return <HRSessionLoading />;
  return isStudentDashboardPath(pathname) ? <StudentDashboardSkeleton /> : <SplashScreen />;
}
