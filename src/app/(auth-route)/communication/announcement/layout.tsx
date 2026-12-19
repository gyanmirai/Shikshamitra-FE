'use client';

import { communicationPermissions } from 'src/constants/comminication-menu';
import StudentPermissionGuard from 'src/components/student-permission-guard';
import AnnouncementWorkspaceSkeleton from 'src/screens/communication/announcement/components/AnnouncementSkeletons';

const AnnouncementLayout = ({ children }: { children: React.ReactNode }) => (
  <StudentPermissionGuard
    permissionKey={communicationPermissions.announcement}
    requiredAllPermissions={[communicationPermissions.announcementView]}
    loadingFallback={<AnnouncementWorkspaceSkeleton />}
  >
    {children}
  </StudentPermissionGuard>
);

export default AnnouncementLayout;
