import React, { Suspense } from 'react';
import AnnouncementScreen from 'src/screens/communication/announcement';
import AnnouncementWorkspaceSkeleton from 'src/screens/communication/announcement/components/AnnouncementSkeletons';

const Announcement = () => (
  <Suspense fallback={<AnnouncementWorkspaceSkeleton />}>
    <AnnouncementScreen />
  </Suspense>
);

export default Announcement;
