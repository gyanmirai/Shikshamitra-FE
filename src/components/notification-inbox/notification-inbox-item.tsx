import type { NotificationInboxItem } from 'src/redux/communication/notification-self-api';

import Link from 'next/link';
import { Label } from 'src/components/label';
import { useId, useRef, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { GlobalIcons } from 'src/utils/icons';
import { varAlpha, stylesMode } from 'src/theme/styles';
import { fTime, fDateTime } from 'src/utils/format-time';
import { Box, Alert, Stack, Button, ListItem, ButtonBase, Typography } from '@mui/material';
import { useChangePersonalNotificationItemMutation } from 'src/redux/communication/notification-self-api';

import { studentNotificationAction } from './student-notification-action';
import { NotificationStudentRecordAction } from './notification-student-record-action';
import { NotificationFinanceRecordAction } from './notification-finance-record-action';
import { notificationOrigin, presentNotification, announcementPriority } from './notification-presentation';

const academicReportDownload = /^\/api\/academic-reports\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/download$/i;

export function NotificationInboxRow({ item, owner, attention, onOpen, onOpenDocuments }: {
  item: NotificationInboxItem;
  owner: string;
  attention?: boolean;
  onOpen: () => void;
  onOpenDocuments?: (id: string) => void;
}) {
  const contentId = useId();
  const titleButton = useRef<HTMLButtonElement>(null);
  const sending = useRef(false);
  const [change, mutation] = useChangePersonalNotificationItemMutation();
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [updated, setUpdated] = useState<NotificationInboxItem>();
  const readAt = item.readAt ?? updated?.readAt;
  const acknowledgedAt = item.acknowledgedAt ?? updated?.acknowledgedAt;
  const mustAcknowledge = item.requiresAcknowledgement && !acknowledgedAt;
  const { title, message, isLessonPlan, link } = presentNotification(item);
  const priority = announcementPriority(item);
  const origin = notificationOrigin(item, isLessonPlan);
  const priorityAccent = priority?.color === 'error' || priority?.color === 'warning'
    ? `${priority.color}.main` : undefined;
  const studentAction = studentNotificationAction(item, link);
  const documentsLink = item.hasAnnouncementDocuments ? link : null;
  const isReportDownload = !studentAction && link !== null && academicReportDownload.test(link);
  const hasSummaryActions = item.requiresReview || mustAcknowledge || isReportDownload || acknowledgedAt;

  async function changeItem(action: 'read' | 'acknowledge') {
    if (sending.current) return;
    sending.current = true;
    setError('');
    try {
      const saved = await change({ owner, id: item.id, action }).unwrap();
      titleButton.current?.focus();
      setUpdated(saved);
    } catch {
      setError(action === 'read' ? 'The notification could not be marked read.' : 'The acknowledgement could not be saved.');
    } finally {
      sending.current = false;
    }
  }

  return (
    <ListItem disableGutters sx={{
      px: 2, py: 1.25, display: 'grid', alignItems: 'start',
      gridTemplateColumns: '24px minmax(0, 1fr)', gap: 1.25,
      position: 'relative',
      '&:not(:first-of-type)': { borderTop: 1, borderColor: 'divider' },
      ...(priorityAccent && {
        '&::before': {
          content: '""', position: 'absolute', insetInlineStart: 0, top: 0, bottom: 0,
          width: 3, bgcolor: priorityAccent,
        },
      }),
    }}>
      <Box aria-hidden sx={(theme) => ({
        width: 24, height: 24, mt: 0.25, display: 'grid', placeItems: 'center', borderRadius: 0.75,
        bgcolor: readAt ? 'background.neutral' : varAlpha(theme.vars.palette.primary.mainChannel, 0.14),
        color: readAt ? 'text.secondary' : 'primary.dark',
        [stylesMode.dark]: { color: readAt ? 'text.secondary' : 'primary.light' },
      })}>
        <Iconify width={16} icon={origin.icon} />
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
          <Typography component="h4" variant="subtitle2" sx={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>
            <ButtonBase ref={titleButton} aria-expanded={expanded} aria-controls={contentId}
              aria-describedby={!readAt ? `${contentId}-unread` : undefined}
              onClick={() => setExpanded((previous) => !previous)}
              sx={{
                display: 'inline-block', verticalAlign: 'top', maxWidth: 1,
                typography: 'subtitle2', color: 'text.primary', minHeight: 24,
                '@media (any-pointer: coarse)': {
                  minWidth: 44,
                  '&::after': { content: '""', position: 'absolute', insetBlock: '-10px', insetInline: 0 },
                },
                textAlign: 'start', whiteSpace: 'normal', overflowWrap: 'anywhere', fontWeight: readAt ? 600 : 700,
                borderRadius: 0.5,
                '&.Mui-focusVisible': { outline: 2, outlineColor: 'primary.main', outlineOffset: 2 },
                '&:hover': { textDecoration: 'underline' },
              }}>
              {title}
            </ButtonBase>
          </Typography>
          {!readAt && <span id={`${contentId}-unread`} hidden>Unread</span>}
          <Stack direction="row" alignItems="center" gap={0.625} sx={{ flexShrink: 0, pt: 0.125 }}>
            {!readAt && <Box component="span" aria-hidden sx={{
              width: 6, height: 6, borderRadius: '50%', bgcolor: 'primary.main', flexShrink: 0,
            }} />}
            <Typography component="time" dateTime={item.creationTime} variant="caption" color="text.secondary"
              title={fDateTime(item.creationTime) ?? undefined} sx={{ whiteSpace: 'nowrap' }}>
              {attention ? fDateTime(item.creationTime, 'D MMM, h:mm a') : fTime(item.creationTime)}
            </Typography>
          </Stack>
        </Stack>
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75} sx={{ mt: 0.5, mb: 0.5 }}>
          <Typography variant="caption" color="text.secondary" fontWeight={500} sx={{ overflowWrap: 'anywhere' }}>
            {origin.label}
          </Typography>
          {priority && <Label color={priority.color}>{priority.label}</Label>}
        </Stack>
        {!expanded && message && <Typography variant="body2" color="text.secondary" sx={{
          display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere',
        }}>{message}</Typography>}
        {hasSummaryActions && (
          <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 0.5 }}>
            {item.requiresReview && <Button size="small" color="primary" aria-expanded={expanded} aria-controls={contentId}
              onClick={() => setExpanded((previous) => !previous)} sx={{ px: 0 }}>
              {expanded ? 'Hide feedback' : 'Review feedback'}
            </Button>}
            {mustAcknowledge && <Button size="small" color="primary" loading={mutation.isLoading}
              onClick={() => changeItem('acknowledge')} sx={{ px: 0 }}>Acknowledge</Button>}
            {isReportDownload && (
              <Button size="small" variant="contained" color="inherit" component="a" href={link}
                startIcon={<Iconify icon={GlobalIcons.download} />}>
                Download report
              </Button>
            )}
            {acknowledgedAt && <Label color="success" sx={{ alignSelf: 'center' }}>Acknowledged</Label>}
          </Stack>
        )}
        {documentsLink && (
          <Button size="small" color="primary" component="a" href={documentsLink} sx={{ mt: 0.5, px: 0 }}
            onClick={(event) => {
              if (!onOpenDocuments || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              onOpenDocuments(item.id);
            }}>
            View documents
          </Button>
        )}
        {studentAction?.kind === 'record' && (
          <NotificationStudentRecordAction key={owner} owner={owner} id={item.id} label={studentAction.label} />
        )}
        {(item.sourceType === 'Finance.Payment' || item.sourceType === 'Finance.Fee') && (
          <NotificationFinanceRecordAction key={owner} owner={owner} id={item.id} isFeeReminder={item.sourceType === 'Finance.Fee'} />
        )}
        {studentAction?.kind === 'link' && studentAction.href && (
          <Button size="small" color="primary" LinkComponent={Link} href={studentAction.href} onClick={onOpen} sx={{ mt: 0.5, px: 0 }}>
            {studentAction.label}
          </Button>
        )}
        {error && <Alert severity="error" sx={{ mt: 0.5 }}>{error}</Alert>}
        <Box id={contentId} hidden={!expanded} sx={expanded ? { pb: 0.25 } : undefined}>
          {message && <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message}</Typography>}
          <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 0.5 }}>
            {link && !documentsLink && !isReportDownload && !studentAction && (
              <Button size="small" LinkComponent={Link} href={link} onClick={onOpen}>Open record</Button>
            )}
            {!readAt && <Button size="small" disabled={mutation.isLoading} onClick={() => changeItem('read')}>Mark as read</Button>}
            {!acknowledgedAt && !mustAcknowledge && (
              <Button size="small" disabled={mutation.isLoading} onClick={() => changeItem('acknowledge')}>Acknowledge</Button>
            )}
          </Stack>
        </Box>
      </Box>
    </ListItem>
  );
}
