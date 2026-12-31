import type { AdmissionFormSection } from 'src/redux/student/admissions/admission-forms-api';
import type { RecordRegistrationSource } from 'src/redux/student/records/student-record-details-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Box, Stack, Button, Divider, TextField, Typography } from '@mui/material';
import { parseFieldConfiguration } from 'src/screens/student/admissions/form-dialog/form-field-presets';
import {
  FormSectionCard,
  FormFieldSpacing,
  FormSectionHeader,
} from 'src/components/form-section-card';
import { isRetainedRegistrationRuleVisible as isAdmissionRuleVisible } from 'src/screens/student/admissions/admission-visibility-rules';

import { useFamilyEmailControls } from './student-family-email-section';
import { StudentCustomRuntimeField } from './student-custom-runtime-field';
import { StudentRecordSavedAnswers } from './student-record-saved-answers';
import { StudentRegistrationFormLayout } from './student-registration-form-layout';
import { AdmissionSectionFields } from '../admissions/components/admission-section-fields';
import { dependentAdmissionFieldValues } from '../admissions/admission-field-dependencies';
import {
  familyFieldRelationship,
  isFamilyRegistrationStep,
  familySectionRelationship,
  isFamilyRegistrationSection,
} from './student-family-email-correction';
import {
  profileRuleValues,
  profileFieldValue,
  profileFieldOptions,
  serializeProfileField,
  typedRepeatableValues,
  profileSectionRowValues,
  pendingRegistrationFields,
  updateTypedRepeatableValue,
  removeTypedRepeatableValue,
  visibleRegistrationSections,
} from './student-record-profile-model';

export function StudentRegistrationFormFields({
  studentId,
  source,
  values,
  bounded = false,
  editing = false,
  busy = false,
  errors = {},
  onChange,
  onBlur,
  validationAttempt,
  validationPending,
  onValidateStep,
  initialSectionId,
  focusPending,
  onStepChange,
}: {
  studentId: string;
  source: RecordRegistrationSource;
  values: Record<string, unknown>;
  bounded?: boolean;
  editing?: boolean;
  busy?: boolean;
  errors?: Record<string, string | undefined>;
  onChange?: (code: string, value: string) => void;
  onBlur?: (code: string) => void;
  validationAttempt?: number;
  validationPending?: boolean;
  onValidateStep?: (sectionIds: string[]) => Promise<boolean | string>;
  initialSectionId?: string;
  focusPending?: boolean;
  onStepChange?: (sectionId: string) => void;
}) {
  const editable = new Set(source.formEditableFieldCodes ?? []);
  const masked = new Set(source.formMaskedFieldCodes ?? []);
  const columns = source.definition?.fieldsPerRow ?? 2;
  const pending = pendingRegistrationFields(source, values);
  const sections = visibleRegistrationSections(
    { ...source, currentValues: values },
    false,
    false,
    true,
    true
  );
  const repeatable =
    source.definition?.sections.filter(
      (section) =>
        section.isRepeatable &&
        section.fields.every((field) => field.fieldType === 12 || editable.has(field.code)) &&
        isAdmissionRuleVisible(section.stepVisibilityRuleJson, profileRuleValues(values)) &&
        isAdmissionRuleVisible(section.visibilityRuleJson, profileRuleValues(values))
    ) ?? [];
  const schemaSections = (source.definition?.sections ?? [])
    .filter(
      (section) =>
        isAdmissionRuleVisible(section.stepVisibilityRuleJson, profileRuleValues(values)) &&
        isAdmissionRuleVisible(section.visibilityRuleJson, profileRuleValues(values))
    )
    .sort(
      (a, b) =>
        (a.stepDisplayOrder ?? 0) - (b.stepDisplayOrder ?? 0) || a.displayOrder - b.displayOrder
    );
  const controls = useFamilyEmailControls();
  const familyEmail = controls?.formInstanceId === source.formInstanceId ? controls : null;
  const familySections = schemaSections.filter(
    (section) => !section.isRepeatable && isFamilyRegistrationSection(section)
  );
  const familyStep = familySections.find(isFamilyRegistrationStep);
  const savedValues = profileRuleValues(source.currentValues);
  const legacyParentSection = familySections.find(
    (section) => section.code.toUpperCase() === 'PARENT_GUARDIAN'
  );
  const legacyRelationshipField = legacyParentSection?.fields.find(
    (field) =>
      field.bindingKey?.toLowerCase() === 'guardian.relationship' ||
      field.code.toUpperCase() === 'GUARDIAN_RELATION'
  );
  const savedRelationship =
    legacyRelationshipField &&
    !masked.has(legacyRelationshipField.code) &&
    savedValues[legacyRelationshipField.code]?.trim().toLowerCase();
  const legacyRelationship =
    savedRelationship === 'father' || savedRelationship === 'mother'
      ? savedRelationship
      : 'guardian';
  const sharedFamilySection = familySections.find(
    (section) =>
      isFamilyRegistrationStep(section) &&
      !familySectionRelationship(section) &&
      !section.fields.some(familyFieldRelationship)
  );
  const fallbackSection: AdmissionFormSection = {
    id: `saved-family-${source.formInstanceId}`,
    code: 'SAVED_FAMILY',
    name: familyStep ? 'Family Contacts' : 'Family',
    stepId: familyStep && (familyStep.stepId ?? familyStep.id),
    stepName: familyStep && (familyStep.stepName ?? familyStep.name),
    stepDisplayOrder: familyStep && (familyStep.stepDisplayOrder ?? familyStep.displayOrder),
    displayOrder: schemaSections.length
      ? Math.max(
          ...schemaSections.map((section) => section.stepDisplayOrder ?? section.displayOrder)
        ) + 1
      : 0,
    fields: [],
  };
  const emailRows = (familyEmail?.relationships ?? []).map((relationship) => {
    const matchedSection =
      familySections.find((section) => familySectionRelationship(section) === relationship) ??
      familySections.find(
        (section) =>
          section !== legacyParentSection &&
          section.fields.some((field) => familyFieldRelationship(field) === relationship)
      ) ??
      (relationship === legacyRelationship ? legacyParentSection : undefined);
    const section = matchedSection ?? sharedFamilySection ?? fallbackSection;
    const fieldRelationship = section === legacyParentSection ? 'guardian' : relationship;
    const field = sections
      .find((entry) => entry.section.id === section.id)
      ?.fields.find(
        ({ field: item }) =>
          familyFieldRelationship(item) === fieldRelationship &&
          (item.fieldType === 3 || /\.email$/i.test(item.bindingKey ?? '')) &&
          !masked.has(item.code) &&
          !source.notCollectedFieldCodes?.includes(item.code)
      )?.field;
    return {
      relationship,
      sectionId: section.id,
      fieldCode: field?.code,
      identifyContact: !matchedSection,
    };
  });
  const layoutSections = emailRows.some(({ sectionId }) => sectionId === fallbackSection.id)
    ? [...schemaSections, fallbackSection]
    : schemaSections;
  const requestedEmailSection = emailRows.find(
    ({ relationship }) => relationship === familyEmail?.requested
  )?.sectionId;
  const entries = layoutSections.flatMap((section) => {
    const rows = sections.filter((entry) => entry.section.id === section.id);
    return rows.length ? rows : [{ section, entryIndex: undefined, fields: [] }];
  });

  return (
    <FormFieldSpacing
      sx={{
        display: 'flex',
        flexDirection: 'column',
        flex: bounded ? 1 : '1 0 auto',
        minWidth: 0,
        minHeight: 0,
      }}
    >
      {source.definition && source.definition.id !== source.formDefinitionId && (
        <FormSectionHeader
          icon={GlobalIcons.admissionDetails}
          title={source.definition.name}
          description={`${source.applicationNumber} · Current version ${source.definition.version} · Submitted version ${source.formVersion}`}
          descriptionTooltip="This profile uses the registration layout applied to the original admission offering."
        />
      )}
      {Boolean(source.previousDetails?.length) && (
        <StudentRecordSavedAnswers
          title="Previous Details"
          help="Saved answers from earlier versions of this admission form."
          answers={source.previousDetails!}
        />
      )}
      <StudentRegistrationFormLayout
        pendingTarget={pending[0]}
        focusPending={focusPending}
        stepper={source.definition?.layoutType === 1}
        bounded={bounded}
        sections={layoutSections}
        busy={busy}
        errors={errors}
        validationAttempt={validationAttempt}
        validationPending={validationPending}
        onValidateStep={onValidateStep}
        initialSectionId={requestedEmailSection ?? initialSectionId}
        onStepChange={onStepChange}
      >
        {(activeSectionIds) => {
          const renderedEntries = entries.filter(
            ({ section }) => !activeSectionIds || activeSectionIds.has(section.id)
          );
          return (
            <Stack spacing={2}>
              {renderedEntries.map((entry) => {
                const { section, entryIndex, fields } = entry;
                const sectionEmailRows = emailRows.filter(
                  ({ sectionId }) => sectionId === section.id
                );
                const compactEmailRows = sectionEmailRows.filter(({ fieldCode }) => !fieldCode);
                const row = profileSectionRowValues(section, values, entryIndex);
                const rowPending = pending.filter(
                  (item) => item.sectionId === section.id && item.entryIndex === entryIndex
                );
                const count = Math.max(
                  0,
                  ...section.fields.map((field) => typedRepeatableValues(values[field.code]).length)
                );
                const removable =
                  editing &&
                  repeatable.includes(section) &&
                  entryIndex != null &&
                  entryIndex === count - 1 &&
                  count > (section.minEntries ?? 0);
                return (
                  <FormSectionCard
                    key={`${section.id}-${entryIndex ?? 'single'}`}
                    icon={GlobalIcons.admissionDetails}
                    title={`${section.name}${entryIndex != null ? ` ${entryIndex + 1}` : ''}${rowPending.length ? ` (${rowPending.length} pending)` : ''}`}
                    descriptionTooltip={`Details retained from ${section.name} on the registration form.`}
                    action={
                      removable ? (
                        <Button
                          disabled={busy}
                          onClick={() =>
                            section.fields
                              .filter((field) => editable.has(field.code))
                              .forEach((field) =>
                                onChange?.(
                                  field.code,
                                  removeTypedRepeatableValue(values[field.code], entryIndex!)
                                )
                              )
                          }
                        >
                          Remove entry
                        </Button>
                      ) : null
                    }
                  >
                    {section.id !== fallbackSection.id && (
                      <Divider sx={{ borderStyle: 'dashed' }} />
                    )}
                    {!fields.length && !compactEmailRows.length && (
                      <Typography variant="body2" color="text.secondary">
                        {section.isRepeatable
                          ? 'No saved entries.'
                          : 'No visible fields in this section.'}
                      </Typography>
                    )}
                    <AdmissionSectionFields
                      fields={fields.map(({ field }) => field)}
                      columns={section.fieldsPerRow ?? columns}
                      spacing={2}
                      renderField={(field) => {
                        const emailAction = sectionEmailRows.find(
                          ({ fieldCode }) => fieldCode === field.code
                        );
                        const value = row[field.code];
                        const missing = rowPending.find((item) => item.code === field.code);
                        const error =
                          errors[
                            entryIndex != null ? `${field.code}[${entryIndex}]` : field.code
                          ] ?? errors[field.code];
                        const fieldContent = (
                          <Box
                            id={missing?.id}
                            tabIndex={missing ? -1 : undefined}
                            sx={emailAction ? { flex: 1, minWidth: 0 } : undefined}
                          >
                            {missing && (
                              <Label color="warning" sx={{ mb: 0.5 }}>
                                Pending
                              </Label>
                            )}
                            {masked.has(field.code) ? (
                              <TextField
                                fullWidth
                                size="small"
                                label={field.label}
                                value="Restricted"
                                disabled
                              />
                            ) : source.notCollectedFieldCodes?.includes(field.code) ? (
                              <TextField
                                fullWidth
                                size="small"
                                label={field.label}
                                value="Not collected"
                                slotProps={{ input: { readOnly: true } }}
                              />
                            ) : field.fieldType === 10 ? (
                              <Stack spacing={0.5}>
                                <Typography variant="body2" color="text.secondary">
                                  {field.label}
                                </Typography>
                                <Typography variant="body2">
                                  {profileFieldValue(
                                    field,
                                    value,
                                    profileFieldOptions(source, field.code, entryIndex)
                                  )}
                                </Typography>
                              </Stack>
                            ) : parseFieldConfiguration(field.validationJson).format === 'photo' ? (
                              <Stack spacing={0.75} alignItems="flex-start">
                                <Typography variant="body2" color="text.secondary">
                                  {field.label}
                                </Typography>
                                {typeof value === 'string' &&
                                /^data:image\/(?:jpeg|png);base64,[a-z\d+/]+=*$/i.test(value) ? (
                                  <Box
                                    component="img"
                                    src={value}
                                    alt={`${field.label} captured at admission`}
                                    sx={{
                                      width: 180,
                                      height: 180,
                                      objectFit: 'cover',
                                      borderRadius: 1,
                                    }}
                                  />
                                ) : (
                                  <Typography variant="body2">
                                    {profileFieldValue(
                                      field,
                                      value,
                                      profileFieldOptions(source, field.code, entryIndex)
                                    )}
                                  </Typography>
                                )}
                              </Stack>
                            ) : (
                              <StudentCustomRuntimeField
                                studentId={studentId}
                                source={source}
                                entryIndex={entryIndex}
                                field={field}
                                displayOnly={
                                  !editing || field.readOnly || !editable.has(field.code)
                                }
                                value={profileRuleValues({ value }).value}
                                formValues={profileRuleValues(row)}
                                disabled={
                                  !editing || busy || field.readOnly || !editable.has(field.code)
                                }
                                error={error}
                                onBlur={() => onBlur?.(field.code)}
                                onChange={(next) => {
                                  onChange?.(
                                    field.code,
                                    entryIndex != null
                                      ? updateTypedRepeatableValue(
                                          values[field.code],
                                          entryIndex,
                                          serializeProfileField(field, next)
                                        )
                                      : next
                                  );
                                  Object.entries(
                                    dependentAdmissionFieldValues(
                                      source.definition?.sections.flatMap((item) => item.fields) ??
                                        [],
                                      field.code,
                                      profileRuleValues(values),
                                      entryIndex,
                                      section.fields.map((item) => item.code)
                                    )
                                  )
                                    .filter(([code]) => editable.has(code))
                                    .forEach(([code, nextValue]) => onChange?.(code, nextValue));
                                }}
                              />
                            )}
                          </Box>
                        );
                        return emailAction ? (
                          <Stack
                            direction={{ xs: 'column', md: 'row' }}
                            alignItems={{ xs: 'stretch', md: 'center' }}
                            gap={1}
                          >
                            {fieldContent}
                            {familyEmail?.row(emailAction.relationship, { actionOnly: true })}
                          </Stack>
                        ) : (
                          fieldContent
                        );
                      }}
                    />
                    {compactEmailRows.length > 0 && fields.length > 0 && <Divider />}
                    {compactEmailRows.map(({ relationship, identifyContact }) =>
                      familyEmail?.row(relationship, { identifyContact })
                    )}
                  </FormSectionCard>
                );
              })}
              {editing &&
                repeatable
                  .filter((section) => !activeSectionIds || activeSectionIds.has(section.id))
                  .map((section) => {
                    const fields = section.fields.filter((field) => editable.has(field.code));
                    const count = Math.max(
                      0,
                      ...fields.map((field) => typedRepeatableValues(values[field.code]).length)
                    );
                    return fields.length > 0 && count < (section.maxEntries ?? 1) ? (
                      <Box
                        key={section.id}
                        id={`record-detail-${source.submissionId}-${section.id}-add`}
                        tabIndex={-1}
                      >
                        <Button
                          disabled={busy}
                          variant="outlined"
                          onClick={() =>
                            fields.forEach((field) =>
                              onChange?.(
                                field.code,
                                updateTypedRepeatableValue(values[field.code], count, null)
                              )
                            )
                          }
                        >
                          Add {section.entryLabel || section.name} entry
                        </Button>
                      </Box>
                    ) : null;
                  })}
            </Stack>
          );
        }}
      </StudentRegistrationFormLayout>
    </FormFieldSpacing>
  );
}
