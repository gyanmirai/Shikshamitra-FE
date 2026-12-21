'use client';

import type { AnnouncementReceiptSummary } from 'src/redux/communication/communicationTypes';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';

import { useId } from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { GlobalIcons } from 'src/utils/icons';
import { Scrollbar } from 'src/components/scrollbar';
import FileUploader from 'src/components/custom-upload';
import { sanitizeHtml } from 'src/utils/sanitize-html';
import { Box, Stack, Button, Drawer, Skeleton, IconButton, Typography } from '@mui/material';
import { DetailField, DetailGrid, DetailSection } from 'src/components/detail-view';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import { CompactHeaderHelpContext } from 'src/components/custom-tooltip/header-help-spacing';
import {
  AnnouncementStatus,
  AnnouncementStatusColor,
} from 'src/enums/communication_announcement_status_type';
import { channelLabel, toChannelValue } from 'src/redux/communication/communicationMappers';

import { announcementPriorityOptions } from '../../announcementPriority';
import { formatAnnouncementDateTime } from '../../announcementDateTime';

import type { ISchoolWiseAnnouncement } from '../../type';

interface Props {
  announcement: ISchoolWiseAnnouncement | null;
  academicYearName?: string;
  receiptSummary?: AnnouncementReceiptSummary | null;
  receiptsLoading?: boolean;
  receiptsError?: boolean;
  onRetryReceipts?: () => void;
  open: boolean;
  onClose: () => void;
}

export default function SchoolManagementViewDetails({
  announcement,
  academicYearName,
  receiptSummary,
  receiptsLoading,
  receiptsError,
  onRetryReceipts,
  open,
  onClose,
}: Props) {
  const titleId = useId();
  if (!announcement) return null;

  const status = announcement.status as AnnouncementStatus;
  const priority =
    announcementPriorityOptions.find(({ value }) => value === announcement.priority) ??
    announcementPriorityOptions[0];
  const audience =
    announcement.audienceMode === 'AutoGroup'
      ? announcement.autoGroup?.roles.join(', ')
      : announcement.audience.map(({ label }) => label).join(', ');
  const selectedChannels = [...new Set(announcement.notification_preferences
    .map((channel) => toChannelValue(channel)).filter((channel): channel is CommunicationChannelType => channel !== undefined))];
  const channelCount = (channel: CommunicationChannelType) =>
    receiptSummary?.channelDeliveryCounts?.find((row) => row.channel === channel);
  const legacySentCount = (channel: CommunicationChannelType) => channel === CommunicationChannelType.InApp
    ? receiptSummary?.inAppSentCount : channel === CommunicationChannelType.Email ? receiptSummary?.emailSentCount : undefined;
  const attachments = announcement.attachments?.length
    ? announcement.attachments.map((file) => ({
        filePath: file.url,
        url: file.url,
        name: file.name,
        size: file.sizeInBytes,
        type: file.contentType,
      }))
    : (Array.isArray(announcement.attachment) ? announcement.attachment : [])
        .filter((file): file is string => typeof file === 'string')
        .map((url) => ({ filePath: url, url, name: url.split('/').pop() || 'Attachment' }));

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-modal': true,
          'aria-labelledby': titleId,
          sx: { width: { xs: '100%', sm: 'min(760px, 92vw)' }, maxWidth: '100%' },
        },
      }}
    >
      <CompactHeaderHelpContext.Provider value>
        <Stack
          direction="row"
          spacing={1.5}
          alignItems="center"
          sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider', flexShrink: 0 }}
        >
          <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
            <Typography id={titleId} component="h2" variant="h6" sx={{ overflowWrap: 'anywhere' }}>
              {announcement.title}
            </Typography>
            <InfoTooltipIcon
              compact
              title="Review the saved announcement and delivery details."
              label="Announcement information"
            />
          </Stack>
          <Label color={AnnouncementStatusColor[status] ?? 'default'}>
            {AnnouncementStatus[status] ?? 'Unknown'}
          </Label>
          <IconButton size="small" aria-label="Close announcement" onClick={onClose}>
            <Iconify icon={GlobalIcons.cancel} width={20} />
          </IconButton>
        </Stack>
        <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
          <Stack spacing={2} sx={{ p: 2 }}>
            <DetailSection
              title="General Information"
              icon={GlobalIcons.notebook}
              helpText="Announcement type, academic year, priority, and author."
            >
              <DetailGrid>
                <DetailField
                  label="Academic year"
                  value={academicYearName}
                  labelAppearance="standard"
                />
                <DetailField
                  label="Type"
                  value={announcement.type
                    .map(({ announcementType }) => announcementType)
                    .join(', ')}
                  labelAppearance="standard"
                />
                <DetailField
                  label="Priority"
                  value={<Label color={priority.color}>{priority.label}</Label>}
                  labelAppearance="standard"
                />
                <DetailField
                  label="Created by"
                  value={announcement.createdBy}
                  labelAppearance="standard"
                />
                <DetailField
                  label="Created on"
                  value={formatAnnouncementDateTime(announcement.createdOn)}
                  labelAppearance="standard"
                />
              </DetailGrid>
            </DetailSection>
            <DetailSection
              title="Audience and Delivery"
              icon={GlobalIcons.sendNotification}
              helpText="The recipients, channels, and publication window."
            >
              <DetailGrid>
                <DetailField label="Audience" value={audience} labelAppearance="standard" />
                <DetailField
                  label="Channels"
                  value={announcement.notification_preferences.join(', ')}
                  labelAppearance="standard"
                />
                <DetailField
                  label="Publish date and time"
                  value={formatAnnouncementDateTime(announcement.startDate)}
                  labelAppearance="standard"
                />
                <DetailField
                  label="Due date and time"
                  value={formatAnnouncementDateTime(announcement.endDate)}
                  labelAppearance="standard"
                />
              </DetailGrid>
            </DetailSection>
            <DetailSection
              title="Delivery and Receipts"
              icon={GlobalIcons.sendNotification}
              helpText="Total recipients are recorded at publication. In-app counts are unique recipient accounts, and email counts are unique addresses with confirmed sends. Read and acknowledgement receipts come from the in-app inbox."
            >
              {receiptsError || (!receiptsLoading && !receiptSummary) ? (
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Typography variant="body2" color="text.secondary">
                    Receipt counts are unavailable.
                  </Typography>
                  {onRetryReceipts && (
                    <Button size="small" onClick={onRetryReceipts}>
                      Retry
                    </Button>
                  )}
                </Stack>
              ) : (
                <Stack spacing={2}>
                  <DetailField label="Total recipients" value={receiptSummary?.recipientCount} labelAppearance="standard" />
                  {selectedChannels.length ? (
                    <DetailGrid>
                      {selectedChannels.map((channel) => {
                        const counts = channelCount(channel);
                        const sent = counts?.sentCount ?? legacySentCount(channel) ?? 0;
                        return (
                          <Box key={channel} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1.5, minWidth: 0 }}>
                            <Typography variant="subtitle2" sx={{ mb: 1 }}>{channelLabel(channel)}</Typography>
                            <DetailGrid>
                              <DetailField label="Sent" value={receiptsLoading ? <Skeleton width={28} /> : sent} labelAppearance="standard" />
                              <DetailField label="Failed" value={receiptsLoading ? <Skeleton width={28} /> : counts?.failedCount ?? 0} labelAppearance="standard" />
                              {(counts?.queuedCount ?? 0) > 0 && <DetailField label="Queued" value={receiptsLoading ? <Skeleton width={28} /> : counts?.queuedCount} labelAppearance="standard" />}
                              {channel === CommunicationChannelType.InApp && <>
                                <DetailField label="Read" value={receiptsLoading ? <Skeleton width={28} /> : receiptSummary?.readCount ?? 0} labelAppearance="standard" />
                                <DetailField label="Acknowledged" value={receiptsLoading ? <Skeleton width={28} /> : receiptSummary?.acknowledgedCount ?? 0} secondary={announcement.isAllowAcknoledgement ? undefined : 'Not required'} labelAppearance="standard" />
                              </>}
                            </DetailGrid>
                          </Box>
                        );
                      })}
                    </DetailGrid>
                  ) : <Typography variant="body2" color="text.secondary">No delivery channels selected.</Typography>}
                </Stack>
              )}
            </DetailSection>
            <DetailSection
              title="Message"
              icon={GlobalIcons.doc}
              helpText="The saved announcement message."
            >
              {announcement.description ? (
                <Box
                  sx={{
                    typography: 'body2',
                    overflowWrap: 'anywhere',
                    '& p:first-of-type': { mt: 0 },
                    '& p:last-of-type': { mb: 0 },
                    '& img': { maxWidth: '100%' },
                  }}
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(announcement.description) }}
                />
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No message added.
                </Typography>
              )}
            </DetailSection>
            {attachments.length > 0 && (
              <DetailSection
                title="Attachments"
                icon={GlobalIcons.doc}
                helpText="Preview or download files included with the announcement."
              >
                <FileUploader readOnly value={attachments} onChange={() => undefined} />
              </DetailSection>
            )}
            {!!announcement.channelFormats?.length && (
              <DetailSection
                title="Channel Formats"
                icon={GlobalIcons.sendNotification}
                helpText="Custom formats saved for the delivery channels."
              >
                <Stack spacing={1.5}>
                  {announcement.channelFormats.map((format) => (
                    <Box key={format.channel} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1.5, bgcolor: 'background.neutral' }}>
                      <Typography variant="subtitle2" sx={{ mb: 1 }}>{channelLabel(format.channel)}</Typography>
                      <Stack spacing={0.75}>
                        {format.subject && <Box><Typography variant="caption" color="text.secondary">Subject</Typography><Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{format.subject}</Typography></Box>}
                        {format.body && <Box><Typography variant="caption" color="text.secondary">Message</Typography><Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{format.body}</Typography></Box>}
                      </Stack>
                    </Box>
                  ))}
                </Stack>
              </DetailSection>
            )}
          </Stack>
        </Scrollbar>
      </CompactHeaderHelpContext.Provider>
    </Drawer>
  );
}
