import type { FormikProps } from 'formik';
import type { FormEvent, KeyboardEvent } from 'react';
import type { AdmissionForm } from 'src/redux/student/admissions/admission-forms-api';

import { useMemo, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSlider } from 'src/components/form-slider';
import CustomSelect from 'src/components/custom-select';
import { StudentFeedback } from 'src/components/student-feedback';
import { Card, Grid, Stack, Button, Typography, CardContent } from '@mui/material';
import { FormSectionCard, FormSectionHeader } from 'src/components/form-section-card';

import AdmissionRuntimeField from '../admission-runtime-field';
import { useAdmissionPhotoReads } from '../use-admission-photo-reads';
import { isAdmissionRuleVisible } from '../admission-visibility-rules';
import { getAdmissionFormStepGroups } from '../form-dialog/form-step-groups';
import { AdmissionSectionFields } from '../components/admission-section-fields';
import { dependentAdmissionFieldValues } from '../admission-field-dependencies';
import { getDynamicAdmissionValidationErrors } from '../admission-form-validation';
import { getAdmissionValidationMessage } from '../admission-validation-message';
import { AdmissionFormStepNavigation } from '../components/admission-form-step-navigation';
import { useAdmissionAddressSync, isAdmissionCopiedAddressField } from '../admission-address-sync';
import { localizeAdmissionSection, getAdmissionLanguageLabel } from '../form-dialog/form-languages';
import {
  readRepeatableValues,
  writeRepeatableValue,
  removeRepeatableEntry,
  getRepeatableEntryCount,
} from '../form-repeatable-values';

type Props = {
  form: AdmissionForm;
  formik: FormikProps<Record<string, string>>;
  resolvedOptions: Record<string, string>;
  embedded?: boolean;
  preview?: boolean;
  fillAvailable?: boolean;
};

export function FormPreviewContent({
  form,
  formik,
  resolvedOptions,
  embedded = false,
  preview = false,
  fillAvailable = false,
}: Props) {
  const fieldsPerRow = form.fieldsPerRow ?? 1;
  const { values } = formik;
  const [selection, setSelection] = useState<{ index: number; id?: string; backwards?: boolean }>({
    index: 0,
  });
  const { readingPhoto, onPhotoReading } = useAdmissionPhotoReads();
  const [language, setLanguage] = useState(form.defaultLanguage ?? 'en');
  const supportedLanguages = form.supportedLanguages?.length
    ? form.supportedLanguages
    : [form.defaultLanguage ?? 'en'];
  const localizedSections = useMemo(
    () => form.sections.map((section) => localizeAdmissionSection(section, language)),
    [form.sections, language]
  );
  const fields = localizedSections.flatMap((section) => section.fields);
  useAdmissionAddressSync(
    localizedSections,
    values,
    (changes) => {
      formik.setValues((current) => ({ ...current, ...changes }));
    },
    readingPhoto
  );
  const visibleSections = localizedSections.filter((section) =>
    isAdmissionRuleVisible(section.visibilityRuleJson, values)
  );
  const isStepper = form.layoutType === 1;
  const visibleSteps = getAdmissionFormStepGroups(localizedSections)
    .filter((step) => isAdmissionRuleVisible(step.visibilityRuleJson, values))
    .map((step) => ({
      ...step,
      sections: step.sections.filter(({ section }) => visibleSections.includes(section)),
    }))
    .filter((step) => step.sections.length > 0);
  const safeActiveStep = Math.min(selection.index, Math.max(visibleSteps.length - 1, 0));
  const active = visibleSteps[safeActiveStep];
  const sectionsToRender = isStepper
    ? (active?.sections.map(({ section }) => section) ?? [])
    : visibleSections;
  const changeStep = (index: number) => {
    const next = visibleSteps[index];
    if (readingPhoto || !next || index === safeActiveStep) return;
    setSelection({ index, id: next.id, backwards: index < safeActiveStep });
  };
  const updateField = (
    code: string,
    value: string,
    entryIndex?: number,
    repeatedCodes?: string[]
  ) => {
    formik
      .setFieldValue(
        code,
        entryIndex == null ? value : writeRepeatableValue(values[code], entryIndex, value)
      )
      .catch(() => undefined);
    Object.entries(
      dependentAdmissionFieldValues(fields, code, values, entryIndex, repeatedCodes)
    ).forEach(([dependentCode, nextValue]) => {
      formik.setFieldValue(dependentCode, nextValue).catch(() => undefined);
    });
  };
  const renderFields = (section: (typeof localizedSections)[number], entryIndex?: number) => {
    const rowValues =
      entryIndex === undefined
        ? values
        : {
            ...values,
            ...Object.fromEntries(
              section.fields.map((field) => [
                field.code,
                readRepeatableValues(values[field.code])[entryIndex] ?? '',
              ])
            ),
          };
    const visibleFields = section.fields.filter((field) =>
      isAdmissionRuleVisible(field.visibilityRuleJson, rowValues)
    );
    if (!visibleFields.length)
      return (
        <Grid size={{ xs: 12 }}>
          <StudentFeedback notificationKey="STU-0382" presentation="inline" severity="info">
            No fields are configured for this section yet.
          </StudentFeedback>
        </Grid>
      );
    return (
      <AdmissionSectionFields
        fields={visibleFields}
        columns={section.fieldsPerRow ?? fieldsPerRow}
        renderField={(field) => {
          const value =
            entryIndex === undefined
              ? (values[field.code] ?? '')
              : (readRepeatableValues(values[field.code])[entryIndex] ?? '');
          return (
            <AdmissionRuntimeField
              field={{
                ...field,
                optionsJson: resolvedOptions[field.code] ?? field.optionsJson,
              }}
              value={value}
              disabled={
                field.readOnly ||
                readingPhoto ||
                isAdmissionCopiedAddressField(field, localizedSections, rowValues)
              }
              error={
                formik.touched[field.code] && typeof formik.errors[field.code] === 'string'
                  ? getAdmissionValidationMessage(field, language, form.defaultLanguage) ||
                    formik.errors[field.code]
                  : undefined
              }
              onBlur={() => formik.setFieldTouched(field.code, true).catch(() => undefined)}
              onBusyChange={(busy) => onPhotoReading(`${field.code}[${entryIndex ?? 0}]`, busy)}
              formValues={rowValues}
              preview={preview}
              onChange={(nextValue) =>
                entryIndex === undefined
                  ? updateField(field.code, nextValue)
                  : updateField(
                      field.code,
                      nextValue,
                      entryIndex,
                      section.fields.map((item) => item.code)
                    )
              }
            />
          );
        }}
      />
    );
  };
  const renderSection = (section: (typeof localizedSections)[number]) => {
    if (!section.isRepeatable)
      return (
        <FormSectionCard key={section.id} title={section.name} icon={GlobalIcons.admissionDetails}>
          <Grid container spacing={1}>
            {renderFields(section)}
          </Grid>
        </FormSectionCard>
      );
    const count = getRepeatableEntryCount(
      section.fields.map((field) => values[field.code]),
      section.minEntries
    );
    const entryLabel = section.entryLabel || section.name.replace(/s$/i, '') || 'Entry';
    return (
      <Stack key={section.id} spacing={1.5}>
        <FormSectionHeader title={section.name} icon={GlobalIcons.admissionDetails} />
        {Array.from({ length: count }, (_, entryIndex) => (
          <FormSectionCard
            key={`${section.id}-${entryIndex}`}
            title={`${entryLabel} ${entryIndex + 1}`}
            icon={GlobalIcons.admissionDetails}
          >
            <Grid container spacing={1}>
              {renderFields(section, entryIndex)}
              {count > Math.max(section.minEntries ?? 0, 1) && (
                <Grid size={{ xs: 12 }}>
                  <Button
                    size="small"
                    color="error"
                    disabled={readingPhoto}
                    onClick={() =>
                      section.fields.forEach((field) =>
                        updateField(
                          field.code,
                          removeRepeatableEntry(values[field.code], entryIndex)
                        )
                      )
                    }
                  >
                    Remove {entryLabel.toLowerCase()}
                  </Button>
                </Grid>
              )}
            </Grid>
          </FormSectionCard>
        ))}
        {count < (section.maxEntries ?? 1) && (
          <Button
            size="small"
            variant="outlined"
            disabled={readingPhoto}
            startIcon={<Iconify icon="mdi:plus" />}
            onClick={() =>
              section.fields.forEach((field) =>
                updateField(field.code, writeRepeatableValue(values[field.code], count, ''))
              )
            }
            sx={{ alignSelf: 'flex-start' }}
          >
            Add {entryLabel.toLowerCase()}
          </Button>
        )}
      </Stack>
    );
  };

  const stepNavigation = isStepper && visibleSteps.length > 0 && (
    <AdmissionFormStepNavigation
      activeStep={safeActiveStep}
      disabled={readingPhoto}
      steps={visibleSteps.map((step) => ({ id: step.id, name: step.name }))}
      onStepChange={changeStep}
    />
  );
  const sectionContent = (
    <Stack spacing={2} sx={{ flex: 1, minWidth: 0 }}>
      {sectionsToRender.map(renderSection)}
    </Stack>
  );

  return (
    <Card
      component={embedded ? 'div' : 'form'}
      sx={
        fillAvailable ? { display: 'flex', flexDirection: 'column', flex: '1 0 auto' } : undefined
      }
      onSubmit={embedded ? undefined : (event: FormEvent) => event.preventDefault()}
      onKeyDownCapture={(event: KeyboardEvent<HTMLElement>) => {
        if (
          event.key === 'Enter' &&
          event.target instanceof HTMLInputElement &&
          event.target.getAttribute('role') !== 'combobox'
        ) {
          event.preventDefault();
        }
      }}
    >
      <CardContent
        sx={fillAvailable ? { display: 'flex', flexDirection: 'column', flex: 1 } : undefined}
      >
        <Stack
          component="header"
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          spacing={1.5}
          sx={{ minWidth: 0, mb: 2 }}
        >
          <Typography component="h2" variant="h6" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            {form.name} · v{form.version}
          </Typography>
          {supportedLanguages.length > 1 && (
            <CustomSelect
              size="small"
              name="formLanguage"
              label="Form Language"
              disabled={readingPhoto}
              value={language}
              options={supportedLanguages.map((code) => ({
                value: code,
                label: getAdmissionLanguageLabel(code),
              }))}
              onChange={(value) => setLanguage(String(value))}
              formControlProps={{
                sx: {
                  width: 1,
                  maxWidth: 180,
                  flexShrink: 0,
                  alignSelf: { xs: 'flex-end', sm: 'center' },
                },
              }}
            />
          )}
        </Stack>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={fillAvailable ? 2 : 3}
          alignItems="stretch"
          sx={fillAvailable ? { flex: 1 } : undefined}
        >
          {stepNavigation &&
            (fillAvailable ? (
              <Card
                component="aside"
                aria-label="Form Step Navigation"
                variant="outlined"
                sx={{
                  width: { xs: 1, md: 220 },
                  flexShrink: 0,
                  minWidth: 0,
                  p: 1.5,
                  bgcolor: 'background.paper',
                  borderColor: 'divider',
                  borderRadius: 2,
                }}
              >
                {stepNavigation}
              </Card>
            ) : (
              <Stack sx={{ width: { xs: 1, md: 220 }, flexShrink: 0, minWidth: 0 }}>
                {stepNavigation}
              </Stack>
            ))}
          {isStepper && active ? (
            <FormSlider
              step={safeActiveStep}
              stepKey={active.id}
              steps={visibleSteps}
              appear={selection.id === active.id && selection.backwards !== undefined}
              isBackClick={selection.backwards === true}
              containerProps={{
                sx: { p: 0, height: 'auto', flex: 1, minWidth: 0, overflowX: 'clip' },
              }}
            >
              {sectionContent}
            </FormSlider>
          ) : (
            sectionContent
          )}
        </Stack>
        {isStepper && visibleSteps.length > 1 && (
          <Stack
            direction="row"
            justifyContent="space-between"
            sx={{
              mt: 3,
              ...(fillAvailable && { borderTop: 1, borderColor: 'divider', pt: 2, mx: -3, px: 3 }),
            }}
          >
            <Button
              size="small"
              type="button"
              variant="outlined"
              disabled={readingPhoto || safeActiveStep === 0}
              onClick={() => changeStep(safeActiveStep - 1)}
            >
              Previous
            </Button>
            <Button
              size="small"
              type="button"
              variant="outlined"
              disabled={readingPhoto || safeActiveStep === visibleSteps.length - 1}
              onClick={() => changeStep(safeActiveStep + 1)}
            >
              Next
            </Button>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}

export function getPreviewErrors(form: AdmissionForm, values: Record<string, string>) {
  return Object.values(getDynamicAdmissionValidationErrors(form, values)).filter(
    (error): error is string => typeof error === 'string'
  );
}
