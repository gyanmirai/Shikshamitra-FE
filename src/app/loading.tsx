'use client';

import { usePathname } from 'next/navigation';
import { SplashScreen } from 'src/components/loading-screen';
import {
  isStudentDashboardPath,
  StudentDashboardSkeleton,
} from 'src/screens/student/dashboard/components/student-dashboard-skeleton';

// ----------------------------------------------------------------------

export default function Loading() {
  const pathname = usePathname();
  return isStudentDashboardPath(pathname) ? <StudentDashboardSkeleton /> : <SplashScreen />;
}
