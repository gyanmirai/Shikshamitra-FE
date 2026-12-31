import dayjs from 'dayjs';
import * as Yup from 'yup';

import { ADMISSION_DATE_FORMAT } from './admission-date-formats';
import { getAdmissionPhotoError } from './admission-profile-photo';
import { isOptionalStudentNamePart } from './admission-student-name';
import { isAdmissionRuleVisible } from './admission-visibility-rules';
import { canonicalInquiryBinding } from './admission-inquiry-field-bindings';
import {
  parseAdmissionCalendarDate,
  getCompletedAdmissionAgeMonths,
} from './admission-calendar-age';

type DynamicValues = Record<string, unknown>;
type AdmissionFormValidationField = {
  code: string;
  label: string;
  fieldType: number;
  required: boolean;
  bindingType?: number;
  bindingKey?: string | null;
  readOnly?: boolean;
  validationJson?: string | null;
  visibilityRuleJson?: string | null;
  requiredRuleJson?: string | null;
};
export type AdmissionFormValidationDefinition = {
  sections: {
    fields: AdmissionFormValidationField[];
    visibilityRuleJson?: string | null;
    stepVisibilityRuleJson?: string | null;
    isRepeatable?: boolean;
    minEntries?: number;
    maxEntries?: number;
  }[];
};
type RegistrationAgeContext = {
  academicYearStartDate?: string | null;
  minimumAgeYears?: number | null;
};
type AdmissionValidationMode = 'complete' | 'draft';
type ValidationConfiguration = {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  minDate?: string;
  maxDate?: string;
  disableFuture?: boolean;
  pattern?: string;
  regex?: string;
  format?: string;
  message?: string;
  messages?: Record<string, string>;
};

const asText = (value: unknown) => (Array.isArray(value) ? value.join(', ') : String(value ?? ''));

function parseConfiguration(value?: string | null): ValidationConfiguration {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value) as ValidationConfiguration;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function isEmpty(value: unknown) {
  return (
    value === undefined ||
    value === null ||
    (typeof value === 'string' && !value.trim()) ||
    (Array.isArray(value) && value.length === 0)
  );
}

const ADDRESS_ANSWER_KEYS = ['addressLine1', 'addressLine2', 'city', 'state', 'country', 'postalCode'];

function isEmptyFieldAnswer(field: AdmissionFormValidationField, value: unknown) {
  if (isEmpty(value)) return true;
  if (field.fieldType !== 7 && field.fieldType !== 11) return false;
  try {
    const decoded = typeof value === 'string' ? (JSON.parse(value) as unknown) : value;
    if (field.fieldType === 7 && Array.isArray(decoded))
      return decoded.every((item) => item == null || (typeof item === 'string' && !item.trim()));
    if (field.fieldType === 11 && decoded && typeof decoded === 'object' && !Array.isArray(decoded)) {
      const address = decoded as Record<string, unknown>;
      return !ADDRESS_ANSWER_KEYS.some((key) => typeof address[key] === 'string' && address[key].trim());
    }
  } catch {
    // Malformed non-empty values are not cleared answers.
  }
  return false;
}

function fieldError(
  field: AdmissionFormValidationField,
  config: ValidationConfiguration,
  key: keyof ValidationConfiguration,
  fallback: string
) {
  return config.messages?.[String(key)] ?? config.message ?? `${field.label} ${fallback}`;
}

function createFieldSchema(
  field: AdmissionFormValidationField,
  requireComplete: boolean,
  sectionRule?: string | null,
  stepRule?: string | null,
  registrationAge?: RegistrationAgeContext,
  isRuleVisible = isAdmissionRuleVisible
) {
  return Yup.mixed().test('admission-field-validation', function validate(value) {
    const parent = (this.parent ?? {}) as DynamicValues;
    const values = Object.fromEntries(
      Object.entries(parent).map(([key, current]) => [key, asText(current)])
    );
    if (
      !isRuleVisible(stepRule, values) ||
      !isRuleVisible(sectionRule, values) ||
      !isRuleVisible(field.visibilityRuleJson, values)
    )
      return true;

    const config = parseConfiguration(field.validationJson);
    if (isEmptyFieldAnswer(field, value)) {
      if (
        requireComplete &&
        !isOptionalStudentNamePart(field) &&
        (field.required ||
          (field.requiredRuleJson && isRuleVisible(field.requiredRuleJson, values)))
      ) {
        return this.createError({ message: fieldError(field, config, 'message', 'is required.') });
      }
      return true;
    }

    const text = asText(value);
    if (config.format === 'photo') {
      const photoError = getAdmissionPhotoError(text);
      if (photoError) return this.createError({ message: `${field.label}: ${photoError}` });
    }
    if (config.minLength !== undefined && text.length < config.minLength) {
      return this.createError({
        message: fieldError(
          field,
          config,
          'minLength',
          `must be at least ${config.minLength} characters.`
        ),
      });
    }
    if (config.maxLength !== undefined && text.length > config.maxLength) {
      return this.createError({
        message: fieldError(
          field,
          config,
          'maxLength',
          `must be at most ${config.maxLength} characters.`
        ),
      });
    }

    const number = Number(value);
    if (field.fieldType === 2 && !Number.isFinite(number)) {
      return this.createError({ message: `${field.label} must be a number.` });
    }
    if (config.min !== undefined && Number.isFinite(number) && number < config.min) {
      return this.createError({
        message: fieldError(field, config, 'min', `must be at least ${config.min}.`),
      });
    }
    if (config.max !== undefined && Number.isFinite(number) && number > config.max) {
      return this.createError({
        message: fieldError(field, config, 'max', `must be at most ${config.max}.`),
      });
    }
    if (
      (field.fieldType === 3 || config.format === 'email') &&
      !Yup.string().email().isValidSync(text)
    ) {
      return this.createError({ message: `${field.label} must be a valid email address.` });
    }
    if (
      field.fieldType === 4 &&
      config.format === 'phone' &&
      config.regex === '^[6-9][0-9]{9}$' &&
      !/^[6-9][0-9]{9}$/.test(text)
    ) {
      return this.createError({
        message: `${field.label} must be a valid 10-digit Indian mobile number.`,
      });
    }
    if (field.fieldType === 4 && !/^\+?[0-9 ()-]{7,20}$/.test(text)) {
      return this.createError({ message: `${field.label} must be a valid phone number.` });
    }
    const regex = config.regex ?? config.pattern;
    if (regex) {
      try {
        if (!new RegExp(regex).test(text)) {
          return this.createError({
            message: fieldError(
              field,
              config,
              config.regex ? 'regex' : 'pattern',
              'has an invalid format.'
            ),
          });
        }
      } catch {
        return this.createError({ message: `${field.label} has an invalid validation pattern.` });
      }
    }
    if (['country', 'state', 'city'].includes(config.format ?? '') && !isLocationValue(text))
      return this.createError({ message: `${field.label} must contain a valid location.` });
    if (field.fieldType === 5 || config.minDate || config.maxDate) {
      const date = new Date(text);
      if (Number.isNaN(date.getTime()))
        return this.createError({ message: `${field.label} must be a valid date.` });
      if (
        field.fieldType === 5 &&
        !field.readOnly &&
        (canonicalInquiryBinding(field) === 'Applicant.DateOfBirth' ||
          config.disableFuture === true) &&
        parseAdmissionCalendarDate(text)?.isAfter(dayjs(), 'day')
      ) {
        return this.createError({ message: `${field.label} cannot be in the future.` });
      }
      if (config.minDate && date < new Date(config.minDate))
        return this.createError({
          message: fieldError(field, config, 'minDate', `must be on or after ${config.minDate}.`),
        });
      if (config.maxDate && date > new Date(config.maxDate))
        return this.createError({
          message: fieldError(field, config, 'maxDate', `must be on or before ${config.maxDate}.`),
        });
      const ageError = getRegistrationAgeError(field, text, registrationAge);
      if (ageError) return this.createError({ message: ageError });
    }
    return true;
  });
}

export const isRegistrationBirthDateField = (field: AdmissionFormValidationField) =>
  field.fieldType === 5 &&
  field.bindingType === 0 &&
  field.bindingKey?.toLowerCase() === 'applicant.dateofbirth' &&
  !field.readOnly;

export function getRegistrationAgeError(
  field: AdmissionFormValidationField,
  value: string,
  age?: RegistrationAgeContext
) {
  if (
    !age?.minimumAgeYears ||
    age.minimumAgeYears <= 0 ||
    !value.trim() ||
    !isRegistrationBirthDateField(field)
  )
    return undefined;
  const cutoff = parseAdmissionCalendarDate(age.academicYearStartDate);
  if (!cutoff) return undefined;
  const birth = parseAdmissionCalendarDate(value);
  if (!birth) return `${field.label} must be a valid date.`;
  if (getCompletedAdmissionAgeMonths(birth, cutoff) >= age.minimumAgeYears * 12) return undefined;
  const unit = age.minimumAgeYears === 1 ? 'year' : 'years';
  return `The student must be at least ${age.minimumAgeYears} ${unit} old on ${cutoff.format(ADMISSION_DATE_FORMAT)}.`;
}

function createRepeatableFieldSchema(
  field: AdmissionFormValidationField,
  requireComplete: boolean,
  minimumEntries: number,
  maximumEntries: number,
  sectionRule?: string | null,
  stepRule?: string | null,
  isRuleVisible = isAdmissionRuleVisible
) {
  return Yup.mixed().test('admission-repeatable-field-validation', function validate(value) {
    const values = Object.fromEntries(
      Object.entries((this.parent ?? {}) as DynamicValues).map(([key, current]) => [
        key,
        asText(current),
      ])
    );
    if (!isRuleVisible(stepRule, values) || !isRuleVisible(sectionRule, values))
      return true;
    if (!requireComplete && isEmpty(value)) return true;
    let entries: unknown[] = [];
    try {
      const parsed = typeof value === 'string' ? (JSON.parse(value) as unknown) : value;
      if (Array.isArray(parsed)) entries = parsed;
    } catch {
      return this.createError({ message: `${field.label} has invalid repeated answers.` });
    }
    if (requireComplete && entries.length < minimumEntries)
      return this.createError({ message: `Add at least ${minimumEntries} entries.` });
    if (entries.length > maximumEntries)
      return this.createError({ message: `Add no more than ${maximumEntries} entries.` });
    if (
      requireComplete &&
      !isOptionalStudentNamePart(field) &&
      field.required &&
      entries.some((entry) => isEmptyFieldAnswer(field, entry))
    )
      return this.createError({ message: `${field.label} is required in every entry.` });
    return true;
  });
}

function isLocationValue(value: string) {
  try {
    const parsed = JSON.parse(value) as { name?: unknown };
    return Boolean(
      parsed && typeof parsed === 'object' && typeof parsed.name === 'string' && parsed.name.trim()
    );
  } catch {
    return false;
  }
}

export function buildDynamicAdmissionYupSchema(
  form: AdmissionFormValidationDefinition,
  registrationAge?: RegistrationAgeContext,
  mode: AdmissionValidationMode = 'complete',
  isRuleVisible = isAdmissionRuleVisible
) {
  const requireComplete = mode === 'complete';
  const shape = form.sections
    .flatMap((section) =>
      section.fields
        .filter((field) => requireComplete || !field.readOnly)
        .map((field) => ({ field, section }))
    )
    .reduce<Record<string, Yup.AnySchema>>(
      (result, { field, section }) => ({
        ...result,
        [field.code]: section.isRepeatable
          ? createRepeatableFieldSchema(
              field,
              requireComplete,
              section.minEntries ?? 0,
              section.maxEntries ?? 1,
              section.visibilityRuleJson,
              section.stepVisibilityRuleJson,
              isRuleVisible
            )
          : createFieldSchema(
              field,
              requireComplete,
              section.visibilityRuleJson,
              section.stepVisibilityRuleJson,
              registrationAge,
              isRuleVisible
            ),
      }),
      {}
    );
  return Yup.object(shape);
}

export function getDynamicAdmissionValidationErrors(
  form: AdmissionFormValidationDefinition,
  values: DynamicValues,
  registrationAge?: RegistrationAgeContext,
  mode: AdmissionValidationMode = 'complete',
  isRuleVisible = isAdmissionRuleVisible
) {
  try {
    buildDynamicAdmissionYupSchema(form, registrationAge, mode, isRuleVisible).validateSync(values, {
      abortEarly: false,
    });
    return {};
  } catch (error) {
    if (!(error instanceof Yup.ValidationError)) return {};
    return Object.fromEntries(
      error.inner.map((item) => [item.path ?? '', item.message]).filter(([path]) => path)
    );
  }
}

/** Validate the edited answer with its sibling values, without scanning unrelated steps. */
export function getDynamicAdmissionFieldValidationError(
  schema: ReturnType<typeof buildDynamicAdmissionYupSchema>,
  fieldCode: string,
  values: DynamicValues
) {
  if (!Object.prototype.hasOwnProperty.call(schema.fields, fieldCode)) return undefined;
  try {
    schema.pick([fieldCode]).validateSync(values);
    return undefined;
  } catch (error) {
    return error instanceof Yup.ValidationError ? error.message : undefined;
  }
}

/** Submission requires the editable identity questions; drafts and light Inquiry capture stay partial. */
export function getAdmissionSubmissionValidationErrors(
  form: AdmissionFormValidationDefinition,
  values: DynamicValues,
  registrationAge?: RegistrationAgeContext
) {
  return getDynamicAdmissionValidationErrors(
    {
      ...form,
      sections: form.sections.map((section) => ({
        ...section,
        fields: section.fields.map((field) => ({
          ...field,
          required:
            field.required ||
            (field.bindingType === 0 &&
              !field.readOnly &&
              [
                'Applicant.Name',
                'Applicant.FirstName',
                'Applicant.DateOfBirth',
                'Applicant.Gender',
              ].includes(field.bindingKey ?? '')),
        })),
      })),
    },
    values,
    registrationAge
  );
}
