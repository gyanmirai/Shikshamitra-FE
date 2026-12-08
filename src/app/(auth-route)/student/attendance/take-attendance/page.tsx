'use client';

import { lazy, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import AttendanceRegisterQueue from 'src/screens/student/attendance/take-attendance/attendance-register-queue';
import AttendanceLoadingSkeleton from 'src/screens/student/attendance/take-attendance/attendance-loading-skeleton';

const TakeAttendanceScreen = lazy(() => import('src/screens/student/attendance/take-attendance'));

function AttendanceRoute() {
  const params = useSearchParams();
  return params.get('dashboard') === 'pending-registers' ? (
    <AttendanceRegisterQueue />
  ) : (
    <TakeAttendanceScreen />
  );
}

export default function TakeAttendancePage() {
  return (
    <Suspense fallback={<AttendanceLoadingSkeleton label="Loading attendance" />}>
      <AttendanceRoute />
    </Suspense>
  );
}
