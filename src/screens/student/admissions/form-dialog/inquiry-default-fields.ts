import type {
  AdmissionFormField,
  AdmissionFormSection,
  CreateUpdateAdmissionForm,
} from 'src/redux/student/admissions/admission-forms-api';

import { isEqual } from 'src/utils/helper';

import {
  catalogueTranslation,
  withCatalogueFieldTranslations,
} from './admission-catalogue-translations';

export const ADMISSION_CORE_FIELD_POLICY_VERSION = 1;
const relationshipOptions = JSON.stringify([
  { value: 'father', label: 'Father' },
  { value: 'mother', label: 'Mother' },
  { value: 'guardian', label: 'Guardian' },
]);
type CoreDefinition = Pick<AdmissionFormField, 'bindingKey' | 'label' | 'fieldType' | 'required'> &
  Partial<AdmissionFormField>;
const identityDefaults: CoreDefinition[] = [
  {
    bindingKey: 'Applicant.FirstName',
    label: 'First name',
    fieldType: 0,
    required: true,
    translations: {
      gu: { label: 'પ્રથમ નામ', validationMessage: 'પ્રથમ નામ દાખલ કરો.' },
      hi: { label: 'प्रथम नाम', validationMessage: 'प्रथम नाम दर्ज करें।' },
    },
  },
  {
    bindingKey: 'Applicant.LastName',
    label: 'Last name',
    fieldType: 0,
    required: false,
    translations: { gu: { label: 'અટક' }, hi: { label: 'अंतिम नाम' } },
  },
  {
    bindingKey: 'Guardian.FirstName',
    label: 'Parent name',
    fieldType: 0,
    required: true,
    translations: {
      gu: { label: 'માતા-પિતાનું નામ', validationMessage: 'માતા-પિતાનું નામ દાખલ કરો.' },
      hi: { label: 'माता-पिता का नाम', validationMessage: 'माता-पिता का नाम दर्ज करें।' },
    },
  },
  {
    bindingKey: 'Guardian.Mobile',
    label: 'Parent contact number',
    fieldType: 4,
    required: true,
    validationJson: JSON.stringify({ format: 'phone', phone: true, regex: '^[6-9][0-9]{9}$' }),
    translations: {
      gu: { label: 'માતા-પિતાનો સંપર્ક નંબર', validationMessage: 'માન્ય સંપર્ક નંબર દાખલ કરો.' },
      hi: { label: 'माता-पिता का संपर्क नंबर', validationMessage: 'मान्य संपर्क नंबर दर्ज करें।' },
    },
  },
  {
    bindingKey: 'Guardian.Email',
    label: 'Parent email',
    fieldType: 3,
    required: true,
    translations: {
      gu: { label: 'માતા-પિતાનું ઇમેઇલ', validationMessage: 'માન્ય ઇમેઇલ સરનામું દાખલ કરો.' },
      hi: { label: 'माता-पिता का ईमेल', validationMessage: 'मान्य ईमेल पता दर्ज करें।' },
    },
  },
];
const relationshipDefault: CoreDefinition = {
  bindingKey: 'Inquiry.ParentRelationship',
  label: 'Relationship to student',
  fieldType: 6,
  required: true,
  optionsJson: relationshipOptions,
  translations: {
    gu: {
      label: 'વિદ્યાર્થી સાથેનો સંબંધ',
      validationMessage: 'વિદ્યાર્થી સાથેનો સંબંધ પસંદ કરો.',
      choices: { father: 'પિતા', mother: 'માતા', guardian: 'વાલી' },
    },
    hi: {
      label: 'विद्यार्थी से संबंध',
      validationMessage: 'विद्यार्थी से संबंध चुनें।',
      choices: { father: 'पिता', mother: 'माता', guardian: 'अभिभावक' },
    },
  },
};
const registrationDefaults: CoreDefinition[] = [
  {
    bindingKey: 'Applicant.DateOfBirth',
    label: 'Date of birth',
    fieldType: 5,
    required: true,
    translations: {
      gu: { label: 'જન્મ તારીખ', validationMessage: 'માન્ય જન્મ તારીખ દાખલ કરો.' },
      hi: { label: 'जन्म तिथि', validationMessage: 'मान्य जन्म तिथि दर्ज करें।' },
    },
  },
  {
    bindingKey: 'Applicant.Gender',
    label: 'Gender',
    fieldType: 6,
    required: true,
    optionsJson: JSON.stringify(
      ['Male', 'Female', 'Other'].map((value) => ({ value, label: value }))
    ),
    translations: {
      gu: {
        label: 'લિંગ',
        validationMessage: 'લિંગ પસંદ કરો.',
        choices: { Male: 'પુરુષ', Female: 'સ્ત્રી', Other: 'અન્ય' },
      },
      hi: {
        label: 'लिंग',
        validationMessage: 'लिंग चुनें।',
        choices: { Male: 'पुरुष', Female: 'महिला', Other: 'अन्य' },
      },
    },
  },
];
const familyNameTranslations: Pick<CoreDefinition, 'label' | 'translations'>[] = [
  {
    label: 'Father name',
    translations: {
      gu: { label: 'પિતાનું નામ', validationMessage: 'પિતાનું નામ દાખલ કરો.' },
      hi: { label: 'पिता का नाम', validationMessage: 'पिता का नाम दर्ज करें।' },
    },
  },
  {
    label: 'Mother name',
    translations: {
      gu: { label: 'માતાનું નામ', validationMessage: 'માતાનું નામ દાખલ કરો.' },
      hi: { label: 'माता का नाम', validationMessage: 'माता का नाम दर्ज करें।' },
    },
  },
];

const normalizeLabel = (label: string) =>
  label.trim().toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ');

function translationForLabel(label: string) {
  const normalized = normalizeLabel(label)
    .replace(/^(father|mother|parent)s name$/, '$1 name')
    .replace(/^student (first name|last name|gender|date of birth)$/, '$1');
  return (
    [
      ...identityDefaults,
      relationshipDefault,
      ...registrationDefaults,
      ...familyNameTranslations,
    ].find((definition) => normalizeLabel(definition.label) === normalized)?.translations ??
    catalogueTranslation(label)
  );
}

export function synchronizeAdmissionFieldLabel(
  field: AdmissionFormField,
  label: string,
  languages: readonly string[],
  updateEnglish: boolean
): AdmissionFormField {
  const translations = { ...field.translations };
  const localized = translationForLabel(label);
  const previous = translationForLabel(field.label);
  for (const language of new Set([...languages, ...Object.keys(translations)])) {
    if (language === 'en' && !updateEnglish && !translations.en) continue;
    if (language !== 'en' && language !== 'hi' && language !== 'gu') continue;
    const existing = translations[language];
    const next = localized?.[language];
    const old = previous?.[language];
    translations[language] = {
      ...existing,
      label:
        language === 'en'
          ? label
          : (next?.label ?? (existing?.label === old?.label ? '' : existing?.label)),
      ...((!existing?.validationMessage ||
        existing.validationMessage === old?.validationMessage) && {
        validationMessage: next?.validationMessage ?? '',
      }),
    };
  }
  return { ...field, label, translations };
}

const definitionsFor = (purpose: number | undefined) =>
  purpose === 0
    ? [...identityDefaults, relationshipDefault]
    : [...identityDefaults, ...registrationDefaults];
const definitionFor = (purpose: number | undefined, field: AdmissionFormField) =>
  field.bindingType === 0
    ? definitionsFor(purpose).find(
        (item) => item.bindingKey?.toLowerCase() === field.bindingKey?.toLowerCase()
      )
    : undefined;

export const INQUIRY_FIELD_LOCK_HELP =
  'This system field is locked. Its settings and position are managed by the system.';

/** Versioned form metadata and canonical bindings own locks; labels and codes never do. */
export const isLockedInquiryField = (
  purpose: number | undefined,
  field: AdmissionFormField,
  policyVersion?: number | null
) =>
  policyVersion === ADMISSION_CORE_FIELD_POLICY_VERSION &&
  Boolean(definitionFor(purpose, field)) &&
  !field.inheritedFrom;
export const hasLockedInquiryFields = (
  purpose: number | undefined,
  sections: readonly Pick<AdmissionFormSection, 'fields'>[],
  policyVersion?: number | null
) =>
  sections.some((section) =>
    section.fields.some((field) => isLockedInquiryField(purpose, field, policyVersion))
  );
export const isSectionDeletionLocked = (
  purpose: number | undefined,
  draftSections: readonly AdmissionFormSection[],
  displayedSection: AdmissionFormSection,
  policyVersion?: number | null
) =>
  hasLockedInquiryFields(
    purpose,
    [displayedSection, ...draftSections.filter((section) => section.id === displayedSection.id)],
    policyVersion
  );
export const hasOnlyInquiryDefaults = (form: CreateUpdateAdmissionForm) => {
  const fields = form.sections.flatMap((section) => section.fields);
  return (
    fields.length === definitionsFor(form.purpose).length &&
    fields.every((field) => isUneditedDefault(form, field))
  );
};
export const withoutInquiryDefaults = (form: CreateUpdateAdmissionForm) => ({
  ...form,
  sections: form.sections.map((section) => ({
    ...section,
    fields: section.fields.filter((field) => !isUneditedDefault(form, field)),
  })),
});

/** Dirty-draft comparison is independent of permanent structural ownership. */
function isUneditedDefault(form: CreateUpdateAdmissionForm, field: AdmissionFormField) {
  const definition = definitionFor(form.purpose, field);
  return (
    isLockedInquiryField(form.purpose, field, form.coreFieldPolicyVersion) &&
    field.label === definition?.label &&
    (field.placeholder || undefined) === definition?.placeholder &&
    (field.helpText || undefined) === definition?.helpText &&
    isEqual(field.translations ?? {}, definition?.translations ?? {})
  );
}

function withCoreTranslations(field: AdmissionFormField, definition: CoreDefinition) {
  const translations = { ...field.translations };
  const renamed = normalizeLabel(field.label) !== normalizeLabel(definition.label);
  const replacement = renamed ? translationForLabel(field.label) : undefined;
  Object.entries(definition.translations ?? {}).forEach(([language, defaults]) => {
    const authored = translations[language];
    const current = replacement?.[language];
    translations[language] = {
      ...defaults,
      ...authored,
      label:
        current && (!authored?.label || authored.label === defaults.label)
          ? (current?.label ?? '')
          : (authored?.label ?? defaults.label),
      ...(defaults.validationMessage && {
        validationMessage:
          current &&
          (!authored?.validationMessage ||
            authored.validationMessage === defaults.validationMessage)
            ? (current?.validationMessage ?? '')
            : (authored?.validationMessage ?? defaults.validationMessage),
      }),
      ...(defaults.choices && { choices: { ...defaults.choices, ...authored?.choices } }),
    };
  });
  return { ...field, translations };
}

/** Supply missing linked-field copy for editable drafts without modifying saved definitions. */
export function withInquiryDefaultTranslations(
  form: CreateUpdateAdmissionForm
): CreateUpdateAdmissionForm {
  return {
    ...form,
    sections: form.sections.map((section) => ({
      ...section,
      fields: section.fields.map((field) => {
        const definition =
          form.coreFieldPolicyVersion === ADMISSION_CORE_FIELD_POLICY_VERSION
            ? definitionFor(form.purpose, field)
            : undefined;
        return withCatalogueFieldTranslations(
          definition && !field.inheritedFrom ? withCoreTranslations(field, definition) : field
        );
      }),
    })),
  };
}

const createDefault = (
  definition: CoreDefinition,
  sectionId: string,
  displayOrder: number
): AdmissionFormField => ({
  ...definition,
  id: crypto.randomUUID(),
  sectionId,
  displayOrder,
  code: definition.bindingKey!.replaceAll('.', '_').toUpperCase(),
  bindingType: 0,
  readOnly: false,
});

/** Only fresh materialization calls this. Historical definitions and answers are untouched. */
export function ensureNewInquiryDefaults(
  form: CreateUpdateAdmissionForm,
  preserveExisting = false
): CreateUpdateAdmissionForm {
  const inherited = form.purpose === 1 && form.inheritance?.enabled;
  const definitions = inherited ? registrationDefaults : definitionsFor(form.purpose);
  const hasSplitName = form.sections.some((section) =>
    section.fields.some(
      (field) => field.bindingType === 0 && field.bindingKey === 'Applicant.FirstName'
    )
  );
  const next: CreateUpdateAdmissionForm = {
    ...form,
    coreFieldPolicyVersion: ADMISSION_CORE_FIELD_POLICY_VERSION,
    sections: form.sections.map((section) => ({
      ...section,
      fields: preserveExisting
        ? section.fields
        : section.fields
            .filter(
              (field) =>
                inherited ||
                field.bindingType !== 0 ||
                !(
                  (field.bindingKey === 'Applicant.Name' && hasSplitName) ||
                  (form.purpose === 0 && field.bindingKey === 'Guardian.Relationship')
                )
            )
            .map((original) => {
              const field =
                !inherited && original.bindingType === 0 && original.bindingKey === 'Applicant.Name'
                  ? { ...original, bindingKey: 'Applicant.FirstName', label: 'First name' }
                  : original;
              const definition = definitions.find(
                (item) => field.bindingType === 0 && item.bindingKey === field.bindingKey
              );
              return definition && !field.inheritedFrom
                ? {
                    ...withCoreTranslations(field, definition),
                    fieldType: definition.fieldType,
                    required: definition.required,
                    readOnly: false,
                    visibilityRuleJson: undefined,
                    requiredRuleJson: undefined,
                    defaultValue: undefined,
                    optionsJson: definition.optionsJson,
                    validationJson: definition.validationJson,
                    label: form.coreFieldPolicyVersion === 1 ? field.label : definition.label,
                  }
                : field;
            }),
    })),
  };
  const fields = next.sections.flatMap((section) => section.fields);
  const missing = definitions.filter(
    (definition) =>
      !fields.some((field) => field.bindingType === 0 && field.bindingKey === definition.bindingKey)
  );
  const safeSection = (section: AdmissionFormSection) =>
    !section.isRepeatable &&
    !section.visibilityRuleJson?.trim() &&
    !section.stepVisibilityRuleJson?.trim();
  const displaced = next.sections
    .filter((section) => !preserveExisting && !safeSection(section))
    .flatMap((section) =>
      section.fields.filter(
        (field) =>
          !field.inheritedFrom &&
          field.bindingType === 0 &&
          definitions.some((definition) => definition.bindingKey === field.bindingKey)
      )
    );
  if (!missing.length && !displaced.length) return next;
  const displacedIds = new Set(displaced.map((field) => field.id));
  const target = next.sections.find(safeSection);
  const usedSectionCodes = new Set(next.sections.map((section) => section.code));
  let sectionCode = 'CORE_DETAILS';
  for (let suffix = 2; usedSectionCodes.has(sectionCode); suffix += 1)
    sectionCode = `CORE_DETAILS_${suffix}`;
  const section: AdmissionFormSection = target ?? {
    id: crypto.randomUUID(),
    code: sectionCode,
    name: form.purpose === 0 ? 'Inquiry details' : 'Student details',
    displayOrder: next.sections.length,
    fields: [],
  };
  const usedCodes = new Set(fields.map((field) => field.code.toUpperCase()));
  const additions = missing.map((definition, index) => {
    const field = createDefault(
      definition,
      section.id,
      section.fields.length + displaced.length + index
    );
    const baseCode = field.code;
    for (let suffix = 2; usedCodes.has(field.code); suffix += 1)
      field.code = `${baseCode}_${suffix}`;
    usedCodes.add(field.code);
    return field;
  });
  const updated = {
    ...section,
    fields: [
      ...section.fields,
      ...displaced.map((field, index) => ({
        ...field,
        sectionId: section.id,
        displayOrder: section.fields.length + index,
      })),
      ...additions,
    ],
  };
  return {
    ...next,
    sections: [
      ...next.sections.map((item) =>
        item.id === section.id
          ? updated
          : { ...item, fields: item.fields.filter((field) => !displacedIds.has(field.id)) }
      ),
      ...(target ? [] : [updated]),
    ],
  };
}
export const lockNewInquiryStarter = ensureNewInquiryDefaults;
export function changeNewFormInheritance(
  form: CreateUpdateAdmissionForm,
  enabled: boolean,
  preserveExisting = false
) {
  const next = {
    ...form,
    inheritance: { enabled, useRegistrationSteps: true, sources: form.inheritance?.sources ?? [] },
  };
  if (form.coreFieldPolicyVersion !== ADMISSION_CORE_FIELD_POLICY_VERSION) return next;
  // Saved local identity fields remain available for direct intake and retain their exact settings.
  // The effective form already suppresses equivalent questions inherited from Inquiry.
  if (preserveExisting) return ensureNewInquiryDefaults(next, true);
  return ensureNewInquiryDefaults({
    ...next,
    sections: next.sections.map((section) => ({
      ...section,
      fields: enabled
        ? section.fields.filter(
            (field) =>
              !identityDefaults.some((item) => item.bindingKey === field.bindingKey) ||
              !isUneditedDefault(form, field)
          )
        : section.fields,
    })),
  });
}
export function changeNewFormPurpose(
  form: CreateUpdateAdmissionForm,
  purpose: CreateUpdateAdmissionForm['purpose']
) {
  const base = hasOnlyInquiryDefaults(form) ? withoutInquiryDefaults(form) : form;
  const next = {
    ...base,
    purpose,
    sections: base.sections.map((section) => ({
      ...section,
      fields: section.fields.filter(
        (field) =>
          !(purpose === 1 && field.bindingType === 0 && field.bindingKey?.startsWith('Inquiry.'))
      ),
    })),
  };
  return ensureNewInquiryDefaults(next);
}
export function conflictsWithInquiryDefaultName(form: CreateUpdateAdmissionForm, binding?: string) {
  return Boolean(
    binding === 'Applicant.Name' &&
    form.coreFieldPolicyVersion === 1 &&
    form.sections.some((section) =>
      section.fields.some(
        (field) => field.bindingType === 0 && field.bindingKey === 'Applicant.FirstName'
      )
    )
  );
}
