import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import { GlobalIcons } from 'src/utils/icons';
import { FormSectionCard } from 'src/components/form-section-card';

import { canonicalInquiryBinding } from '../admission-inquiry-field-bindings';
import { parseFieldConfiguration, writeFieldConfiguration } from './form-field-presets';

import type { FieldSettingsProps } from './types/field-settings';

export function FormFieldDateSettings({
  formik,
  sectionIndex,
  fieldIndex,
  linkedFieldReason,
  locked,
}: FieldSettingsProps & { locked?: boolean }) {
  const field = formik.values.sections[sectionIndex].fields[fieldIndex];
  if (field.fieldType !== 5) return null;

  const isBirthDate = canonicalInquiryBinding(field) === 'Applicant.DateOfBirth';
  const configuration = parseFieldConfiguration(field.validationJson);
  return (
    <FormSectionCard
      title="Date restrictions"
      icon={GlobalIcons.admissionDetails}
      descriptionTooltip={
        isBirthDate
          ? 'Date of birth must be today or earlier.'
          : 'Restrict date selection to today or earlier.'
      }
      sx={{ minWidth: 0 }}
    >
      <FormControlLabel
        sx={{ m: 0, justifyContent: 'space-between', gap: 1 }}
        labelPlacement="start"
        label="Prevent future dates"
        control={
          <Switch
            size="small"
            checked={isBirthDate || configuration.disableFuture === true}
            disabled={isBirthDate || locked || Boolean(linkedFieldReason)}
            onChange={(event) =>
              formik.setFieldValue(
                `sections[${sectionIndex}].fields[${fieldIndex}].validationJson`,
                writeFieldConfiguration({ ...configuration, disableFuture: event.target.checked })
              )
            }
          />
        }
      />
    </FormSectionCard>
  );
}
