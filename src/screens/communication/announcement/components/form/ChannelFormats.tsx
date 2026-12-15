import { useRef, useState } from 'react';
import { useFormikContext } from 'formik';
import { CustomTabs } from 'src/components/custom-tabs';
import { channelLabel, toChannelValue } from 'src/redux/communication/communicationMappers';
import { usePreviewAnnouncementFormatsMutation } from 'src/redux/communication/announcement/schoolWiseAnnouncement';
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Grid,
  Stack,
  Tab,
  TextField,
  Typography,
} from '@mui/material';

import { announcementInstant } from '../../announcementDateTime';

import type { AnnouncementChannelFormat, ISchoolWiseAnnouncement } from '../../type';
import type { AnnouncementFormatPreview } from 'src/redux/communication/announcement/schoolWiseAnnouncement';

const fields = [
  ['Title', 'title'],
  ['Message', 'message'],
  ['Recipient name', 'recipient_name'],
  ['Publish time', 'publish_at'],
  ['Due time', 'due_at'],
  ['Action link', 'action_link'],
] as const;

function defaultBody(label: string) {
  if (label === 'Email') return 'Hello {{recipient_name}},\n\n{{message}}\n\n{{action_link}}';
  if (label === 'SMS') return '{{title}}\n{{message}}\n{{action_link}}';
  return '{{message}}\n{{action_link}}';
}

export default function ChannelFormats({ academicYearId }: { academicYearId?: string }) {
  const { values, setFieldValue, status, setStatus } = useFormikContext<ISchoolWiseAnnouncement>();
  const [tab, setTab] = useState('');
  const [editing, setEditing] = useState(false);
  const [preview, setPreview] = useState<{
    key: string;
    results?: AnnouncementFormatPreview[];
    error?: string;
  }>();
  const [loadPreview, { isLoading }] = usePreviewAnnouncementFormatsMutation();
  const subjectInput = useRef<HTMLInputElement>(null);
  const bodyInput = useRef<HTMLTextAreaElement>(null);
  const insertTarget = useRef<'subject' | 'body'>('body');
  const channels = values.notification_preferences;
  const label = channels.includes(tab) ? tab : channels[0];
  const channel = toChannelValue(label);
  const formats = values.channelFormats ?? [];
  const selected = formats.find((format) => format.channel === channel);
  const canSetSubject = label === 'Email' || label === 'In-App';
  const usesProviderTemplate = label === 'WhatsApp';
  const subject = selected?.subject ?? '{{title}}';
  const body = selected?.body ?? defaultBody(label);
  const channelIds = channels.flatMap((item) => {
    const id = toChannelValue(item);
    return id === undefined ? [] : [id];
  });
  const request = {
    academicYearId: academicYearId ?? '',
    channels: channelIds,
    channelFormats: formats.filter((format) => channelIds.includes(format.channel)),
    title: values.title,
    message: values.description,
    linkUrl: values.link || undefined,
    startDate: announcementInstant(values.startDate),
    endDate: announcementInstant(values.endDate),
  };
  const key = JSON.stringify(request);
  const currentPreview = preview?.key === key ? preview : undefined;
  const result = currentPreview?.results?.find((item) => channelLabel(item.channel) === label);

  if (channel === undefined) return null;

  const update = (changes: Partial<AnnouncementChannelFormat>) => {
    setStatus(undefined);
    setFieldValue('channelFormats', [
      ...formats.filter((format) => format.channel !== channel),
      { ...selected, ...changes, channel },
    ]);
  };

  const insert = (token: string) => {
    const target = canSetSubject ? insertTarget.current : 'body';
    const input = target === 'subject' ? subjectInput.current : bodyInput.current;
    const text = target === 'subject' ? subject : body;
    const start = input?.selectionStart ?? text.length;
    const end = input?.selectionEnd ?? start;
    const field = `{{${token}}}`;
    update({ [target]: text.slice(0, start) + field + text.slice(end) });
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + field.length, start + field.length);
    });
  };

  const showPreview = async () => {
    if (!academicYearId) return;
    try {
      setPreview({ key, results: await loadPreview(request).unwrap() });
    } catch {
      setPreview({ key, error: 'Could not preview these formats. Try again.' });
    }
  };

  return (
    <Stack id="announcement-channel-format" tabIndex={-1} spacing={2}>
      <Divider />
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ sm: 'center' }}
        justifyContent="space-between"
        gap={1}
      >
        <Typography component="h3" variant="subtitle2">
          Channel format
        </Typography>
        <Button
          type="button"
          size="small"
          variant="outlined"
          loading={isLoading}
          disabled={!academicYearId}
          onClick={showPreview}
        >
          Preview formats
        </Button>
      </Stack>
      <CustomTabs
        value={label}
        onChange={(_, next) => {
          setTab(next);
          insertTarget.current = 'body';
        }}
        aria-label="Channel formats"
        guardUnsavedChanges={false}
        density="compact"
        variant="scrollable"
      >
        {channels.map((item) => (
          <Tab
            key={item}
            id={`announcement-format-tab-${toChannelValue(item)}`}
            aria-controls="announcement-format-panel"
            value={item}
            label={
              status?.[`channelFormats.${toChannelValue(item)}`]?.length ||
              currentPreview?.results?.some(
                (entry) => channelLabel(entry.channel) === item && entry.errors.length
              )
                ? `${item} (check format)`
                : item
            }
          />
        ))}
      </CustomTabs>
      {currentPreview?.error && <Alert severity="error">{currentPreview.error}</Alert>}
      <Grid
        container
        spacing={2}
        role="tabpanel"
        id="announcement-format-panel"
        aria-labelledby={`announcement-format-tab-${channel}`}
      >
        <Grid size={{ xs: 12, md: 6 }}>
          <Stack spacing={1.5}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
              <Typography variant="body2">
                {selected ? 'Custom format' : 'Default format'}
              </Typography>
              {!usesProviderTemplate && (
                <Button size="small" onClick={() => setEditing(!editing)}>
                  {editing ? 'Close editor' : 'Edit format'}
                </Button>
              )}
            </Stack>
            {usesProviderTemplate && (
              <Alert severity="info">
                WhatsApp delivery requires an approved provider layout. The preview shows sample
                announcement content.
              </Alert>
            )}
            {((status?.[`channelFormats.${channel}`] ?? []) as string[]).map((error) => (
              <Alert key={error} severity="error">
                {error}
              </Alert>
            ))}
            {editing && !usesProviderTemplate && (
              <>
                {canSetSubject && (
                  <TextField
                    size="small"
                    fullWidth
                    label={label === 'Email' ? 'Subject format' : 'Title format'}
                    value={subject}
                    inputRef={subjectInput}
                    onFocus={() => {
                      insertTarget.current = 'subject';
                    }}
                    onChange={(event) => update({ subject: event.target.value })}
                    slotProps={{ htmlInput: { maxLength: 256 } }}
                  />
                )}
                <TextField
                  size="small"
                  fullWidth
                  multiline
                  minRows={4}
                  label="Body format"
                  value={body}
                  inputRef={bodyInput}
                  onFocus={() => {
                    insertTarget.current = 'body';
                  }}
                  onChange={(event) => update({ body: event.target.value })}
                  slotProps={{ htmlInput: { maxLength: 12000 } }}
                />
                <Typography variant="caption" color="text.secondary">
                  Insert field
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={0.75}>
                  {fields.map(([name, token]) => (
                    <Chip
                      key={token}
                      size="small"
                      variant="outlined"
                      label={name}
                      onClick={() => insert(token)}
                    />
                  ))}
                </Stack>
                {selected && (
                  <Box>
                    <Button
                      size="small"
                      onClick={() => {
                        setStatus(undefined);
                        setFieldValue(
                          'channelFormats',
                          formats.filter((item) => item.channel !== channel)
                        );
                      }}
                    >
                      Reset to default
                    </Button>
                  </Box>
                )}
              </>
            )}
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Stack
            role="region"
            aria-label="Sample channel preview"
            aria-live="polite"
            spacing={1}
            sx={{ p: 2, borderRadius: 1, bgcolor: 'background.neutral', minWidth: 0 }}
          >
            <Typography variant="subtitle2">Sample preview</Typography>
            {result ? (
              <>
                {result.subject && (
                  <Typography variant="body2" fontWeight={600}>
                    {result.subject}
                  </Typography>
                )}
                <Typography
                  variant="body2"
                  sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
                >
                  {result.body || 'The rendered body is empty.'}
                </Typography>
                {result.smsSegments != null && (
                  <Typography variant="caption" color="text.secondary">
                    {result.smsUnits} units · {result.smsSegments} SMS{' '}
                    {result.smsSegments === 1 ? 'segment' : 'segments'}
                  </Typography>
                )}
                {result.errors.map((error) => (
                  <Alert key={error} severity="error">
                    {error}
                  </Alert>
                ))}
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Preview the current format with a sample recipient.
              </Typography>
            )}
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
}
