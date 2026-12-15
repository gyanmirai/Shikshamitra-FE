import type { FormikErrors } from 'formik';
import type { AcademicNotificationEvent } from 'src/redux/academic-notifications/types';
import type { StudentNotificationOwner } from 'src/redux/student/notifications/request-context';
import type { AcademicNotificationTemplate } from 'src/redux/academic-notifications/template-types';

import * as Yup from 'yup';
import { useState } from 'react';
import { useFormik } from 'formik';
import { shikshaMitraToast } from 'src/components/toast';
import { templateMessageError } from 'src/screens/academic/AcademicNotification/notification-template-model';
import {
  useCreateStudentNotificationTemplateMutation,
  useUpdateStudentNotificationTemplateDraftMutation,
} from 'src/redux/student/notifications/template-api';

import { studentNotificationEvent } from './notification-events';
import { templateChannel, templateFailure } from './notification-template-model';

const schema = Yup.object({
  templateName: Yup.string().trim().max(160, 'Use 160 characters or fewer.').required('Enter a template name.'),
  languageCode: Yup.string().trim().max(16, 'Use 16 characters or fewer.')
    .matches(/^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i, 'Enter a language code such as en or hi.')
    .required('Enter a language code.'),
});

function templateValues(template?: AcademicNotificationTemplate) {
  return {
    templateName: template?.templateName ?? '',
    languageCode: template?.languageCode ?? 'en',
    subject: template?.subject ?? '',
    body: template?.body ?? '',
  };
}

export function useNotificationTemplateForm({ identity, event, academicMediumId, initialTemplate }: {
  identity: StudentNotificationOwner;
  event: AcademicNotificationEvent;
  academicMediumId: string | null;
  initialTemplate?: AcademicNotificationTemplate;
}) {
  const [template, setTemplate] = useState(initialTemplate);
  const [create] = useCreateStudentNotificationTemplateMutation();
  const [update] = useUpdateStudentNotificationTemplateDraftMutation();
  const recipientKind = studentNotificationEvent(event.definition.eventKey)?.templateRecipientKind ?? 'Guardian';

  const form = useFormik({
    initialValues: templateValues(initialTemplate),
    validationSchema: schema,
    validate: (values) => {
      const errors: FormikErrors<typeof values> = {};
      const { variables } = event.definition;
      const subject = templateMessageError(values.subject, 'subject', templateChannel, variables);
      const body = templateMessageError(values.body, 'body', templateChannel, variables);
      if (subject) errors.subject = subject;
      if (body) errors.body = body;
      return errors;
    },
    onSubmit: async (values, { setStatus, resetForm }) => {
      setStatus(undefined);
      const { subject, body } = values;
      try {
        const saved = template && !template.isPublished
          ? await update({
            ...identity, templateId: template.templateId,
            command: { body, subject, revisionId: template.revisionId, concurrencyStamp: template.concurrencyStamp },
          }).unwrap()
          : await create({
            ...identity,
            command: {
              ...values, templateName: values.templateName.trim(), languageCode: values.languageCode.trim().toLowerCase(),
              eventKey: event.definition.eventKey, academicMediumId, channel: templateChannel,
              recipientKind, existingTemplateId: template?.templateId,
              headerConcurrencyStamp: template?.headerConcurrencyStamp,
            },
          }).unwrap();
        setTemplate(saved);
        resetForm({ values: templateValues(saved) });
        shikshaMitraToast.success({ message: 'Template draft saved.' });
      } catch (error) {
        setStatus(templateFailure(error));
      }
    },
  });

  function applySavedTemplate(saved: AcademicNotificationTemplate) {
    setTemplate(saved);
    form.resetForm({ values: templateValues(saved) });
  }

  function resetForNewContext() {
    setTemplate(undefined);
    form.resetForm({ values: templateValues() });
  }

  return { form, template, recipientKind, applySavedTemplate, resetForNewContext };
}
