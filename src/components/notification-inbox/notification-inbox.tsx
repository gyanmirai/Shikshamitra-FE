import type { NotificationInboxItem } from 'src/redux/communication/notification-self-api';

import dayjs from 'dayjs';
import { varAlpha } from 'src/theme/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { EmptyContent } from 'src/components/empty-content';
import { Box, List, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import { usePersonalNotificationInboxInfiniteQuery } from 'src/redux/communication/notification-self-api';

import { NotificationInboxRow } from './notification-inbox-item';
import { notificationDay, needsNotificationAttention, orderAnnouncementPriorities } from './notification-presentation';

// The drawer's scrollbar owns the height limit for the entire feed.
const notificationListSx = { maxHeight: 'none' };

export function NotificationInbox({ owner, unreadOnly, onOpen, onOpenDocuments }: {
  owner: string;
  unreadOnly: boolean;
  onOpen: () => void;
  onOpenDocuments?: (id: string) => void;
}) {
  const query = usePersonalNotificationInboxInfiniteQuery({ owner, unreadOnly }, {
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
    pollingInterval: 30000,
    skipPollingIfUnfocused: true,
  });
  const entries = new Map<string, NotificationInboxItem>();
  query.currentData?.pages.forEach(({ items }) => items.forEach((item) => entries.set(item.id, item)));
  const attention: NotificationInboxItem[] = [];
  const days = new Map<string, NotificationInboxItem[]>();
  const now = dayjs();
  entries.forEach((item) => {
    if (needsNotificationAttention(item)) {
      attention.push(item);
      return;
    }
    const day = notificationDay(item.creationTime, now);
    const group = days.get(day);
    if (group) group.push(item);
    else days.set(day, [item]);
  });
  const { error } = query;
  const nextPageFailed = query.isFetchNextPageError && error && 'status' in error &&
    (error.status === 'FETCH_ERROR' || error.status === 'TIMEOUT_ERROR' ||
      (typeof error.status === 'number' && error.status >= 500));

  if (query.isError && !nextPageFailed) {
    return (
      <Alert severity="error" sx={{ m: 2 }} action={
        <Button size="small" color="inherit" startIcon={<Iconify icon={GlobalIcons.refresh} width={16} />} onClick={() => query.refetch()}>
          Retry
        </Button>
      }>
        Your notifications could not be loaded.
      </Alert>
    );
  }
  if (!query.currentData && query.isFetching) {
    return (
      <Stack role="status" aria-label="Loading notifications" aria-busy="true">
        <Box sx={{ px: 2, py: 0.75, bgcolor: 'background.neutral' }}>
          <Skeleton variant="text" width={64} />
        </Box>
        {[0, 1, 2].map((index) => (
          <Stack key={index} direction="row" gap={1.25} sx={{ px: 2, py: 1.25, borderBottom: 1, borderColor: 'divider' }}>
            <Skeleton variant="rounded" width={24} height={24} sx={{ flexShrink: 0, mt: 0.25 }} />
            <Stack gap={0.25} sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" justifyContent="space-between" gap={1}>
                <Skeleton variant="text" width="62%" />
                <Skeleton variant="text" width={44} />
              </Stack>
              <Skeleton variant="text" width="46%" />
              <Skeleton variant="text" width="94%" />
              <Skeleton variant="text" width="68%" />
            </Stack>
          </Stack>
        ))}
      </Stack>
    );
  }
  if (!entries.size) {
    return (
      <EmptyContent
        title={unreadOnly ? 'You have no unread notifications.' : 'You have no notifications yet.'}
        slotProps={{ img: { maxWidth: 112 } }}
        sx={{ height: 'auto', flex: 1, minHeight: 0, py: 3 }}
      />
    );
  }

  return (
    <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
      <Stack>
        {attention.length > 0 && (
          <Box component="section" aria-label="Needs your attention" sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Stack direction="row" gap={0.75} alignItems="center" sx={(theme) => ({
              px: 2, py: 0.75, borderBottom: 1, borderColor: 'divider',
              bgcolor: varAlpha(theme.vars.palette.warning.mainChannel, 0.12),
            })}>
              <Iconify icon={GlobalIcons.warning} width={16} sx={{ color: 'warning.main' }} />
              <Typography component="h3" variant="caption" fontWeight={700}>Needs your attention</Typography>
            </Stack>
            <List disablePadding aria-label="Actionable notifications" sx={notificationListSx}>
              {orderAnnouncementPriorities(attention).map((item) => <NotificationInboxRow key={item.id} item={item} owner={owner} onOpen={onOpen} onOpenDocuments={onOpenDocuments} attention />)}
            </List>
          </Box>
        )}
        {Array.from(days, ([day, items]) => (
          <Box key={day} sx={{ '& + &': { borderTop: 1, borderColor: 'divider' } }}>
            <Typography component="h3" variant="caption" fontWeight={700} color="text.secondary"
              sx={{ px: 2, py: 0.75, display: 'block', bgcolor: 'background.neutral', borderBottom: 1, borderColor: 'divider' }}>{day}</Typography>
            <List disablePadding aria-label={day} sx={notificationListSx}>
              {orderAnnouncementPriorities(items).map((item) => <NotificationInboxRow key={item.id} item={item} owner={owner} onOpen={onOpen} onOpenDocuments={onOpenDocuments} />)}
            </List>
          </Box>
        ))}
        {nextPageFailed && <Alert severity="error" sx={{ mx: 2, mt: 1 }}>More notifications could not be loaded.</Alert>}
        {(query.hasNextPage || nextPageFailed) && (
          <Stack alignItems="center" sx={{ px: 2, py: 1, borderTop: 1, borderColor: 'divider' }}>
            <Button size="small" color="primary" loading={query.isFetchingNextPage}
              disabled={query.isFetching && !query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
              {nextPageFailed ? 'Retry loading more' : 'Load more'}
            </Button>
          </Stack>
        )}
      </Stack>
    </Scrollbar>
  );
}
