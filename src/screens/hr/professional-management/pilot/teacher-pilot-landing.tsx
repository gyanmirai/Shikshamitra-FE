'use client';

import type { RootState } from 'src/redux/store';

import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'src/routes/hooks';
import { hasGrantedPermission } from 'src/utils/permissions';
import { SplashScreen } from 'src/components/loading-screen';
import { hrPaths, hrPilotPermissions, teacherPilotCpdPermissions, teacherPilotWorkPermissions } from 'src/constants/hr-menus';

export default function TeacherPilotLanding() {
  const router = useRouter();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const routes = hrPaths.professionalManagement;
  const destination = hasGrantedPermission(permissions, teacherPilotWorkPermissions)
    ? routes.myWork
    : hasGrantedPermission(permissions, teacherPilotCpdPermissions)
      ? routes.cpdVerification
      : routes.pilotSetup;
  const hasAccess = hasGrantedPermission(permissions, [
    ...teacherPilotWorkPermissions, ...teacherPilotCpdPermissions, hrPilotPermissions.manageCohort,
  ]);

  useEffect(() => {
    if (hasAccess) router.replace(destination);
  }, [destination, hasAccess, router]);

  return <SplashScreen />;
}
