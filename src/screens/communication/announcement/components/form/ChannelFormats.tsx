import { useFormikContext } from 'formik';
import { varAlpha } from 'src/theme/styles';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useId, useRef, useMemo, useState } from 'react';
import CustomSelect from 'src/components/custom-select';
import { CustomTabs } from 'src/components/custom-tabs';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import { FormSectionHeader } from 'src/components/form-section-card';
import { toChannelValue } from 'src/redux/communication/communicationMappers';
import { Tab, Box, Card, Chip, Alert, Stack, Button, Divider, Typography } from '@mui/material';

import { ChannelFormatEditor } from './ChannelFormatEditor';
import { announcementInstant } from '../../announcementDateTime';
import {
  fields,
  fieldNames,
  fieldPattern,
  defaultSubject,
  defaultFormatBody,
  previewActionLink,
  previewFormatTime,
  renderSampleFormat,
  defaultPreviewRecipient,
  plainAnnouncementMessage,
} from './announcementFormatTemplate';

import type { FormatField } from './announcementFormatTemplate';
import type { ChannelFormatEditorHandle } from './ChannelFormatEditor';
import type { ISchoolWiseAnnouncement, AnnouncementChannelFormat } from '../../type';

const sampleRecipients = [
  { label: defaultPreviewRecipient, value: defaultPreviewRecipient },
  { label: 'Diya Patel', value: 'Diya Patel' },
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
        sx={(theme) => ({
          color: 'primary.dark',
          textDecoration: 'underline',
          textUnderlineOffset: '0.15em',
          ...theme.applyStyles('dark', { color: 'primary.light' }),
        })}
      >
        {actionLink}
      </Box>
      {body.slice(linkIndex + actionLink.length)}
    </>
  );
}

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
          return { ...previous, status: nextStatus, values: { ...previous.values, channelFormats } };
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
  const [target, setTarget] = useState<{ channel: string; field: 'subject' | 'body' }>();
  const subjectInput = useRef<ChannelFormatEditorHandle>(null);
  const bodyInput = useRef<ChannelFormatEditorHandle>(null);
  const label = channels.includes(tab) ? tab : channels[0];
  const channel = toChannelValue(label);
  const selected = formats.find((format) => format.channel === channel);
  const isInApp = label === 'In-App';
  const canSetSubject = label === 'Email' || isInApp;
  const usesProviderTemplate = label === 'WhatsApp';
  const subject = canSetSubject ? (selected?.subject ?? defaultSubject) : undefined;
  const body = (usesProviderTemplate ? undefined : selected?.body) ?? defaultFormatBody(label);
  const insertTarget = canSetSubject && target?.channel === label ? target.field : 'body';
  const titleLabel = label === 'Email' ? 'Email subject' : 'Notification title';
  const showsDocumentLink =
    isInApp && Array.from(body.matchAll(fieldPattern)).some(([, field]) => field === 'document_link');
  const actionLink = previewActionLink(link);
  const message = useMemo(() => plainAnnouncementMessage(description), [description]);
  const result = renderSampleFormat(subject, body, {
    title: title.trim(),
    message,
    recipient_name: recipient,
    publish_at: schedule && startDate ? startDate : previewFormatTime(startDate),
    due_at: schedule && endDate ? endDate : previewFormatTime(endDate),
    action_link: actionLink,
    document_link: isInApp ? '' : undefined,
  });
  const formatErrors = Array.from(
    new Set<string>([...(status?.[`channelFormats.${channel}`] ?? []), ...result.errors])
  );

  if (channel === undefined) return null;

  const changeFormat = (changes?: Partial<AnnouncementChannelFormat>) => onFormatChange(channel, changes);

  const hasChannelTabs = channels.length > 1;
  const channelIcon = channelIcons[label] ?? GlobalIcons.bell;
  const currentChannelLabel = formatErrors.length ? `${label} (check format)` : label;

  return (
    <Card
      variant="outlined"
      component="section"
      aria-labelledby={`${id}-heading`}
      id={schedule ? "schedule-channel-format" : "announcement-channel-format"}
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
              setTarget(undefined);
            }}
            aria-label="Channel formats"
            guardUnsavedChanges={false}
            density="compact"
            variant="scrollable"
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
                  ref={subjectInput}
                  labels={fieldLabels}
                  label={titleLabel}
                  value={subject}
                  onChange={(value) => changeFormat({ subject: value })}
                  onFocus={() => setTarget({ channel: label, field: 'subject' })}
                  disabled={isSubmitting}
                />
              )}
              <ChannelFormatEditor
                key={`${channel}-body`}
                ref={bodyInput}
                labels={fieldLabels}
                label="Message body"
                value={body}
                onChange={(value) => changeFormat({ body: value })}
                onFocus={() => setTarget({ channel: label, field: 'body' })}
                multiline
                disabled={isSubmitting}
              />
              <Stack spacing={1}>
                <Typography variant="subtitle2" aria-live="polite">
                  Insert into{' '}
                  {insertTarget === 'subject' ? titleLabel.toLowerCase() : 'message body'}
                </Typography>
                <Stack direction="row" useFlexGap flexWrap="wrap" gap={0.75}>
                  {fieldNames
                    .filter((field) => field !== 'action_link' || link.trim())
                    .filter(
                      (field) => field !== 'document_link' || (isInApp && insertTarget === 'body')
                    )
                    .map((field) => (
                      <Button
                        key={field}
                        type="button"
                        size="small"
                        variant="outlined"
                        color="inherit"
                        startIcon={<Iconify icon={GlobalIcons.addIcon} width={18} />}
                        disabled={isSubmitting}
                        onClick={() =>
                          (insertTarget === 'subject'
                            ? subjectInput
                            : bodyInput
                          ).current?.insertField(field)
                        }
                      >
                        {fieldLabels[field]}
                      </Button>
                    ))}
                </Stack>
              </Stack>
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
          sx={(theme) => ({
            minWidth: 0,
            p: 2,
            borderTop: 1,
            borderColor: 'divider',
            bgcolor: varAlpha(theme.vars.palette.primary.mainChannel, 0.06),
            '@container (min-width: 640px)': {
              borderTop: 0,
              borderInlineStart: '1px solid',
              borderColor: 'divider',
            },
          })}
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
          <Card variant="outlined" sx={{ p: 1.5, borderRadius: 1.5, boxShadow: 'none' }}>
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
                  {label === 'In-App' ? (
                    <CampaignOutlinedIcon sx={{ fontSize: 16 }} />
                  ) : (
                    <Iconify icon={channelIcon} width={16} />
                  )}
                </Box>
                <Typography variant="subtitle2">
                  {label === 'In-App' ? (schedule ? 'Meetings and events' : 'School announcements') : label}
                </Typography>
              </Stack>
              <Divider />
              {canSetSubject && (
                <Typography component="h5" variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
                  {result.subject || 'Notification title'}
                </Typography>
              )}
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
              >
                {result.body ? (
                  <PreviewBody body={result.body} actionLink={actionLink} />
                ) : message ? (
                  'This format produces an empty message.'
                ) : schedule ? (
                  'Add a message to preview the notification.'
                ) : (
                  'Add announcement text to preview the message.'
                )}
              </Typography>
              {showsDocumentLink && (
                <Typography
                  variant="body2"
                  sx={(theme) => ({
                    color: 'primary.dark',
                    textDecoration: 'underline',
                    textUnderlineOffset: '0.15em',
                    ...theme.applyStyles('dark', { color: 'primary.light' }),
                  })}
                >
                  View documents
                </Typography>
              )}
            </Stack>
          </Card>
        </Stack>
      </Box>
    </Card>
  );
}
