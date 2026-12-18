'use client';

import type { RootState } from 'src/redux/store';

import { useId, useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Tab, Alert } from '@mui/material';
import { Iconify } from 'src/components/iconify';
import { useSearchParams } from 'next/navigation';
import { RouterLink } from 'src/routes/components';
import { CustomTabs } from 'src/components/custom-tabs';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useTransportNotificationCatalogueQuery } from 'src/redux/transport/notifications-api';
import { transportPaths, transportNotificationPermissions } from 'src/constants/transport-menu';
import { notificationQueuePauseMessage } from 'src/redux/academic-notifications/response-adapters';

import { TransportNotificationRules } from './notification-rules';
import { TransportNotificationHistory } from './notification-history';
import { TransportNotificationTemplates } from './notification-templates';
import { transportNotificationHref, transportNotificationView, transportNotificationEventOptions } from './notification-workspace';

const tabs = [
  { value: 'rules', label: 'Rules', icon: GlobalIcons.academicFieldSettings },
  { value: 'templates', label: 'Templates', icon: GlobalIcons.admissionDetails },
  { value: 'history', label: 'Delivery History', icon: GlobalIcons.history },
] as const;

export default function TransportNotificationScreen() {
  const tabId = useId();
  const [actionSlot, setActionSlot] = useState<HTMLDivElement | null>(null);
  const params = useSearchParams();
  const auth = useSelector((state: RootState) => state.auth);
  const identity = { userCacheKey: auth.user?.sub ?? '', tenantCacheKey: auth.sessionContext?.tenantId ?? '' };
  const canManage = hasGrantedPermission(auth.permissions, transportNotificationPermissions.manage);
  const canRemove = hasGrantedPermission(auth.permissions, transportNotificationPermissions.remove);
  const ready = Boolean(identity.userCacheKey && identity.tenantCacheKey);
  const catalogue = useTransportNotificationCatalogueQuery(identity, {
    skip: !ready, refetchOnMountOrArgChange: true, refetchOnFocus: true,
  });
  const eventOptions = transportNotificationEventOptions(catalogue.currentData?.events);
  const { view, eventKey } = transportNotificationView(params, eventOptions);
  const message = notificationQueuePauseMessage(catalogue.currentData);
  const panelId = `${tabId}-${view}-panel`;
  const navigation = (
    <CustomTabs value={view} aria-label="Transport notifications" variant="scrollable" scrollButtons="auto"
      allowScrollButtonsMobile sx={{ flex: 1, minWidth: 0 }}>
      {tabs.map(({ value, label, icon }) => (
        <Tab key={value} component={RouterLink} href={transportNotificationHref(value, eventKey)}
          id={`${tabId}-${value}`} aria-controls={`${tabId}-${value}-panel`} value={value} label={label}
          icon={<Iconify icon={icon} width={20} aria-hidden />} iconPosition="start" />
      ))}
    </CustomTabs>
  );
  const panelLabel = `${tabId}-${view}`;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: { xs: 'auto', md: 1 }, minHeight: 0, minWidth: 0, gap: 1 }}>
      <CustomBreadcrumbs heading="Transport Notifications"
        headingComponent="h1" layout="inline"
        description="Configure in-app Transport notifications and review delivery history."
        links={[{ name: 'Transport', href: transportPaths.dashboard }, { name: 'Notifications' }]} sx={{ px: 1 }} />
      {message && <Alert severity="warning" sx={{ mx: 1 }}>
        {message} You can edit rules and templates while delivery is paused.
      </Alert>}
      <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: { md: 'center' },
        flexShrink: 0, minWidth: 0, bgcolor: 'background.paper', borderRadius: 1 }}>
        {navigation}
        {view === 'templates' && <Box ref={setActionSlot} />}
      </Box>
      {ready && (
        <Box key={`${identity.tenantCacheKey}:${identity.userCacheKey}:${view}`} role="tabpanel"
          id={panelId} aria-labelledby={panelLabel}
          sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, minWidth: 0, gap: 1 }}>
          {view === 'rules' && <TransportNotificationRules identity={identity} catalogue={catalogue} canManage={canManage}
            eventKey={eventKey} eventOptions={eventOptions} />}
          {view === 'templates' && <TransportNotificationTemplates identity={identity} eventKey={eventKey}
            catalogue={catalogue} canManage={canManage} canRemove={canRemove} actionSlot={actionSlot} eventOptions={eventOptions} />}
          {view === 'history' && <TransportNotificationHistory identity={identity} eventKey={eventKey} eventOptions={eventOptions} />}
        </Box>
      )}
    </Box>
  );
}
