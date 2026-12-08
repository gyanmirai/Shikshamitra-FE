import type { FormikProps } from 'formik';
import type { AcademicNotificationEvent, AcademicNotificationChannel } from 'src/redux/academic-notifications/types';

import { GlobalIcons } from 'src/utils/icons';
import CustomSelect from 'src/components/custom-select';
import { DetailField } from 'src/components/detail-view';
import { Box, TextField, Typography } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';
import { notificationLabel, notificationChannelLabels } from 'src/redux/academic-notifications/response-adapters';

import { templateRecipientKinds } from '../notification-template-model';

import type { TemplateFormValues } from '../use-notification-template-form';

export function NotificationTemplateDetails({
  event, form, locked, disabled, scopeLabel, onChannelChange,
}: {
  event: AcademicNotificationEvent;
  form: FormikProps<TemplateFormValues>;
  locked: boolean;
  disabled: boolean;
  scopeLabel: string;
  onChannelChange: (channel: AcademicNotificationChannel) => void;
}) {
  const { values, errors, touched } = form;
  const templateNameError = touched.templateName ? errors.templateName : undefined;
  const recipientError = touched.recipientKind ? errors.recipientKind : undefined;
  const channelError = touched.channel ? errors.channel : undefined;
  const languageError = touched.languageCode ? errors.languageCode : undefined;

  return (
    <FormSectionCard
      title="Template Details"
      titleTypographyProps={{ component: 'h3' }}
      icon={GlobalIcons.documentIcon}
      descriptionTooltip="The academic scope, recipient, delivery channel, and language determine when this template can be used."
      sx={{ containerType: 'inline-size' }}
    >
      <DetailField label="Academic scope" labelAppearance="standard" value={scopeLabel} />
      <Box sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: 'minmax(0, 1fr)',
        '@container (min-width: 440px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
      }}>
        {locked ? (
          <>
            <DetailField label="Template name" labelAppearance="standard" value={values.templateName} fullWidth />
            <DetailField label="Recipient" labelAppearance="standard" value={notificationLabel(values.recipientKind)} />
            <DetailField label="Delivery channel" labelAppearance="standard" value={notificationChannelLabels[values.channel]} />
            <DetailField label="Language code" labelAppearance="standard" value={values.languageCode} />
          </>
        ) : (
          <>
            <ShakingTextField error={Boolean(templateNameError)} sx={{ gridColumn: '1 / -1', width: 1 }}>
              <TextField label="Template name" size="small" required fullWidth
                {...form.getFieldProps('templateName')} disabled={disabled}
                error={Boolean(templateNameError)} helperText={templateNameError} />
            </ShakingTextField>
            <ShakingTextField error={Boolean(recipientError)}>
              <CustomSelect label="Recipient" name="recipientKind" size="small" required value={values.recipientKind}
                disabled={disabled}
                options={templateRecipientKinds(event.definition.recipientSelectors).map((kind) => ({
                  label: notificationLabel(kind), value: kind,
                }))}
                onChange={(value) => form.setFieldValue('recipientKind', String(value))}
                onBlur={() => form.setFieldTouched('recipientKind')}
                error={Boolean(recipientError)} helperText={recipientError} />
            </ShakingTextField>
            <ShakingTextField error={Boolean(channelError)}>
              <CustomSelect label="Delivery channel" name="channel" size="small" required value={values.channel}
                disabled={disabled}
                options={event.definition.supportedChannels.map((channel) => ({
                  value: channel, label: notificationChannelLabels[channel],
                }))}
                onChange={(value) => onChannelChange(Number(value) as AcademicNotificationChannel)}
                onBlur={() => form.setFieldTouched('channel')}
                error={Boolean(channelError)} helperText={channelError} />
            </ShakingTextField>
            <ShakingTextField error={Boolean(languageError)}>
              <TextField label="Language code" size="small" required fullWidth
                {...form.getFieldProps('languageCode')} disabled={disabled}
                error={Boolean(languageError)} helperText={languageError || 'For example, en or hi.'} />
            </ShakingTextField>
          </>
        )}
      </Box>
      {values.channel === CommunicationChannelType.WebPush && (
        <Typography variant="body2" color="text.secondary">
          Browser push shows a generic school alert on the device. Use the in-app template for the message recipients read in the website inbox.
        </Typography>
      )}
    </FormSectionCard>
  );
}
