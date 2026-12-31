'use client';

import type { RootState } from 'src/redux/store';

import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useRouter } from 'src/routes/hooks';
import { hasGrantedPermission } from 'src/utils/permissions';
import {
  hrPaths,
  hrPilotPermissions,
  appraisalPermissions,
  schoolCpdPermissions,
  teacherPilotCpdPermissions,
  teacherPilotWorkPermissions,
} from 'src/constants/hr-menus';

import HRWorkspaceLoading from '../../hr-workspace-loading';

const routes = hrPaths.professionalManagement;
const destinations = [
  { href: routes.appraisals, grants: appraisalPermissions },
  { href: routes.myWork, grants: teacherPilotWorkPermissions },
  { href: routes.cpdVerification, grants: teacherPilotCpdPermissions },
  { href: routes.pilotSetup, grants: hrPilotPermissions.manageCohort },
  { href: routes.schoolCpd, grants: schoolCpdPermissions },
];

export default function TeacherPilotLanding() {
  const router = useRouter();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const destination = destinations.find(({ grants }) => hasGrantedPermission(permissions, grants))?.href;

  useEffect(() => {
    if (destination) router.replace(destination);
  }, [destination, router]);

  return <HRWorkspaceLoading heading="Performance Management" />;
}
