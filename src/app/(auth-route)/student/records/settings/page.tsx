'use client';

import type { RootState } from 'src/redux/store';

import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { SplashScreen } from 'src/components/loading-screen';
import { hasGrantedPermission } from 'src/utils/permissions';
import { studentRecordSettings } from 'src/constants/student-menu';

export default function Page() {
  const router = useRouter();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const destination = studentRecordSettings.find((item) => hasGrantedPermission(permissions, item.permission))?.path;

  useEffect(() => {
    if (destination) router.replace(destination);
  }, [destination, router]);

  return <SplashScreen />;
}
