import type {
  AdmissionForm,
  AdmissionFormField,
  AdmissionFormSection,
  CreateUpdateAdmissionForm,
  AdmissionFormPrintSettings,
} from 'src/redux/student/admissions/admission-forms-api';

import * as Yup from 'yup';
import {
  ADMISSION_PRINT_PAPER_SIZES,
  MAX_ADMISSION_PRINT_INSTRUCTIONS_HTML_LENGTH,
} from 'src/redux/student/admissions/admission-form-print-settings';

import {
  createAdmissionCustomFieldIdentity,
  ensureAdmissionCustomFieldIdentities,
} from './form-field-identity';
import {
  hasLockedInquiryFields,
  ensureNewInquiryDefaults,
  withInquiryDefaultTranslations,
  ADMISSION_CORE_FIELD_POLICY_VERSION,
} from './inquiry-default-fields';
import {
  isClassInterestQuestion,
  duplicateClassInterestMessage,
  classInterestConfigurationValid,
  classInterestConfigurationMessage,
} from '../admission-class-question';

import type { AdmissionFieldPreset } from './form-field-presets';

const admissionFormFieldSchema = Yup.object({
  id: Yup.string().required(),
  sectionId: Yup.string().nullable().optional(),
  code: Yup.string()
    .trim()
    .matches(/^[A-Z][A-Z0-9_-]*$/, 'Use uppercase letters, numbers, hyphens, or underscores')
    .required('Field code is required'),
  label: Yup.string().trim().required('Field label is required'),
  fieldType: Yup.number().integer().min(0).max(12).required(),
  bindingType: Yup.number().oneOf([0, 1]).required(),
  bindingKey: Yup.string().nullable().optional(),
  placeholder: Yup.string().nullable().optional(),
  helpText: Yup.string().nullable().optional(),
  defaultValue: Yup.string().nullable().optional(),
  optionsJson: Yup.string().nullable().optional(),
  required: Yup.boolean().required(),
  readOnly: Yup.boolean().required(),
  displayOrder: Yup.number().integer().min(0).required(),
  validationJson: Yup.string().nullable().optional(),
  visibilityRuleJson: Yup.string().nullable().optional(),
  requiredRuleJson: Yup.string().nullable().optional(),
  translations: Yup.object().optional(),
});

const admissionFormSectionSchema = Yup.object({
  id: Yup.string().required(),
  code: Yup.string()
    .trim()
    .matches(/^[A-Z][A-Z0-9_-]*$/, 'Use uppercase letters, numbers, hyphens, or underscores')
    .required('Section code is required'),
  name: Yup.string().trim().required('Section name is required'),
  displayOrder: Yup.number()
    .integer()
    .required()
    .test('section-order', 'Section order must be nonnegative', function (value) {
      if (value >= 0) return true;
      // Older upgrades inserted a system-owned section before the first school-authored section.
      const section = this.parent as AdmissionFormSection;
      return (
        /^CORE_DETAILS(?:_\d+)?$/.test(section.code) &&
        Array.isArray(section.fields) &&
        [0, 1].some((purpose) =>
          hasLockedInquiryFields(purpose, [section], ADMISSION_CORE_FIELD_POLICY_VERSION)
        )
      );
    }),
  stepId: Yup.string().nullable().optional(),
  stepCode: Yup.string().nullable().optional(),
  stepName: Yup.string().nullable().optional(),
  stepDisplayOrder: Yup.number().nullable().optional(),
  stepVisibilityRuleJson: Yup.string().nullable().optional(),
  visibilityRuleJson: Yup.string().nullable().optional(),
  requiredRuleJson: Yup.string().nullable().optional(),
  isRepeatable: Yup.boolean().optional(),
  minEntries: Yup.number().integer().min(0).max(25).optional(),
  maxEntries: Yup.number()
    .integer()
    .min(1)
    .max(25)
    .test('repeat-range', 'Maximum entries must be at least the minimum', function (value) {
      return !this.parent.isRepeatable || Number(value ?? 1) >= Number(this.parent.minEntries ?? 0);
    })
    .optional(),
  entryLabel: Yup.string().nullable().optional(),
  translations: Yup.object().optional(),
  fields: Yup.array()
    .of(admissionFormFieldSchema)
    .test('fields-or-inheritance', 'Add at least one field', function (fields) {
      const root = this.from?.at(-1)?.value as CreateUpdateAdmissionForm | undefined;
      return Boolean(
        fields?.length ||
        (root?.purpose === 1 && root.inheritance?.enabled && root.inheritance.sources.length)
      );
    }),
});

const sectionsSchema = Yup.array()
  .of(admissionFormSectionSchema)
  .test('one-class-interest', duplicateClassInterestMessage, function (sections) {
    const fields = (sections ?? [])
      .flatMap((section) => section.fields ?? [])
      .filter(isClassInterestQuestion);
    if (fields.length > 1) return this.createError({ message: duplicateClassInterestMessage });
    return (
      fields.every(classInterestConfigurationValid) ||
      this.createError({ message: classInterestConfigurationMessage })
    );
  })
  .test('sections-or-inheritance', 'Add at least one section', function (sections) {
    const root = this.parent as CreateUpdateAdmissionForm;
    return Boolean(
      sections?.length ||
      (root.purpose === 1 && root.inheritance?.enabled && root.inheritance.sources.length)
    );
  });

export const admissionFormSchema = Yup.object({
  printSettings: Yup.object({
    template: Yup.string().oneOf(['simple', 'boxed-grid', 'structured-classic']).optional(),
    layout: Yup.string().oneOf(['compact', 'spacious']).required(),
    paperSize: Yup.string().oneOf(ADMISSION_PRINT_PAPER_SIZES).required(),
    showSchoolHeader: Yup.boolean().required(),
    showPhoto: Yup.boolean().required(),
    showSignature: Yup.boolean().required(),
    advanced: Yup.mixed<NonNullable<AdmissionFormPrintSettings['advanced']>>()
      .nullable()
      .optional()
      .test(
        'instructions-length',
        'Shorten the print instructions or remove formatting.',
        (advanced) =>
          Object.values(advanced?.content?.translations ?? {}).every(
            ({ instructionsHtml }) =>
              (instructionsHtml?.length ?? 0) <= MAX_ADMISSION_PRINT_INSTRUCTIONS_HTML_LENGTH
          )
      ),
  })
    .nullable()
    .default(undefined)
    .optional(),
  name: Yup.string().trim().max(128).required('Form name is required'),
  layoutType: Yup.number().oneOf([0, 1]).required('Choose a form layout'),
  purpose: Yup.number().oneOf([0, 1]).required('Choose a form type'),
  fieldsPerRow: Yup.number().oneOf([1, 2, 3, 4]).required('Choose fields per row'),
  defaultLanguage: Yup.string().trim().required('Choose the default language'),
  supportedLanguages: Yup.array()
    .of(Yup.string().trim().required())
    .min(1, 'Choose at least one language')
    .test(
      'includes-default',
      'Supported languages must include the default language',
      function (value) {
        return (
          !value?.length ||
          !this.parent.defaultLanguage ||
          value.includes(this.parent.defaultLanguage)
        );
      }
    ),
  inheritance: Yup.mixed<NonNullable<CreateUpdateAdmissionForm['inheritance']>>()
    .nullable()
    .test('step-names', 'Step heading is required', function (value) {
      const invalid = (value?.sources ?? [])
        .flatMap((source, index) =>
          Object.entries(source.stepNames ?? {}).map(([code, name]) => ({ index, code, name }))
        )
        .find(({ name }) => !name.trim() || name.length > 128);
      return (
        !invalid ||
        this.createError({
          path: `inheritance.sources[${invalid.index}].stepNames.${invalid.code}`,
          message: !invalid.name.trim()
            ? 'Step heading is required'
            : 'Use 128 characters or fewer',
        })
      );
    })
    .optional(),
  sections: sectionsSchema,
});

export const FIELD_TYPES: [string, AdmissionFormField['fieldType']][] = [
  ['Text', 0],
  ['Textarea', 1],
  ['Number', 2],
  ['Email', 3],
  ['Phone', 4],
  ['Date', 5],
  ['Select', 6],
  ['Multi-select', 7],
  ['Radio', 8],
  ['Checkbox', 9],
  ['File placeholder', 10],
  ['Address group', 11],
  ['Static text', 12],
];

/**
 * File fields are part of the persisted contract for existing forms, but the
 * backend marks them as unavailable at runtime. Keep the type readable while
 * preventing it from being selected for new fields.
 */
export const CREATABLE_FIELD_TYPES = FIELD_TYPES.filter(([, value]) => value !== 10);

export function getFieldTypeLabel(field: AdmissionFormField) {
  if (
    field.fieldType === 0 &&
    field.bindingType === 0 &&
    field.bindingKey?.toLowerCase() === 'applicant.profilephoto'
  ) {
    return 'Photo Upload';
  }

  return FIELD_TYPES.find(([, value]) => value === field.fieldType)?.[0] ?? 'Field';
}

export function getConfigurableFieldTypes(fieldType: AdmissionFormField['fieldType']) {
  if (fieldType !== 10) return CREATABLE_FIELD_TYPES;

  return FIELD_TYPES.map(([label, value]) =>
    value === 10
      ? ([`${label} (unavailable)`, value] as (typeof FIELD_TYPES)[number])
      : [label, value]
  );
}

const FIELD_TYPE_ICONS: Record<AdmissionFormField['fieldType'], string> = {
  0: 'mdi:form-textbox',
  1: 'mdi:text-long',
  2: 'mdi:numeric',
  3: 'mdi:email-outline',
  4: 'mdi:phone-outline',
  5: 'mdi:calendar-outline',
  6: 'mdi:form-dropdown',
  7: 'mdi:format-list-checks',
  8: 'mdi:radiobox-marked',
  9: 'mdi:checkbox-marked-outline',
  10: 'mdi:paperclip',
  11: 'mdi:map-marker-outline',
  12: 'mdi:text-box-outline',
};

export const fieldTypeIcon = (fieldType: AdmissionFormField['fieldType']) =>
  FIELD_TYPE_ICONS[fieldType];

export function nextFieldOrder(
  sections: CreateUpdateAdmissionForm['sections'],
  reservedCodes: Iterable<string> = []
) {
  const fieldCodes = new Set(
    [
      ...sections.flatMap((section) => section.fields.map((field) => field.code)),
      ...reservedCodes,
    ].map((code) => code.toUpperCase())
  );
  let order = 0;
  while (fieldCodes.has(`FIELD_${order + 1}`)) order += 1;
  return order;
}

export const admissionDraftSchema = admissionFormSchema.shape({
  sections: sectionsSchema.of(
    admissionFormSectionSchema.shape({ fields: Yup.array().of(admissionFormFieldSchema) })
  ),
});

export function nextFieldDisplayOrder(sections: CreateUpdateAdmissionForm['sections']) {
  return (
    Math.max(
      -1,
      ...sections.flatMap((section) => section.fields.map((field) => field.displayOrder))
    ) + 1
  );
}

export function hasSystemBinding(
  sections: CreateUpdateAdmissionForm['sections'],
  bindingKey?: string
) {
  if (!bindingKey) return false;
  return sections.some((section) =>
    section.fields.some((field) => field.bindingType === 0 && field.bindingKey === bindingKey)
  );
}

export const newField = (
  sectionId: string,
  order: number,
  fieldType: AdmissionFormField['fieldType'] = 0,
  preset?: AdmissionFieldPreset
): AdmissionFormField => ({
  id: crypto.randomUUID(),
  sectionId,
  code: `FIELD_${order + 1}`,
  label:
    preset?.label ??
    FIELD_TYPES.find(([, value]) => value === fieldType)?.[0] ??
    `Field ${order + 1}`,
  fieldType: preset?.fieldType ?? fieldType,
  bindingType: 1,
  bindingKey: `FIELD_${order + 1}`,
  templateParentAttestation: false,
  fieldIdentity:
    (preset?.fieldType ?? fieldType) === 12 ? undefined : createAdmissionCustomFieldIdentity(),
  required: preset?.required ?? false,
  readOnly: false,
  displayOrder: order,
  placeholder: preset?.placeholder,
  helpText: preset?.description,
  optionsJson: preset?.optionsJson,
  validationJson: preset ? JSON.stringify(preset.validation) : undefined,
});

export function getAdmissionFormInitialValues(
  editing?: AdmissionForm | null,
  purpose: CreateUpdateAdmissionForm['purpose'] = 1
): CreateUpdateAdmissionForm {
  const sectionId = editing?.sections[0]?.id ?? crypto.randomUUID();
  const stepId = editing?.sections[0]?.stepId ?? crypto.randomUUID();
  const formPurpose = editing?.purpose ?? purpose;
  const initialValues = ensureAdmissionCustomFieldIdentities({
    printSettings: editing
      ? getAdmissionFormPrintSettings(editing.printSettings)
      : getNewAdmissionFormPrintSettings(formPurpose),
    coreFieldPolicyVersion: editing?.coreFieldPolicyVersion,
    name: editing?.name ?? '',
    code: editing?.code ?? '',
    description: editing?.description ?? '',
    concurrencyStamp: editing?.concurrencyStamp,
    inheritance:
      formPurpose === 1 && editing?.status === 0 && editing.inheritance
        ? { ...editing.inheritance, useRegistrationSteps: true }
        : editing?.inheritance,
    layoutType: editing?.layoutType ?? 0,
    purpose: formPurpose,
    fieldsPerRow: editing?.fieldsPerRow ?? 1,
    defaultLanguage: editing?.defaultLanguage ?? 'en',
    supportedLanguages: editing?.supportedLanguages?.length ? editing.supportedLanguages : ['en'],
    sections: editing?.sections ?? [
      {
        id: sectionId,
        code: 'SECTION_1',
        name: 'Student Details',
        displayOrder: 0,
        stepId,
        stepCode: 'STEP_1',
        stepName: 'Student details',
        stepDisplayOrder: 0,
        isRepeatable: false,
        minEntries: 1,
        maxEntries: 1,
        fields: [newField(sectionId, 0)],
      },
    ],
  });
  return editing?.status === 0 ? withInquiryDefaultTranslations(initialValues) : initialValues;
}

export function getAdmissionFormPrintSettings(
  settings?: AdmissionFormPrintSettings | null
): AdmissionFormPrintSettings {
  return {
    template: settings?.template ?? 'simple',
    layout: settings?.layout ?? 'compact',
    paperSize: settings?.paperSize ?? 'A4',
    showSchoolHeader: settings?.showSchoolHeader ?? true,
    showPhoto: settings?.showPhoto ?? true,
    showSignature: settings?.showSignature ?? true,
    ...(settings?.advanced ? { advanced: settings.advanced } : {}),
  };
}

export function getNewAdmissionFormPrintSettings(
  purpose: CreateUpdateAdmissionForm['purpose']
): AdmissionFormPrintSettings {
  const defaults = { ...getAdmissionFormPrintSettings(), template: 'boxed-grid' as const };
  if (purpose !== 1) return defaults;

  return {
    ...defaults,
    advanced: {
      style: { palette: 'school-blue' },
      branding: { showBanner: false },
      header: {
        addressLayout: 'horizontal',
        phone: true,
        email: true,
        board: true,
        class: true,
        academicYear: true,
      },
      photo: { placement: 'header-top-right' },
      flow: { stepTitles: false, sectionNumbers: true },
      content: { officeSignature: false, signatureDate: true },
    },
  };
}

export function getBlankAdmissionFormInitialValues(
  purpose: CreateUpdateAdmissionForm['purpose'] = 1
): CreateUpdateAdmissionForm {
  const form = getAdmissionFormInitialValues(undefined, purpose);
  return ensureNewInquiryDefaults({
    ...form,
    sections: form.sections.map((section) => ({ ...section, fields: [] })),
  });
}
