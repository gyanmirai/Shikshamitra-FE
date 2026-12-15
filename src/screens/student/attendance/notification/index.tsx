'use client';

import { useId, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Tab, Alert } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { CustomTabs } from 'src/components/custom-tabs';
import { studentPaths } from 'src/constants/student-menu';
import { useRouter, useSearchParams } from 'next/navigation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useStudentNotificationCatalogueQuery } from 'src/redux/student/notifications/api';
import { notificationQueuePauseMessage } from 'src/redux/academic-notifications/response-adapters';

import { StudentNotificationRules } from './notification-rules';
import { studentNotificationHref } from './notification-events';
import { useNotificationAccess } from './use-notification-access';
import { StudentNotificationHistory } from './notification-history';
import { StudentNotificationTemplates } from './notification-templates';

const views = [
  { value: 'rules', label: 'Rules', icon: GlobalIcons.academicFieldSettings },
  { value: 'templates', label: 'Templates', icon: GlobalIcons.admissionDetails },
  { value: 'history', label: 'Delivery History', icon: GlobalIcons.history },
] as const;

type View = (typeof views)[number]['value'];

export default function StudentNotificationScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const tabId = useId();
  const [templateActions, setTemplateActions] = useState<HTMLDivElement | null>(null);
  const access = useNotificationAccess();
  const requested = params.get('view');
  const view = views.find(({ value }) => value === requested)?.value ?? 'rules';
  const catalogue = useStudentNotificationCatalogueQuery(access.identity, {
    skip: !access.canView,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });
  const ownerKey = `${access.identity.tenantCacheKey}:${access.identity.userCacheKey}`;
  const pauseMessage = notificationQueuePauseMessage(catalogue.currentData);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: { xs: 'auto', md: 1 }, minHeight: 0,
      minWidth: 0, overflow: { md: 'hidden' }, gap: 1 }}>
      <CustomBreadcrumbs
        heading="Student Notifications"
        headingComponent="h1"
        description="Manage in-app alerts for Student Attendance, Admissions, and Onboarding."
        links={[{ name: 'Student', href: studentPaths.dashboard }, { name: 'Notifications' }]}
        sx={{ px: 1 }}
      />
      {!access.canView && access.permissionsInitialized && (
        <Alert severity="warning" sx={{ mx: 1 }}>You do not have access to Student Notifications.</Alert>
      )}
      {access.canView && pauseMessage && <Alert severity="warning" sx={{ mx: 1 }}>{pauseMessage}</Alert>}
      {access.canView && (
        <>
          <Box sx={{
            display: 'flex', flexWrap: 'wrap', alignItems: 'center', flexShrink: 0, minWidth: 0,
            bgcolor: 'background.paper', borderRadius: 1.5,
          }}>
            <CustomTabs value={view} aria-label="Student notification workspace" variant="scrollable"
              scrollButtons="auto" allowScrollButtonsMobile
              slotProps={{ flexContainer: { gap: { xs: 0, sm: 1 } } }}
              sx={{ minWidth: 0, flex: { xs: '1 1 100%', md: '1 1 auto' }, borderRadius: 'inherit' }}
              onChange={(_, nextView: View) => {
                const preserved = Object.fromEntries([...params.entries()].filter(([key]) =>
                  ['ruleScope', 'ruleEvent', 'templateEvent', 'templateScope', 'historyEvent', 'historyCursor'].includes(key)));
                router.push(studentNotificationHref(nextView, preserved), { scroll: false });
              }}>
              {views.map(({ value, label, icon }) => (
                <Tab key={value} id={`${tabId}-${value}-tab`} aria-controls={`${tabId}-${value}-panel`}
                  value={value} label={label} icon={<Iconify icon={icon} width={20} aria-hidden />} iconPosition="start" />
              ))}
            </CustomTabs>
            <Box ref={setTemplateActions} sx={{ ml: 'auto', minWidth: 0, '&:empty': { display: 'none' } }} />
          </Box>
          {views.map(({ value }) => (
            <Box key={value} role="tabpanel" id={`${tabId}-${value}-panel`} aria-labelledby={`${tabId}-${value}-tab`}
              hidden={view !== value}
              sx={{
                display: view === value ? 'flex' : 'none', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0,
                overflow: { md: 'hidden' }, gap: 1,
              }}>
              {view === value && value === 'rules' && <StudentNotificationRules key={ownerKey} access={access} catalogue={catalogue} />}
              {view === value && value === 'templates' && <StudentNotificationTemplates key={ownerKey} access={access}
                catalogue={catalogue} actionsContainer={templateActions} />}
              {view === value && value === 'history' &&
                <StudentNotificationHistory key={ownerKey} identity={access.identity} catalogue={catalogue} />}
            </Box>
          ))}
        </>
      )}
    </Box>
  );
}
