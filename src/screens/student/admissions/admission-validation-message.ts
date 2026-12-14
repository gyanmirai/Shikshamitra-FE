import type { AdmissionFormField } from 'src/redux/student/admissions/admission-forms-api';
import type { AdmissionFieldConfiguration } from './form-dialog/form-field-presets';

import { parseFieldConfiguration } from './form-dialog/form-field-presets';

type FieldMessage = Pick<AdmissionFormField, 'translations' | 'validationJson'>;

function translatedValidationMessage(
  field: FieldMessage,
  language: string,
  defaultLanguage: string
) {
  return (
    field.translations?.[language]?.validationMessage?.trim() ||
    field.translations?.[defaultLanguage]?.validationMessage?.trim() ||
    field.translations?.en?.validationMessage?.trim()
  );
}

export function getAdmissionValidationMessage(
  field: FieldMessage,
  language = 'en',
  defaultLanguage = 'en'
) {
  const translated = translatedValidationMessage(field, language, defaultLanguage);
  if (translated) return translated;
  const message = parseFieldConfiguration(field.validationJson).validationMessage;
  return typeof message === 'string' ? message.trim() || undefined : undefined;
}

/** Carry the form's default message through the public Inquiry field projection. */
export function publicInquiryValidationJson(field: FieldMessage, defaultLanguage = 'en') {
  try {
    const config: unknown = field.validationJson ? JSON.parse(field.validationJson) : {};
    if (!config || typeof config !== 'object' || Array.isArray(config)) return field.validationJson;
    const { validationMessage: savedMessage, ...rules } = config as AdmissionFieldConfiguration;
    const message = translatedValidationMessage(field, defaultLanguage, 'en') || undefined;
    if (message === savedMessage) return field.validationJson;
    if (message) return JSON.stringify({ ...rules, validationMessage: message });
    return Object.keys(rules).length ? JSON.stringify(rules) : null;
  } catch {
    return field.validationJson;
  }
}
