import type { FormikErrors } from 'formik';

import * as Yup from 'yup';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';

import type { VehicleDocumentDraft } from './VehicleDocumentInitialValues';

export const vehicleDocumentValidationSchema = Yup.object({
  documentName: Yup.string()
    .trim()
    .required('Enter a document name.')
    .test('length', 'Use 2 to 50 characters, excluding spaces.', (value) => {
      const length = value?.replace(/\s/g, '').length ?? 0;
      return !value || (length >= 2 && length <= 50);
    }),
  documentSize: Yup.string()
    .required('Enter a maximum file size.')
    .test(
      'valid-number',
      'Enter a whole number from 1 to 10 MB.',
      (value) => !value || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 10)
    ),
  acceptedFormat: Yup.array().min(1, 'Choose at least one accepted file format.').required(),
  isRequired: Yup.boolean().required(),
});

const apiFields: Record<string, keyof VehicleDocumentDraft> = {
  name: 'documentName',
  maxsizemb: 'documentSize',
  acceptedformats: 'acceptedFormat',
};

export function getDocumentSettingsFieldErrors(error: unknown) {
  const fields: FormikErrors<VehicleDocumentDraft> = {};
  if (parseApiProblemDetail(error).errorCode === 'TR:Setting:030002') {
    fields.documentName = 'A document with this name already exists.';
    return fields;
  }

  const response = error as {
    data?: {
      errors?: Record<string, unknown>;
      error?: { validationErrors?: { message?: string; members?: string[] }[] };
    };
  };
  const addFieldError = (member: string, message: unknown) => {
    const field = apiFields[member.split('.').at(-1)?.toLowerCase() ?? ''];
    if (field && !fields[field] && typeof message === 'string' && message.trim()) {
      Object.assign(fields, { [field]: message });
    }
  };
  Object.entries(response?.data?.errors ?? {}).forEach(([member, messages]) =>
    (Array.isArray(messages) ? messages : [messages]).forEach((message) =>
      addFieldError(member, message)
    )
  );
  response?.data?.error?.validationErrors?.forEach(({ members, message }) =>
    members?.forEach((member) => addFieldError(member, message))
  );
  return fields;
}
