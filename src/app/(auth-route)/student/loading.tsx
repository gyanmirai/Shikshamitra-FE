'use client';

import { usePathname } from 'next/navigation';
import { studentPaths } from 'src/constants/student-menu';
import { InquiryFormSkeleton } from 'src/screens/student/admissions/inquiry-management/inquiry-form-skeleton';
import OnboardingConfigurationSkeleton from 'src/screens/student/onboarding/onboarding-configuration-skeleton';
import { StudentDashboardSkeleton } from 'src/screens/student/dashboard/components/student-dashboard-skeleton';
import { ApplicationWorkspaceSkeleton } from 'src/screens/student/admissions/application-detail/application-workspace-skeleton';

export default function Loading() {
  const pathname = usePathname() ?? '/student';
  const path = pathname.replace(/\/$/, '');
  const { enrollment, onboarding } = studentPaths;

  if (path === studentPaths.dashboard || path === '/student/overview') {
    return <StudentDashboardSkeleton />;
  }
  if (path === onboarding.root || path === onboarding.setup) {
    return <OnboardingConfigurationSkeleton settings={false} embedded={false} />;
  }
  if (path === onboarding.settings || path.startsWith(`${onboarding.settings}/`)) {
    return <OnboardingConfigurationSkeleton settings embedded={false} />;
  }
  if (
    path.startsWith(`${enrollment.applications}/`) ||
    path.startsWith(`${enrollment.pipeline}/applications/`)
  ) {
    return <ApplicationWorkspaceSkeleton />;
  }
  if (path === enrollment.inquiryNew || /^\/student\/admissions\/inquiries\/[^/]+\/edit$/.test(path)) {
    return <InquiryFormSkeleton />;
  }

  // List and settings pages own their request skeletons, including their real
  // headers and filters. A generic route skeleton would render a second layout.
  // Nested route loading boundaries continue to handle their own suspense.
  return null;
}
