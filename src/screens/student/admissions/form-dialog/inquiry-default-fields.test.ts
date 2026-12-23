import { it, expect, describe } from 'vitest';

import { localizeAdmissionField } from './form-languages';
import {
  newField,
  getAdmissionFormInitialValues,
  getBlankAdmissionFormInitialValues,
} from './form-dialog-model';
import {
  changeNewFormPurpose,
  synchronizeAdmissionFieldLabel,
  isLockedInquiryField,
  hasOnlyInquiryDefaults,
  withoutInquiryDefaults,
  changeNewFormInheritance,
  ensureNewInquiryDefaults,
  conflictsWithInquiryDefaultName,
} from './inquiry-default-fields';

describe('admission core field lifecycle', () => {
  it('updates parent name translations as the English field label is edited', () => {
    const form = getBlankAdmissionFormInitialValues(0);
    const parent = form.sections[0].fields.find(
      (field) => field.bindingKey === 'Guardian.FirstName'
    )!;
    const languages = ['en', 'gu', 'hi'];
    const partial = synchronizeAdmissionFieldLabel(parent, 'Fath', languages, true);
    const renamed = synchronizeAdmissionFieldLabel(partial, 'Father Name', languages, true);

    expect(localizeAdmissionField(renamed, 'hi').label).toBe('पिता का नाम');
    expect(localizeAdmissionField(renamed, 'gu').label).toBe('પિતાનું નામ');
    expect(renamed.translations?.hi?.validationMessage).toBe('पिता का नाम दर्ज करें।');
    expect(renamed.bindingKey).toBe(parent.bindingKey);
    expect(renamed.required).toBe(parent.required);
  });

  it('translates entry instructions when a linked email label is renamed', () => {
    const field = {
      ...newField('section', 0, 3),
      label: "Mother's email",
      bindingType: 0 as const,
      bindingKey: 'Mother.Email',
      translations: {
        hi: { label: 'माता का ईमेल' },
        gu: { label: 'માતાનું ઇમેઇલ' },
      },
    };
    const renamed = synchronizeAdmissionFieldLabel(
      field,
      "Enter mother's email",
      ['en', 'hi', 'gu'],
      false
    );

    expect(localizeAdmissionField(renamed, 'hi').label).toBe('माता का ईमेल दर्ज करें');
    expect(localizeAdmissionField(renamed, 'gu').label).toBe('માતાનું ઇમેઇલ દાખલ કરો');
    expect(renamed.bindingKey).toBe(field.bindingKey);
  });

  it('repairs the stale default translation of a renamed saved draft', () => {
    const form = getBlankAdmissionFormInitialValues(0);
    const parent = form.sections[0].fields.find(
      (field) => field.bindingKey === 'Guardian.FirstName'
    )!;
    parent.label = 'Father Name';
    const saved = {
      ...form,
      id: 'saved',
      version: 1,
      status: 0 as const,
      sectionCount: 1,
      concurrencyStamp: undefined,
    };
    const draft = getAdmissionFormInitialValues(saved);
    const renamed = draft.sections[0].fields.find((field) => field.id === parent.id)!;
    expect(localizeAdmissionField(renamed, 'hi').label).toBe('पिता का नाम');
    expect(localizeAdmissionField(renamed, 'gu').label).toBe('પિતાનું નામ');
    expect(localizeAdmissionField(parent, 'hi').label).toBe('माता-पिता का नाम');
  });

  it('fills missing linked Mother email translations in legacy drafts and preserves authored text', () => {
    const form = getBlankAdmissionFormInitialValues(0);
    const section = form.sections[0];
    const mother = {
      ...newField(section.id, section.fields.length, 3),
      label: "Mother's email",
      bindingType: 0 as const,
      bindingKey: 'Mother.Email',
      translations: { hi: { helpText: 'अपना ईमेल लिखें' } },
    };
    section.fields.push(mother);
    const saved = {
      ...form,
      coreFieldPolicyVersion: undefined,
      supportedLanguages: ['en', 'gu', 'hi'],
      id: 'saved',
      version: 1,
      status: 0 as const,
      sectionCount: 1,
      concurrencyStamp: undefined,
    };
    const result = getAdmissionFormInitialValues(saved);
    const translated = result.sections[0].fields.find((field) => field.id === mother.id)!;
    expect(translated.translations?.hi).toMatchObject({
      label: 'माता का ईमेल',
      helpText: 'अपना ईमेल लिखें',
    });
    expect(translated.translations?.gu?.label).toBe('માતાનું ઇમેઇલ');
    expect(getAdmissionFormInitialValues({ ...saved, status: 1 }).sections).toEqual(saved.sections);
  });

  it('provides editable defaults for versioned Registration drafts without changing saved copy', () => {
    const template = getBlankAdmissionFormInitialValues(1);
    const form = { ...template, supportedLanguages: ['en', 'gu', 'hi'] };
    const dob = form.sections
      .flatMap((section) => section.fields)
      .find((field) => field.bindingKey === 'Applicant.DateOfBirth')!;
    dob.translations = { hi: { label: 'स्कूल की जन्म तिथि', helpText: 'Saved guidance' } };
    const saved = {
      ...form,
      id: 'saved',
      version: 1,
      status: 0 as const,
      sectionCount: 1,
      concurrencyStamp: undefined,
    };
    const draft = getAdmissionFormInitialValues(saved);
    const translatedDob = draft.sections
      .flatMap((section) => section.fields)
      .find((field) => field.id === dob.id)!;
    expect(localizeAdmissionField(translatedDob, 'gu').label).toBe('જન્મ તારીખ');
    expect(localizeAdmissionField(translatedDob, 'hi')).toMatchObject({
      label: 'स्कूल की जन्म तिथि',
      helpText: 'Saved guidance',
    });
    expect(dob.translations.gu).toBeUndefined();
    expect(getAdmissionFormInitialValues({ ...saved, status: 1 }).sections).toEqual(saved.sections);
  });
  it('keeps optional last name on the canvas and locks renamed controls after save', () => {
    const form = JSON.parse(JSON.stringify(getBlankAdmissionFormInitialValues(0)));
    expect(form.sections[0].fields).toHaveLength(6);
    expect(
      form.sections[0].fields.find(
        (field: { bindingKey: string }) => field.bindingKey === 'Applicant.LastName'
      ).required
    ).toBe(false);
    form.sections[0].fields.forEach((field: { label: string }) => {
      field.label = 'School label';
    });
    form.sections[0].fields.forEach((field: Parameters<typeof isLockedInquiryField>[1]) =>
      expect(isLockedInquiryField(0, field, form.coreFieldPolicyVersion)).toBe(true)
    );
    expect(ensureNewInquiryDefaults(form)).toEqual(form);
  });
  it('does not upgrade saved historical fields or add translations on read', () => {
    const form = getBlankAdmissionFormInitialValues(0);
    const field = {
      ...newField(form.sections[0].id, 0),
      code: 'INQUIRY_PARENT_NAME',
      label: 'My family contact',
      bindingKey: 'Guardian.FirstName',
      bindingType: 0 as const,
      required: false,
    };
    form.sections[0].fields = [field];
    const loaded = getAdmissionFormInitialValues({
      ...form,
      coreFieldPolicyVersion: undefined,
      id: 'saved',
      version: 1,
      status: 0,
      sectionCount: 1,
      concurrencyStamp: undefined,
    });
    expect(loaded.sections).toEqual(form.sections);
    expect(isLockedInquiryField(0, field, loaded.coreFieldPolicyVersion)).toBe(false);
  });
  it('preserves partial draft details and additional questions while changing purpose', () => {
    const form = {
      ...getBlankAdmissionFormInitialValues(0),
      name: 'School draft',
      description: 'Keep these notes',
    };
    const custom = newField(form.sections[0].id, 8);
    form.sections[0].fields.push(custom);
    const registration = changeNewFormPurpose(form, 1);
    expect(registration.name).toBe(form.name);
    expect(registration.description).toBe(form.description);
    expect(registration.sections[0].fields).toContainEqual(custom);
    expect(
      registration.sections[0].fields.some((field) => field.bindingKey?.startsWith('Inquiry.'))
    ).toBe(false);
  });
  it('prevents conflicting full-name addition and allows additional middle name', () => {
    const form = getBlankAdmissionFormInitialValues(0);
    expect(conflictsWithInquiryDefaultName(form, 'Applicant.Name')).toBe(true);
    expect(conflictsWithInquiryDefaultName(form, 'Applicant.MiddleName')).toBe(false);
    expect(conflictsWithInquiryDefaultName(form, 'Applicant.DateOfBirth')).toBe(false);
    expect(hasOnlyInquiryDefaults(form)).toBe(true);
    expect(withoutInquiryDefaults(form).sections[0].fields).toEqual([]);
  });
  it('transfers identity ownership to Inquiry when inheritance is enabled and keeps extra questions', () => {
    const form = getBlankAdmissionFormInitialValues(1);
    const custom = newField(form.sections[0].id, 8);
    form.sections[0].fields.push(custom);
    const inherited = changeNewFormInheritance(form, true);
    expect(inherited.sections[0].fields).toContainEqual(custom);
    expect(
      inherited.sections[0].fields
        .filter((field) => field.bindingType === 0)
        .map((field) => field.bindingKey)
    ).toEqual(['Applicant.DateOfBirth', 'Applicant.Gender']);
    const direct = changeNewFormInheritance(inherited, false);
    expect(direct.sections[0].fields).toHaveLength(8);
    expect(direct.sections[0].fields).toContainEqual(custom);
  });

  it('keeps custom core text available if Inquiry reuse is switched off', () => {
    const form = getBlankAdmissionFormInitialValues(1);
    const firstName = form.sections[0].fields[0];
    firstName.placeholder = 'Use the birth certificate';
    expect(hasOnlyInquiryDefaults(form)).toBe(false);
    const inherited = changeNewFormInheritance(form, true);
    const direct = changeNewFormInheritance(inherited, false);
    expect(direct.sections.flatMap((section) => section.fields)).toContainEqual(firstName);
  });
});
