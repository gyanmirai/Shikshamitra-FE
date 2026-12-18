'use client';

import type { RootState } from 'src/redux/store';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { useSelector } from 'react-redux';
import { useSession } from 'next-auth/react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { varHover } from 'src/components/animate';
import { useId, useState, useEffect } from 'react';
import { useBoolean } from 'src/hooks/use-boolean';
import { CustomTabs } from 'src/components/custom-tabs';
import { hasGrantedPermission } from 'src/utils/permissions';
import { hrPaths, appraisalPermissions } from 'src/constants/hr-menus';
import { webPushOwner } from 'src/hooks/notifications/web-push-device';
import { useAppraisalDeadlinesQuery } from 'src/redux/hr/appraisal-insights-api';
import EnableNotifications from 'src/components/notification-inbox/enable-notifications';
import { NotificationInbox } from 'src/components/notification-inbox/notification-inbox';
import { NotificationPreferences } from 'src/components/notification-inbox/notification-preferences';
import { usePersonalNotificationUnreadCountQuery } from 'src/redux/communication/notification-self-api';
import { Box, Tab, Alert, Badge, Stack, Button, Drawer, SvgIcon, Tooltip, IconButton, Typography } from '@mui/material';
import { NotificationAnnouncementDocuments } from 'src/components/notification-inbox/notification-announcement-documents';

type InboxTab = 'all' | 'unread';

export function NotificationsDrawer() {
  const { data, status } = useSession();
  const profile = (data as { profile?: { sub?: string; tenantid?: string } } | null)?.profile;
  const { user, sessionContext } = useSelector((state: RootState) => state.auth);
  const owner = status === 'authenticated' && sessionContext?.tenantId === profile?.tenantid && user?.sub === profile?.sub
    ? webPushOwner(profile?.tenantid, profile?.sub) : null;
  return owner ? <OwnedNotificationsDrawer key={owner} owner={owner} /> : null;
}

function OwnedNotificationsDrawer({ owner }: { owner: string }) {
  const descriptionId = useId();
  const drawerId = useId();
  const drawer = useBoolean();
  const preferences = useBoolean();
  const openDrawer = drawer.onTrue;
  const [tab, setTab] = useState<InboxTab>('all');
  const [documentNoticeId, setDocumentNoticeId] = useState<string>();
  const closeDocuments = () => {
    setDocumentNoticeId(undefined);
    if (!documentNoticeId) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('announcementDocuments') === documentNoticeId) {
      url.searchParams.delete('announcementDocuments');
      url.searchParams.delete('openNotifications');
      window.history.replaceState(window.history.state, '', url);
    }
  };
  const closeDrawer = () => {
    closeDocuments();
    drawer.onFalse();
  };
  const unread = usePersonalNotificationUnreadCountQuery(owner, {
    refetchOnFocus: true, refetchOnMountOrArgChange: true, pollingInterval: 60000, skipPollingIfUnfocused: true,
  });
  const canReadAppraisals = useSelector((state: RootState) =>
    appraisalPermissions.some(permission => hasGrantedPermission(state.auth.permissions, permission))
  );
  const deadlines = useAppraisalDeadlinesQuery(owner, {
    skip: !canReadAppraisals, refetchOnFocus: true, refetchOnMountOrArgChange: true,
    pollingInterval: 300000, skipPollingIfUnfocused: true,
  });
  const reminders = canReadAppraisals && !deadlines.isError ? deadlines.currentData ?? [] : [];
  const due = reminders.reduce((sum, item) => sum + item.overdue + item.dueSoon, 0);
  const unreadCount = unread.isError ? undefined : unread.currentData?.unreadCount;
  const unreadDescription = unreadCount === undefined ? '' : `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`;

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('openNotifications') === '1') {
      openDrawer();
      const noticeId = url.searchParams.get('announcementDocuments');
      if (noticeId && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(noticeId)) {
        setDocumentNoticeId(noticeId);
      } else {
        url.searchParams.delete('openNotifications');
        url.searchParams.delete('announcementDocuments');
        window.history.replaceState(window.history.state, '', url);
      }
    }
    if (!('serviceWorker' in navigator)) return undefined;
    const openFromWorker = (event: MessageEvent) => {
      if (typeof ServiceWorker !== 'undefined' && event.source instanceof ServiceWorker &&
        event.source.scriptURL === new URL('/notification-sw.js', window.location.origin).href &&
        event.data?.type === 'OPEN_SCHOOL_NOTIFICATIONS') {
        openDrawer();
        event.ports[0]?.postMessage('NOTIFICATIONS_OPENED');
      }
    };
    navigator.serviceWorker.addEventListener('message', openFromWorker);
    return () => navigator.serviceWorker.removeEventListener('message', openFromWorker);
  }, [openDrawer]);

  return (
    <>
      <span id={descriptionId} hidden>{unreadDescription}{due > 0 && `, ${due} appraisal actions due`}</span>
      <IconButton data-slot="notifications" aria-label="Open notifications" aria-describedby={descriptionId} aria-haspopup="dialog"
        component={motion.button} whileTap="tap" whileHover="hover" variants={varHover(1.05)}
        onClick={drawer.onTrue}>
        <Badge badgeContent={due ? (unreadCount ?? 0) + due : unreadCount} color="error" aria-hidden="true">
          <SvgIcon>
            {/* https://icon-sets.iconify.design/solar/bell-bing-bold-duotone/ */}
            <path
              fill="currentColor"
              d="M18.75 9v.704c0 .845.24 1.671.692 2.374l1.108 1.723c1.011 1.574.239 3.713-1.52 4.21a25.794 25.794 0 0 1-14.06 0c-1.759-.497-2.531-2.636-1.52-4.21l1.108-1.723a4.393 4.393 0 0 0 .693-2.374V9c0-3.866 3.022-7 6.749-7s6.75 3.134 6.75 7"
              opacity="0.5"
            />
            <path
              fill="currentColor"
              d="M12.75 6a.75.75 0 0 0-1.5 0v4a.75.75 0 0 0 1.5 0zM7.243 18.545a5.002 5.002 0 0 0 9.513 0c-3.145.59-6.367.59-9.513 0"
            />
          </SvgIcon>
        </Badge>
      </IconButton>

      <Drawer open={drawer.value} onClose={closeDrawer} anchor="right"
        slotProps={{ paper: { role: 'dialog', 'aria-modal': true, 'aria-labelledby': drawerId, sx: { width: 1, maxWidth: 420, overflow: 'hidden' } } }}>
        <Stack direction="row" alignItems="center" gap={1} sx={{ py: 1.5, pl: 2, pr: 1.5, flexShrink: 0 }}>
          <Typography id={drawerId} variant="h6" sx={{ flexGrow: 1 }}>{documentNoticeId ? 'Announcement documents' : 'Notifications'}</Typography>
          <Tooltip title="Notification preferences">
            <IconButton aria-label="Notification preferences" onClick={preferences.onTrue}>
              <Iconify icon={GlobalIcons.notificationPreferences} width={18} />
            </IconButton>
          </Tooltip>
          <IconButton aria-label="Close notifications" onClick={closeDrawer}><Iconify icon="mingcute:close-line" width={18} /></IconButton>
        </Stack>
        {documentNoticeId ? (
          <Stack spacing={2} sx={{ p: 2, overflowY: 'auto' }}>
            <Button autoFocus size="small" color="inherit" sx={{ alignSelf: 'flex-start' }}
              onClick={closeDocuments}>
              Back to notifications
            </Button>
            <NotificationAnnouncementDocuments key={documentNoticeId} owner={owner} id={documentNoticeId} />
          </Stack>
        ) : (
          <>
            {reminders.length > 0 && (
              <Stack spacing={1} sx={{ px: 2, pb: 1, overflowY: 'auto', maxHeight: '30%', flexShrink: 0 }}>
                {reminders.map(item => (
                  <Alert key={item.academicYearId} severity={item.overdue ? 'warning' : 'info'}>
                    <Link onClick={closeDrawer} href={`${hrPaths.professionalManagement.appraisals}?academicYearId=${item.academicYearId}`}>
                      Appraisal actions for {item.year}
                    </Link>
                    <Typography variant="body2">{item.overdue} overdue · {item.dueSoon} due within 7 days</Typography>
                    <Typography variant="caption">Earliest deadline {item.nextDate}</Typography>
                  </Alert>
                ))}
              </Stack>
            )}
            <CustomTabs density="compact" aria-label="Notification inbox filters" value={tab} guardUnsavedChanges={false}
              sx={{ borderBlock: 1, borderColor: 'divider' }}
              onChange={(_, value: InboxTab) => setTab(value)}>
              <Tab value="all" label="All" id={`${drawerId}-all`} aria-controls={`${drawerId}-inbox`} />
              <Tab value="unread" label={unreadCount ? `Unread (${unreadCount})` : 'Unread'}
                id={`${drawerId}-unread`} aria-controls={`${drawerId}-inbox`} />
            </CustomTabs>
            <Box id={`${drawerId}-inbox`} role="tabpanel" aria-labelledby={`${drawerId}-${tab}`}
              sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
              {drawer.value && <NotificationInbox key={tab} owner={owner} unreadOnly={tab === 'unread'} onOpen={closeDrawer}
                onOpenDocuments={setDocumentNoticeId} />}
            </Box>
          </>
        )}
      </Drawer>
      {preferences.value && (
        <NotificationPreferences owner={owner} onClose={preferences.onFalse} deviceSettings={<EnableNotifications />} />
      )}
    </>
  );
}
