'use client';

import Link from 'next/link';
import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Tab, Paper } from '@mui/material';
import { hrPaths } from 'src/constants/hr-menus';
import { useSearchParams } from 'next/navigation';
import { CustomTabs } from 'src/components/custom-tabs';
import { FormSlider } from 'src/components/form-slider';
import { Iconify } from 'src/components/iconify/iconify';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import DeliveryHistory from './Components/delivery-history';
import HrEventSettings from './Components/hr-event-settings';
import EmployeeNotificationManagement from './Components/EmployeeNoticationManagement';
import AttendanceLeaveNotificationManagement from './Components/AttendanceLeaveNotificationManagement';

const TABS = [
  {
    value: 'events',
    label: 'HR Events',
    icon: GlobalIcons.bell,
    Panel: HrEventSettings,
  },
  {
    value: 'deliveries',
    label: 'Delivery History',
    icon: 'mdi:history',
    Panel: DeliveryHistory,
  },
  {
    value: 'attendanceLeave',
    label: 'Attendance',
    icon: 'mdi:clipboard-list-outline',
    Panel: AttendanceLeaveNotificationManagement,
  },
  {
    value: 'employee',
    label: 'Invitations',
    icon: 'mdi:account-tie-outline',
    Panel: EmployeeNotificationManagement,
  },
];

export default function HRNotificationScreen() {
  const searchParams = useSearchParams();
  const currentIndex = Math.max(
    0,
    TABS.findIndex((tab) => tab.value === searchParams.get('tab'))
  );
  const { value, Panel } = TABS[currentIndex];
  const [isBackClick, setIsBackClick] = useState(false);

  return (
    <Box
      sx={{ height: '100%', minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}
    >
      <CustomBreadcrumbs
        heading="Notification"
        description="Choose HR alerts, check delivery and review staff invitations."
        hideRedundantLink
        links={[{ name: 'Notification' }]}
        sx={{ px: 1 }}
      />
      <Paper sx={{ flexShrink: 0, mb: 1 }}>
        <CustomTabs
          density="compact"
          value={value}
          onChange={(_, tab: string) => {
            setIsBackClick(currentIndex > TABS.findIndex((item) => item.value === tab));
          }}
          sx={{ borderRadius: 2 }}
          aria-label="Notification settings"
          variant="scrollable"
          scrollButtons="auto"
          slotProps={{ tab: { px: { xs: 1, sm: 1.5 } } }}
        >
          {TABS.map((tab) => (
            <Tab
              key={tab.value}
              component={Link}
              prefetch={false}
              href={`${hrPaths.notification}?${new URLSearchParams({
                ...Object.fromEntries(searchParams),
                tab: tab.value,
              })}`}
              id={`hr-notification-tab-${tab.value}`}
              aria-controls="hr-notification-panel"
              value={tab.value}
              label={tab.label}
              icon={
                <Iconify
                  icon={tab.icon}
                  width={18}
                  sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
                />
              }
              iconPosition="start"
            />
          ))}
        </CustomTabs>
      </Paper>
      <FormSlider
        steps={TABS}
        isBackClick={isBackClick}
        step={currentIndex}
        containerProps={{ sx: { p: 0, minHeight: 0, flex: 1 } }}
      >
        <Paper
          id="hr-notification-panel"
          role="tabpanel"
          aria-labelledby={`hr-notification-tab-${value}`}
          sx={{
            height: '100%',
            minHeight: 0,
            minWidth: 0,
            overflowY: 'auto',
            p: value === 'events' ? 0 : { xs: 1.5, sm: 2 },
          }}
        >
          <Panel />
        </Paper>
      </FormSlider>
    </Box>
  );
}
