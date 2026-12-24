import type {
  AdmissionFormField,
  CreateUpdateAdmissionForm,
  AdmissionFormSystemFieldMetadata,
} from 'src/redux/student/admissions/admission-forms-api';

import { getAddressGroupChoice } from './address-field-group';
import { isLockedInquiryField } from './inquiry-default-fields';
import { parseFieldConfiguration } from './form-field-presets';
import { findAcademicFieldGroups } from './academic-class-selector';
import { getAddressLocationField } from './form-address-dependencies';

export const addressFieldLockReason =
  'Country, State and City must stay together so the address choices work.';

function findAddressFieldGroups(fields: AdmissionFormField[]) {
  const byCode = new Map(fields.map((field) => [field.code, field]));
  return fields.flatMap((city) => {
    const location = getAddressLocationField(city);
    if (location?.kind !== 'city') return [];
    const configuration = parseFieldConfiguration(city.validationJson);
    const country = byCode.get(configuration.countryField ?? '');
    const state = byCode.get(configuration.stateField ?? '');
    if (!country || !state) return [];
    const countryLocation = getAddressLocationField(country);
    const stateLocation = getAddressLocationField(state);
    if (
      countryLocation?.kind !== 'country' ||
      stateLocation?.kind !== 'state' ||
      countryLocation.group !== location.group ||
      stateLocation.group !== location.group ||
      parseFieldConfiguration(state.validationJson).countryField !== country.code
    )
      return [];
    return [[country, state, city]];
  });
}

export function getBuilderAddressFieldGroup(
  fields: AdmissionFormField[],
  field: AdmissionFormField
) {
  const choice =
    field.bindingType === 0 &&
    field.fieldType !== 12 &&
    getAddressGroupChoice(field.bindingKey ?? undefined);
  if (choice && choice.group) {
    return {
      fields: ['country', 'state', 'city'].flatMap((kind) => {
        const member = fields.find(
          (item) =>
            item.bindingType === 0 &&
            item.fieldType !== 12 &&
            item.bindingKey?.toLowerCase() === `${choice.group}.${kind}`.toLowerCase()
        );
        return member ? [member] : [];
      }),
    };
  }
  const groups = findAddressFieldGroups(fields);
  const group = groups.find((items) => items.some((member) => member.id === field.id));
  if (!group) return undefined;
  const sharesFields = groups.some(
    (other) => other !== group && other.some((member) => group.includes(member))
  );
  return {
    fields: group,
    blockedReason: sharesFields
      ? 'These fields are shared by more than one address group. Review the location connections first.'
      : undefined,
  };
}

export function getLinkedFieldDeletionReasons(fields: AdmissionFormField[]) {
  const reasons = new Map<string, string>();
  findAddressFieldGroups(fields).forEach((group) => {
    group.forEach((field) => reasons.set(field.id, addressFieldLockReason));
  });
  findAcademicFieldGroups(fields).forEach((group) => {
    group.forEach((field) => {
      reasons.set(
        field.id,
        'Board, Medium and Class must stay together so the class choices work.'
      );
    });
  });
  return reasons;
}

export function getRemovableStudentGroupFields(
  form: CreateUpdateAdmissionForm,
  effectiveForm: CreateUpdateAdmissionForm,
  groupFields: AdmissionFormSystemFieldMetadata[]
) {
  const bindings = new Set(groupFields.map((field) => field.key.toLowerCase()));
  const baseFields = form.sections.flatMap((section) => section.fields);
  const effectiveFields = effectiveForm.sections.flatMap((section) => section.fields);
  const inheritedIds = new Set(
    effectiveFields.filter((field) => field.inheritedFrom).map((field) => field.id)
  );
  const candidates = baseFields.filter(
    (field) =>
      field.bindingType === 0 &&
      bindings.has(field.bindingKey?.toLowerCase() ?? '') &&
      !field.inheritedFrom &&
      !inheritedIds.has(field.id) &&
      !isLockedInquiryField(form.purpose, field, form.coreFieldPolicyVersion)
  );
  const candidateIds = new Set(candidates.map((field) => field.id));
  const blockedIds = new Set<string>();
  for (const fields of [baseFields, effectiveFields]) {
    const locks = getLinkedFieldDeletionReasons(fields);
    for (const field of fields) {
      if (!candidateIds.has(field.id)) continue;
      const address = getBuilderAddressFieldGroup(fields, field);
      if (address) {
        if (
          address.blockedReason ||
          address.fields.some((member) => !candidateIds.has(member.id) || member.inheritedFrom)
        ) {
          address.fields.forEach((member) => blockedIds.add(member.id));
        }
      } else if (locks.has(field.id)) blockedIds.add(field.id);
    }
  }
  return candidates.filter((field) => !blockedIds.has(field.id));
}
