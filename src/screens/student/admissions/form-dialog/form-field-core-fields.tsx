import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Switch from '@mui/material/Switch';
import { GlobalIcons } from 'src/utils/icons';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CustomSelect from 'src/components/custom-select';
import FormControlLabel from '@mui/material/FormControlLabel';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetAdmissionFormSystemFieldsQuery } from 'src/redux/student/admissions/admission-forms-api';

import { parseFieldConfiguration } from './form-field-presets';
import { isLockedInquiryField, synchronizeAdmissionFieldLabel } from './inquiry-default-fields';
import { FieldChoiceSettings } from './components/field-choice-settings';
import { FIELD_TYPES, getFieldTypeLabel, getConfigurableFieldTypes } from './form-dialog-model';
import { FieldTranslationSettings } from './components/field-translation-settings';
import { academicOptionsJson, isInstituteAcademicSource } from '../admission-academic-options';
import {
  classInterestOptions,
  isClassInterestQuestion,
  classInterestConfigurationValid,
} from '../admission-class-question';

import type { FieldSettingsProps } from './types/field-settings';

export function FormFieldCoreFields({
  formik,
  sectionIndex,
  fieldIndex,
  linkedFieldReason,
  labelDraft,
  onLabelDraftChange,
}: FieldSettingsProps & { labelDraft?: string; onLabelDraftChange?: (value?: string) => void }) {
  const field = formik.values.sections[sectionIndex].fields[fieldIndex];
  const locked = isLockedInquiryField(
    formik.values.purpose,
    field,
    formik.values.coreFieldPolicyVersion
  );
  const path = `sections[${sectionIndex}].fields[${fieldIndex}]`;
  const isChoice = field.fieldType === 6 || field.fieldType === 7 || field.fieldType === 8;
  const isStatic = field.fieldType === 12;
  const isLinked = field.bindingType === 0;
  const isClassInterest = isClassInterestQuestion(field);
  const isAcademic = isInstituteAcademicSource(academicOptionsJson(field));
  const needsClassRepair = isClassInterest && !classInterestConfigurationValid(field);
  const catalogue = useGetAdmissionFormSystemFieldsQuery(undefined, { skip: !isLinked || locked });
  const catalogueReady = catalogue.data !== undefined && !catalogue.isLoading && !catalogue.isError;
  const linkedField = catalogueReady
    ? catalogue.data?.find((item) => item.key.toLowerCase() === field.bindingKey?.toLowerCase())
    : undefined;
  const expectedType = FIELD_TYPES.find(([, type]) => type === linkedField?.fieldType)?.[0];
  const needsTypeRepair = Boolean(linkedField && linkedField.fieldType !== field.fieldType);
  const labelMeta = formik.getFieldMeta<string>(`${path}.label`);
  const hasEnglish = locked && formik.values.supportedLanguages.includes('en');
  const english = hasEnglish ? field.translations?.en : undefined;
  const textValue = (key: 'label' | 'placeholder' | 'helpText') =>
    english?.[key] || field[key] || '';
  const labelValue = labelDraft ?? textValue('label');
  const labelError = !labelValue.trim()
    ? 'Field label is required'
    : labelMeta.touched
      ? labelMeta.error
      : undefined;
  const changeLabel = (label: string) => {
    if (onLabelDraftChange && !label.trim()) {
      onLabelDraftChange(label);
      return;
    }
    onLabelDraftChange?.();
    formik.setFieldValue(
      path,
      synchronizeAdmissionFieldLabel(
        field,
        label,
        formik.values.supportedLanguages,
        hasEnglish
      )
    );
  };
  const setText = (key: 'label' | 'placeholder' | 'helpText', text: string) => {
    const value = key === 'helpText' ? text || undefined : text;
    if (english?.[key] !== undefined) {
      return formik.setFieldValue(path, {
        ...field,
        [key]: value,
        translations: { ...field.translations, en: { ...english, [key]: text } },
      });
    }
    return formik.setFieldValue(`${path}.${key}`, value);
  };
  return (
    <Stack spacing={2}>
      <FormSectionCard
        title="Basic Settings"
        icon={GlobalIcons.academicFieldSettings}
        descriptionTooltip={
          locked
            ? 'Edit the text applicants see. The field type and required status are fixed.'
            : 'Set the field label, answer type, and instructions for applicants.'
        }
        sx={{ minWidth: 0 }}
      >
        <Stack spacing={1.5}>
          <ShakingTextField error={Boolean(labelError)}>
            <TextField
              fullWidth
              required
              size="small"
              label="Field label"
              value={labelValue}
              name={`${path}.label`}
              onBlur={formik.handleBlur}
              error={Boolean(labelError)}
              onChange={(event) => changeLabel(event.target.value)}
              helperText={labelError}
            />
          </ShakingTextField>
          <CustomSelect
            size="small"
            label="Field type"
            value={field.fieldType}
            options={getConfigurableFieldTypes(field.fieldType).map(([label, value]) => ({
              label: value === 0 && value === field.fieldType ? getFieldTypeLabel(field) : label,
              value,
            }))}
            disabled={
              locked ||
              Boolean(linkedFieldReason) ||
              isLinked ||
              isClassInterest ||
              isAcademic ||
              field.fieldType === 10
            }
            error={
              !locked &&
              (needsClassRepair ||
                needsTypeRepair ||
                Boolean(isLinked && catalogueReady && !linkedField))
            }
            helperText={
              (!locked &&
                (linkedFieldReason ||
                  (isClassInterest
                    ? 'Class choices come from Institute Setup.'
                    : isLinked
                      ? catalogue.isError
                        ? 'Could not check this student field connection. Reload the form and try again.'
                        : !catalogueReady
                          ? 'Checking the linked student field.'
                          : linkedField
                            ? `Linked to ${linkedField.displayName}. Add a custom field for a different type.`
                            : 'This student field connection is unavailable. Review this field before publishing.'
                      : field.fieldType === 10
                        ? 'File upload is not available yet. Replace this field before publishing.'
                        : undefined))) ||
              undefined
            }
            onChange={(value) => formik.setFieldValue(`${path}.fieldType`, Number(value))}
          />
          {!locked && needsClassRepair && (
            <Button
              type="button"
              size="small"
              variant="outlined"
              onClick={() =>
                formik.setFieldValue(path, {
                  ...field,
                  fieldType: 6,
                  optionsJson: classInterestOptions,
                })
              }
            >
              Use Institute Setup Classes
            </Button>
          )}
          {!locked && needsTypeRepair && linkedField && (
            <Button
              type="button"
              size="small"
              variant="outlined"
              onClick={() =>
                formik.setFieldValue(path, {
                  ...field,
                  fieldType: linkedField.fieldType,
                  optionsJson: linkedField.optionsJson,
                  ...(linkedField.validationJson
                    ? {
                        validationJson: JSON.stringify({
                          ...parseFieldConfiguration(field.validationJson),
                          ...parseFieldConfiguration(linkedField.validationJson),
                        }),
                      }
                    : {}),
                })
              }
            >
              Restore {expectedType}
            </Button>
          )}
          {!isStatic && (
            <FormControlLabel
              labelPlacement="start"
              sx={{
                m: 0,
                justifyContent: 'space-between',
                gap: 1,
              }}
              control={
                <Switch
                  size="small"
                  checked={field.required}
                  disabled={locked}
                  onChange={(event) =>
                    formik.setFieldValue(`${path}.required`, event.target.checked)
                  }
                />
              }
              label={
                <Stack>
                  <Typography variant="body2" fontWeight={600}>
                    Required field
                  </Typography>
                </Stack>
              }
            />
          )}
          {locked && (
            <TextField
              fullWidth
              size="small"
              label="Placeholder"
              value={textValue('placeholder')}
              onChange={(event) => setText('placeholder', event.target.value)}
            />
          )}
          <TextField
            fullWidth
            size="small"
            label="Help text"
            value={textValue('helpText')}
            multiline
            minRows={2}
            onChange={(event) => setText('helpText', event.target.value)}
          />
          {hasEnglish && (
            <TextField
              fullWidth
              size="small"
              label="Required / validation message"
              value={english?.validationMessage ?? ''}
              onChange={(event) =>
                formik.setFieldValue(`${path}.translations`, {
                  ...field.translations,
                  en: { ...english, validationMessage: event.target.value },
                })
              }
            />
          )}
        </Stack>
      </FormSectionCard>
      {isChoice && !locked && (
        <FieldChoiceSettings formik={formik} sectionIndex={sectionIndex} fieldIndex={fieldIndex} />
      )}
      <FieldTranslationSettings
        formik={formik}
        sectionIndex={sectionIndex}
        fieldIndex={fieldIndex}
        localizedCoreCopy={locked}
      />
    </Stack>
  );
}
