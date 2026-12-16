import type { FormikProps } from 'formik';
import type { ReportCardTemplateSubject } from 'src/redux/academicAPI/ExaminationApi/examSetting/reportCardTemplateApi';

import { useId } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import CustomSelect from 'src/components/custom-select';
import ShakingTextField from 'src/components/shaking-text-field';
import { Box, Stack, TextField, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';

import { OrderButtons } from './OrderButtons';

import type { DraftGroup } from './template-draft';

type Props = {
  formik: FormikProps<DraftGroup>;
  subjects: ReportCardTemplateSubject[];
  subjectNames: ReadonlyMap<string, string>;
  siblings: DraftGroup[];
};

export function TemplateGroupFields({ formik, subjects, subjectNames, siblings }: Props) {
  const fieldId = useId();
  const { values, touched, errors, submitCount } = formik;
  const labelError = touched.label || submitCount > 0 ? errors.label : undefined;
  const subjectError =
    (touched.subjectIds || submitCount > 0) && typeof errors.subjectIds === 'string'
      ? errors.subjectIds
      : undefined;
  const unavailable = values.subjectIds.filter((id) => !subjectNames.has(id));
  const selectedElsewhere = siblings.flatMap(({ subjectIds }) =>
    subjectIds.filter((id) => !values.subjectIds.includes(id))
  );
  const choices = [...subjects, ...unavailable.map((id) => ({ id, name: 'Unavailable subject' }))];
  const groupName = values.label.trim() || 'this group';

  return (
    <FormSectionCard
      title="Group Details"
      icon={GlobalIcons.draftIcon}
      descriptionTooltip="The group name appears above these subjects on the report card."
    >
      <ShakingTextField error={Boolean(labelError)}>
        <TextField
          {...formik.getFieldProps('label')}
          id={`${fieldId}-label`}
          label="Group name"
          autoFocus
          fullWidth
          size="small"
          required
          error={Boolean(labelError)}
          helperText={labelError}
          slotProps={{ htmlInput: { maxLength: 80 } }}
        />
      </ShakingTextField>
      <Box data-subject-error={Boolean(subjectError)}>
        <ShakingTextField error={Boolean(subjectError)}>
          <CustomSelect<'id' | 'name', true>
            id={`${fieldId}-subjects`}
            name="subjectIds"
            label="Subjects"
            fullWidth
            size="small"
            required
            multiple
            options={choices}
            labelKey="name"
            valueKey="id"
            value={values.subjectIds}
            onChange={(value) => {
              formik.setFieldTouched('subjectIds', true, false);
              formik.setFieldValue('subjectIds', value);
            }}
            onBlur={formik.handleBlur}
            error={Boolean(subjectError)}
            helperText={subjectError || 'Select two to eight subjects.'}
            sx={{ '& .MuiChip-root': { maxWidth: '100%' } }}
            disabledValues={selectedElsewhere}
            disabledLabel="Selected in another group"
            noOptionsMessage="No subjects are available for this class."
          />
        </ShakingTextField>
      </Box>
      {values.subjectIds.length > 0 && (
        <Stack spacing={0.5}>
          <Typography component="h3" variant="subtitle2">
            Subject Order
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Report cards list these subjects in this order.
          </Typography>
          <Box component="ol" aria-label={`Subject order for ${groupName}`} sx={{ my: 0, pl: 3 }}>
            {values.subjectIds.map((id, index) => {
              const name = subjectNames.get(id) ?? 'Unavailable subject';
              return (
                <Box
                  component="li"
                  key={`${id}-${index}`}
                  sx={{ '&::marker': { color: 'text.secondary' } }}
                >
                  <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
                    <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                      {name}
                    </Typography>
                    <OrderButtons
                      item={name}
                      index={index}
                      count={values.subjectIds.length}
                      onMove={(from, to) => {
                        const ordered = [...values.subjectIds];
                        ordered.splice(to, 0, ...ordered.splice(from, 1));
                        formik.setFieldValue('subjectIds', ordered);
                      }}
                    />
                  </Stack>
                </Box>
              );
            })}
          </Box>
        </Stack>
      )}
    </FormSectionCard>
  );
}
