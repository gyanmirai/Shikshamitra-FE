'use client';

import type { TabComponentType } from 'src/screens/hr/leave-request';

import React from 'react';
import { Box } from '@mui/material';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import AnnouncementCategory from './announcementCategory/announcementCategoryForm';

const SettingAnnouncement = (props: TabComponentType) => (
  <Box>
    <CustomBreadcrumbs
      heading="Setting Announcement"
      description="Manage announcement categories."
      links={[
        { name: 'Communication', href: '/communication/dashboard' },
        { name: 'Settings' },
        { name: 'Setting Announcement' },
      ]}
    />
    {/* Component for managing announcement categories */}
    <AnnouncementCategory />
  </Box>
);

export default SettingAnnouncement;
