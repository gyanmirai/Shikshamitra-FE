import type { FormikProps } from 'formik';
import type { Editor as TiptapEditor } from '@tiptap/react';
import type { AcademicNotificationEvent } from 'src/redux/academic-notifications/types';

import { useRef } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { DetailField } from 'src/components/detail-view';
import { FormSectionCard } from 'src/components/form-section-card';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';

import { NotificationMessageBody } from './notification-template-preview';
import { NotificationTemplateDetails } from './notification-template-details';
import { NotificationTemplateTextField } from './notification-template-text-field';
import { NotificationTemplateEmailField } from './notification-template-email-field';

import type { TemplateFormValues } from '../use-notification-template-form';

export function NotificationTemplateFields({ event, form, locked, disabled, readOnly, scopeLabel }: {
  event: AcademicNotificationEvent;
  form: FormikProps<TemplateFormValues>;
  locked: boolean;
  disabled: boolean;
  readOnly: boolean;
  scopeLabel: string;
}) {
  const editorRef = useRef<TiptapEditor | null>(null);
  const { values, errors, touched } = form;
  const { variables } = event.definition;
  const email = values.channel === CommunicationChannelType.Email;
  const subjectError = touched.subject ? errors.subject : undefined;
  const bodyError = touched.body ? errors.body : undefined;

  return (
    <>
      <NotificationTemplateDetails event={event} form={form} locked={locked || readOnly}
        disabled={disabled} scopeLabel={scopeLabel}
        onChannelChange={(channel) => {
          let { body } = values;
          if (email && channel !== CommunicationChannelType.Email) {
            body = editorRef.current?.getText({ blockSeparator: '\n' }) ?? body;
          } else if (channel === CommunicationChannelType.Email && !email && body) {
            const escaped = body.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
            body = `<p>${escaped.replaceAll('\n', '<br>')}</p>`;
          }
          form.setValues({ ...values, channel, body });
        }} />
      <FormSectionCard
        title="Message Content"
        titleTypographyProps={{ component: 'h3' }}
        icon={GlobalIcons.feedback}
        descriptionTooltip="Variables are filled in when the notification is rendered. Use the sample preview to check the resulting wording."
      >
        {readOnly ? (
          <>
            <DetailField label="Subject" labelAppearance="standard" value={values.subject || 'No subject'} />
            <DetailField label="Message" labelAppearance="standard"
              value={<NotificationMessageBody body={values.body} channel={values.channel} />} />
          </>
        ) : (
          <>
            <NotificationTemplateTextField input={form.getFieldProps('subject')} error={subjectError}
              disabled={disabled} variables={variables}
              onValue={(value) => { form.setFieldValue('subject', value); }} />
            {email ? (
              <NotificationTemplateEmailField editorRef={editorRef} value={values.body} error={bodyError}
                disabled={disabled} variables={variables}
                onValue={(value) => { form.setFieldValue('body', value); }}
                onBlur={() => { form.setFieldTouched('body'); }} />
            ) : (
              <NotificationTemplateTextField input={form.getFieldProps('body')} error={bodyError}
                disabled={disabled} variables={variables}
                onValue={(value) => { form.setFieldValue('body', value); }} />
            )}
          </>
        )}
      </FormSectionCard>
    </>
  );
}
