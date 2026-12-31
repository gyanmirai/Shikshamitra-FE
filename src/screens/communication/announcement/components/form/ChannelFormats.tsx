import dayjs from 'dayjs';
import { useFormikContext } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useId, useMemo, useState } from 'react';
import CustomSelect from 'src/components/custom-select';
import { CustomTabs } from 'src/components/custom-tabs';
import { FormSectionHeader } from 'src/components/form-section-card';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import { toChannelValue } from 'src/redux/communication/communicationMappers';
import {
  Tab,
  Box,
  Card,
  Chip,
  Alert,
  Stack,
  Button,
  Divider,
  Checkbox,
  FormGroup,
  Typography,
  FormControl,
  FormControlLabel,
} from '@mui/material';

import { ChannelFormatEditor } from './ChannelFormatEditor';
import { announcementInstant } from '../../announcementDateTime';
import { selectedAnnouncementAttachments } from '../../announcementAttachments';
import {
  fields,
  fieldNames,
  fieldPattern,
  defaultSubject,
  defaultFormatBody,
  previewActionLink,
  previewFormatTime,
  renderSampleFormat,
  samplePersonalization,
  defaultPreviewRecipient,
  plainAnnouncementMessage,
} from './announcementFormatTemplate';

import type { FormatField } from './announcementFormatTemplate';
import type { ISchoolWiseAnnouncement, AnnouncementChannelFormat } from '../../type';

const sampleRecipients = [
  { label: `${defaultPreviewRecipient} · Student`, value: defaultPreviewRecipient },
  { label: 'Diya Patel · Student', value: 'Diya Patel' },
  { label: 'Raj Shah · Parent/guardian', value: 'Raj Shah' },
  { label: 'Riya Mehta · Employee', value: 'Riya Mehta' },
  { label: 'Recipient without a name', value: 'there' },
];

const channelIcons: Record<string, string> = {
  'In-App': GlobalIcons.bell,
  Email: GlobalIcons.email,
  SMS: 'mdi:message-text-outline',
  WhatsApp: 'mdi:whatsapp',
};

function PreviewBody({ body, actionLink }: { body: string; actionLink: string }) {
  const linkIndex = actionLink ? body.indexOf(actionLink) : -1;
  if (linkIndex === -1) return <>{body}</>;

  return (
    <>
      {body.slice(0, linkIndex)}
      <Box
        component="span"
        sx={{
          color: 'text.primary',
          textDecoration: 'underline',
          textUnderlineOffset: '0.15em',
        }}
      >
        {actionLink}
      </Box>
      {body.slice(linkIndex + actionLink.length)}
    </>
  );
}

type PreviewSurface = 'push' | 'inbox' | 'opened';
type PreviewPart = 'school' | 'title' | 'message' | 'time' | 'action';
const previewSurfaceTabs: { value: PreviewSurface; label: string; icon: string }[] = [
  { value: 'push', label: 'Push notification', icon: GlobalIcons.bell },
  { value: 'inbox', label: 'In-app inbox', icon: 'mdi:inbox-outline' },
  { value: 'opened', label: 'Opened view', icon: GlobalIcons.eye },
];
const previewPartLabels: Record<PreviewPart, string> = {
  school: 'School identity',
  title: 'Notification title',
  message: 'Message',
  time: 'Sent time',
  action: 'Document',
};
const defaultPreviewParts: Record<PreviewSurface, Record<PreviewPart, boolean>> = {
  push: { school: true, title: true, message: true, time: true, action: false },
  inbox: { school: true, title: true, message: true, time: true, action: false },
  opened: { school: true, title: true, message: true, time: true, action: false },
};

export default function ChannelFormats() {
  const { values, setFormikState, status, isSubmitting } =
    useFormikContext<ISchoolWiseAnnouncement>();
  return (
    <ChannelFormatPanel
      channels={values.notification_preferences}
      formats={values.channelFormats ?? []}
      title={values.title}
      description={values.description}
      link={values.link}
      documentNames={selectedAnnouncementAttachments(values.attachment).map((file) =>
        typeof file === 'string'
          ? (values.attachments?.find(({ url }) => url === file)?.name ??
            (file.split('/').pop() || 'Attachment'))
          : file.name
      )}
      startDate={announcementInstant(values.startDate)}
      endDate={announcementInstant(values.endDate)}
      disabled={isSubmitting}
      status={status}
      onFormatChange={(channel, changes) => {
        setFormikState((previous) => {
          const currentFormats = previous.values.channelFormats ?? [];
          const current = currentFormats.find((format) => format.channel === channel);
          const channelFormats = currentFormats.filter((format) => format.channel !== channel);
          if (changes) channelFormats.push({ ...current, ...changes, channel });

          const errorKey = `channelFormats.${channel}`;
          const nextStatus = previous.status?.[errorKey] ? { ...previous.status } : previous.status;
          if (nextStatus?.[errorKey]) delete nextStatus[errorKey];
          return {
            ...previous,
            status: nextStatus,
            values: { ...previous.values, channelFormats },
          };
        });
      }}
    />
  );
}

type ChannelFormatPanelProps = {
  channels: string[];
  formats: AnnouncementChannelFormat[];
  title: string;
  description: string;
  link: string;
  documentNames?: string[];
  startDate: string | null;
  endDate: string | null;
  disabled?: boolean;
  status?: Record<string, string[]>;
  schedule?: boolean;
  onFormatChange: (channel: number, changes?: Partial<AnnouncementChannelFormat>) => void;
};

const scheduleFields: Record<FormatField, string> = {
  ...fields,
  title: 'Schedule title',
  message: 'Schedule message',
  publish_at: 'Start time',
  due_at: 'End time',
};

export function ChannelFormatPanel({
  channels,
  formats,
  title,
  description,
  link,
  documentNames = [],
  startDate,
  endDate,
  disabled: isSubmitting,
  status,
  schedule,
  onFormatChange,
}: ChannelFormatPanelProps) {
  const id = useId();
  const fieldLabels = schedule ? scheduleFields : fields;
  const [tab, setTab] = useState('');
  const [recipient, setRecipient] = useState(defaultPreviewRecipient);
  const [previewSurface, setPreviewSurface] = useState<PreviewSurface>('push');
  const [previewParts, setPreviewParts] = useState(defaultPreviewParts);
  const label = channels.includes(tab) ? tab : channels[0];
  const channel = toChannelValue(label);
  const selected = formats.find((format) => format.channel === channel);
  const isInApp = label === 'In-App';
  const isEmail = label === 'Email';
  const canSetSubject = isEmail || isInApp;
  const supportsDocuments = isInApp || isEmail;
  const usesProviderTemplate = label === 'WhatsApp';
  const subject = canSetSubject ? (selected?.subject ?? defaultSubject) : undefined;
  const body = (usesProviderTemplate ? undefined : selected?.body) ?? defaultFormatBody(label);
  const titleLabel = label === 'Email' ? 'Email subject' : 'Notification title';
  const showsDocumentLink =
    supportsDocuments &&
    Array.from(body.matchAll(fieldPattern)).some(([, field]) => field === 'document_link');
  const actionLink = previewActionLink(link) || (schedule && isInApp ? '/school-schedule' : '');
  const documentText = isEmail && documentNames.length > 0 ? 'Open attachment links:' : '';
  const message = useMemo(() => plainAnnouncementMessage(description), [description]);
  const displayTime = (instant: string | null) =>
    schedule && instant ? dayjs(instant).format('DD/MM/YYYY HH:mm') : previewFormatTime(instant);
  const result = renderSampleFormat(subject, body, {
    title: title.trim(),
    message,
    recipient_name: recipient,
    ...samplePersonalization(recipient),
    publish_at: displayTime(startDate),
    due_at: displayTime(endDate),
    action_link: actionLink,
    document_link: isInApp || supportsDocuments ? documentText : undefined,
  });
  const formatErrors = Array.from(
    new Set<string>([...(status?.[`channelFormats.${channel}`] ?? []), ...result.errors])
  );

  if (channel === undefined) return null;

  const changeFormat = (changes?: Partial<AnnouncementChannelFormat>) =>
    onFormatChange(channel, changes);

  const hasChannelTabs = channels.length > 1;
  const channelIcon = channelIcons[label] ?? GlobalIcons.bell;
  const currentChannelLabel = formatErrors.length ? `${label} (check format)` : label;
  const availableFields = fieldNames.filter(
    (field) =>
      (field !== 'action_link' || Boolean(actionLink)) &&
      (field !== 'document_link' || supportsDocuments)
  );
  const subjectFields = availableFields.filter((field) => field !== 'document_link');
  const visibleParts = isInApp ? previewParts[previewSurface] : defaultPreviewParts.opened;
  const previewBody = isEmail && documentText && !showsDocumentLink
    ? `${result.body}\n\n${documentText}`
    : result.body;
  const previewMessage = result.body ? (
    <PreviewBody body={previewBody} actionLink={actionLink} />
  ) : message ? (
    'This format produces an empty message.'
  ) : schedule ? (
    'Add a message to preview the notification.'
  ) : (
    'Add announcement text to preview the message.'
  );
  const updatePreviewPart = (part: PreviewPart, checked: boolean) =>
    setPreviewParts((current) => ({
      ...current,
      [previewSurface]: { ...current[previewSurface], [part]: checked },
    }));

  return (
    <Card
      variant="outlined"
      component="section"
      aria-labelledby={`${id}-heading`}
      id={schedule ? 'schedule-channel-format' : 'announcement-channel-format'}
      tabIndex={-1}
      sx={{ borderRadius: 2, boxShadow: 'none', containerType: 'inline-size' }}
    >
      <Stack spacing={1} sx={{ p: 2 }}>
        <FormSectionHeader
          icon={GlobalIcons.edit}
          title="Channel Format"
          titleTypographyProps={{ id: `${id}-heading`, component: 'h3' }}
          descriptionTooltip="Use placeholders to customize the notification title and message. The recipient preview shows how the message will look."
          action={
            !hasChannelTabs && (
              <Chip
                size="small"
                variant="outlined"
                icon={<Iconify icon={channelIcon} width={14} />}
                label={currentChannelLabel}
              />
            )
          }
        />
        {hasChannelTabs && (
          <CustomTabs
            value={label}
            onChange={(_, next) => {
              setTab(next);
              setPreviewSurface('push');
            }}
            aria-label="Channel formats"
            guardUnsavedChanges={false}
            density="compact"
            variant="scrollable"
            sx={{ borderRadius: 1 }}
            slotProps={{ tab: { borderRadius: 1, minWidth: 0 }, flexContainer: { gap: 0.5 } }}
          >
            {channels.map((item) => {
              const itemChannel = toChannelValue(item);
              const hasError =
                status?.[`channelFormats.${itemChannel}`]?.length ||
                (item === label && result.errors.length);
              return (
                <Tab
                  key={item}
                  id={`${id}-channel-${itemChannel}`}
                  aria-controls={`${id}-panel`}
                  value={item}
                  icon={
                    <Iconify icon={channelIcons[item] ?? GlobalIcons.bell} width={18} aria-hidden />
                  }
                  iconPosition="start"
                  label={hasError ? `${item} (check format)` : item}
                />
              );
            })}
          </CustomTabs>
        )}
      </Stack>
      <Divider />
      <Box
        id={`${id}-panel`}
        role={hasChannelTabs ? 'tabpanel' : undefined}
        aria-labelledby={hasChannelTabs ? `${id}-channel-${channel}` : undefined}
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr)',
          '@container (min-width: 640px)': {
            gridTemplateColumns: 'minmax(0, 1.12fr) minmax(0, 1fr)',
          },
        }}
      >
        <Stack spacing={2} sx={{ p: 2, minWidth: 0 }}>
          {usesProviderTemplate ? (
            <Alert severity="info">
              WhatsApp delivery requires an approved provider layout. The preview shows sample
              announcement content.
            </Alert>
          ) : (
            <>
              {subject !== undefined && (
                <ChannelFormatEditor
                  key={`${channel}-subject`}
                  labels={fieldLabels}
                  availableFields={subjectFields}
                  label={titleLabel}
                  value={subject}
                  onChange={(value) => changeFormat({ subject: value })}
                  disabled={isSubmitting}
                />
              )}
              <ChannelFormatEditor
                key={`${channel}-body`}
                labels={fieldLabels}
                availableFields={availableFields}
                label="Message body"
                value={body}
                onChange={(value) => changeFormat({ body: value })}
                multiline
                disabled={isSubmitting}
              />
              {selected && (
                <Box>
                  <Button
                    type="button"
                    size="small"
                    color="inherit"
                    disabled={isSubmitting}
                    onClick={() => changeFormat()}
                  >
                    Reset to default
                  </Button>
                </Box>
              )}
            </>
          )}
          {formatErrors.map((error) => (
            <Alert key={error} severity="error">
              {error}
            </Alert>
          ))}
        </Stack>
        <Stack
          role="region"
          aria-label="Recipient preview"
          spacing={2}
          sx={{
            minWidth: 0,
            p: 2,
            borderTop: 1,
            borderColor: 'divider',
            bgcolor: 'background.neutral',
            '@container (min-width: 640px)': {
              borderTop: 0,
              borderInlineStart: '1px solid',
              borderColor: 'divider',
            },
          }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <Typography component="h4" variant="subtitle2">
              Recipient Preview
            </Typography>
            {!usesProviderTemplate && <Chip size="small" variant="outlined" label="Live" />}
          </Stack>
          {!usesProviderTemplate && (
            <CustomSelect
              label="Sample recipient"
              size="small"
              fullWidth
              value={recipient}
              options={sampleRecipients}
              disabled={isSubmitting}
              onChange={(next) => setRecipient(String(next))}
            />
          )}
          {isInApp && (
            <CustomTabs
              value={previewSurface}
              onChange={(_, next) => setPreviewSurface(next as PreviewSurface)}
              aria-label="In-app notification preview"
              guardUnsavedChanges={false}
              density="compact"
              variant="scrollable"
              sx={{ borderRadius: 1 }}
              slotProps={{
                scroller: { px: 0.5 },
                tab: { px: 1, minWidth: 0, fontSize: '0.75rem', borderRadius: 1 },
                selected: { color: 'text.primary' },
                flexContainer: { gap: 0.25 },
              }}
            >
              {previewSurfaceTabs.map(({ value, label: tabLabel, icon }) => (
                <Tab
                  key={value}
                  value={value}
                  label={tabLabel}
                  icon={<Iconify icon={icon} width={15} aria-hidden />}
                  iconPosition="start"
                />
              ))}
            </CustomTabs>
          )}
          {isInApp && (
            <FormControl component="fieldset" size="small">
              <Typography
                component="legend"
                variant="caption"
                color="text.secondary"
                sx={{ mb: 0.5 }}
              >
                Preview details
              </Typography>
              <FormGroup row sx={{ columnGap: 1.5, rowGap: 0.25 }}>
                {(Object.keys(previewPartLabels) as PreviewPart[]).map((part) => (
                  <FormControlLabel
                    key={part}
                    control={
                      <Checkbox
                        size="small"
                        color="default"
                        checked={visibleParts[part]}
                        disabled={
                          isSubmitting || (part === 'action' && (!showsDocumentLink || documentNames.length === 0))
                        }
                        onChange={(_, checked) => updatePreviewPart(part, checked)}
                      />
                    }
                    label={<Typography variant="caption">{previewPartLabels[part]}</Typography>}
                  />
                ))}
              </FormGroup>
            </FormControl>
          )}
          {isInApp && previewSurface === 'push' && (
            <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'background.neutral' }}>
              <Card variant="outlined" sx={{ p: 1.5, borderRadius: 1.5, boxShadow: 'none' }}>
                <Stack spacing={1}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    {visibleParts.school && (
                      <Box
                        sx={{
                          p: 0.75,
                          display: 'grid',
                          placeItems: 'center',
                          borderRadius: 0.75,
                          bgcolor: 'background.neutral',
                          color: 'text.secondary',
                        }}
                      >
                        <CampaignOutlinedIcon sx={{ fontSize: 16 }} />
                      </Box>
                    )}
                    {visibleParts.school && (
                      <Typography variant="caption" fontWeight={600}>
                        {schedule ? 'School schedule' : 'School announcements'}
                      </Typography>
                    )}
                    {visibleParts.time && (
                      <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
                        {displayTime(startDate)}
                      </Typography>
                    )}
                  </Stack>
                  {visibleParts.title && (
                    <Typography
                      component="h5"
                      variant="subtitle2"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      {result.subject || 'Notification title'}
                    </Typography>
                  )}
                  {visibleParts.message && (
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      {previewMessage}
                    </Typography>
                  )}
                  {visibleParts.action && showsDocumentLink && documentNames.length > 0 && (
                    <Typography variant="caption" color="text.secondary">
                      View documents
                    </Typography>
                  )}
                </Stack>
              </Card>
            </Box>
          )}
          {isInApp && previewSurface === 'inbox' && (
            <Box
              sx={{
                display: 'flex',
                gap: 1.25,
                p: 1.5,
                bgcolor: 'background.paper',
                border: 1,
                borderColor: 'divider',
                borderRadius: 1.5,
              }}
            >
              {visibleParts.school && (
                <Box
                  sx={{
                    width: 34,
                    height: 34,
                    flex: '0 0 auto',
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: 1,
                    bgcolor: 'background.neutral',
                    color: 'text.secondary',
                  }}
                >
                  <CampaignOutlinedIcon sx={{ fontSize: 17 }} />
                </Box>
              )}
              <Stack spacing={0.5} sx={{ minWidth: 0, flex: 1 }}>
                <Stack direction="row" justifyContent="space-between" gap={1}>
                  {visibleParts.school && (
                    <Typography variant="caption" fontWeight={600}>
                      {schedule ? 'School schedule' : 'School announcements'}
                    </Typography>
                  )}
                  {visibleParts.time && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ whiteSpace: 'nowrap' }}
                    >
                      {displayTime(startDate)}
                    </Typography>
                  )}
                </Stack>
                {visibleParts.title && (
                  <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                    {result.subject || 'Notification title'}
                  </Typography>
                )}
                {visibleParts.message && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ overflowWrap: 'anywhere' }}
                  >
                    {previewMessage}
                  </Typography>
                )}
                {visibleParts.action && showsDocumentLink && documentNames.length > 0 && (
                  <Typography variant="caption" color="text.secondary">
                    View documents
                  </Typography>
                )}
              </Stack>
            </Box>
          )}
          {isInApp && previewSurface === 'opened' && (
            <Card variant="outlined" sx={{ p: 2, borderRadius: 1.5, boxShadow: 'none' }}>
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1} alignItems="center">
                  {visibleParts.school && (
                    <Box
                      sx={{
                        p: 0.75,
                        display: 'grid',
                        placeItems: 'center',
                        borderRadius: 0.75,
                        bgcolor: 'background.neutral',
                        color: 'text.secondary',
                      }}
                    >
                      <CampaignOutlinedIcon sx={{ fontSize: 16 }} />
                    </Box>
                  )}
                  {visibleParts.school && (
                    <Typography variant="subtitle2">
                      {schedule ? 'School schedule' : 'School announcements'}
                    </Typography>
                  )}
                  {visibleParts.time && (
                    <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
                      {displayTime(startDate)}
                    </Typography>
                  )}
                </Stack>
                <Divider />
                {visibleParts.title && (
                  <Typography component="h5" variant="h6" sx={{ overflowWrap: 'anywhere' }}>
                    {result.subject || 'Notification title'}
                  </Typography>
                )}
                {visibleParts.message && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                  >
                    {previewMessage}
                  </Typography>
                )}
                {visibleParts.action && showsDocumentLink && documentNames.length > 0 && (
                  <Typography variant="body2" color="text.secondary">
                    View documents
                  </Typography>
                )}
              </Stack>
            </Card>
          )}
          {!isInApp && (
            <Card
              variant="outlined"
              sx={{ p: 1.5, borderRadius: 1.5, boxShadow: 'none', bgcolor: 'background.paper' }}
            >
              <Stack spacing={1.25}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Box
                    sx={{
                      p: 0.75,
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: 0.75,
                      bgcolor: 'background.neutral',
                      color: 'text.secondary',
                    }}
                  >
                    <Iconify icon={channelIcon} width={16} />
                  </Box>
                  <Typography variant="subtitle2">{label}</Typography>
                  {visibleParts.time && (
                    <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
                      {displayTime(startDate)}
                    </Typography>
                  )}
                </Stack>
                <Divider />
                {visibleParts.title && canSetSubject && (
                  <Typography component="h5" variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
                    {result.subject || 'Notification title'}
                  </Typography>
                )}
                {visibleParts.message && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                  >
                    {previewMessage}
                  </Typography>
                )}
                {isEmail && (showsDocumentLink || documentNames.length > 0) && (
                  <Stack spacing={0.75}>
                    <Divider />
                    <Typography variant="caption" color="text.secondary">
                      Attachments
                    </Typography>
                    {documentNames.length > 0 ? (
                      <Stack direction="row" flexWrap="wrap" gap={0.75}>
                        {documentNames.map((name, index) => (
                          <Chip
                            key={`${name}-${index}`}
                            size="small"
                            variant="outlined"
                            icon={<Iconify icon="mdi:link-variant" width={14} />}
                            label={name}
                            sx={{ maxWidth: '100%' }}
                          />
                        ))}
                      </Stack>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        Add attachments to include their links in the email.
                      </Typography>
                    )}
                  </Stack>
                )}
              </Stack>
            </Card>
          )}
        </Stack>
      </Box>
    </Card>
  );
}
