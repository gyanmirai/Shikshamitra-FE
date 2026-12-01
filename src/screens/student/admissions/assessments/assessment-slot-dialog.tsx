'use client';

import type { Dayjs } from 'dayjs';
import type {
  AssessmentSlot,
  AssessmentSlotInput,
} from 'src/redux/student/admissions/admission-assessment-slots-api';

import * as Yup from 'yup';
import { useState } from 'react';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { TimePicker } from '@mui/x-date-pickers';
import CustomSelect from 'src/components/custom-select';
import { LoadingButton } from 'src/components/loading-button';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { Grid, Button, TextField, DialogActions } from '@mui/material';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';

import { assessmentErrorMessage } from './assessment-utils';
import { useAdmissionDraftGuard } from '../use-admission-draft-guard';
import {
  assessmentSlotTimeValue,
  formatAssessmentSlotTime,
  assessmentSlotTypeLabels,
} from './assessment-slot-format';

type SlotFormValues = Omit<AssessmentSlotInput, 'startsAt' | 'endsAt'> & {
  startsAt: Dayjs | null;
  endsAt: Dayjs | null;
};

const slotTypeOptions = Object.entries(assessmentSlotTypeLabels).map(([value, label]) => ({
  value,
  label,
}));
const timeFields = [
  { name: 'startsAt', label: 'Starts at' },
  { name: 'endsAt', label: 'Ends at' },
] as const;
const sectionTitle = 'Slot Details';
const sectionIcon = 'mdi:calendar-clock-outline';
const footerSx = { p: 2, boxShadow: 'var(--shadows-10)' } as const;

const timeFormat = 'HH:mm';
const validTime = Yup.mixed<Dayjs>()
  .required('Choose a time.')
  .test('valid-time', 'Choose a valid time.', (value) => value.isValid());
const schema = Yup.object({
  name: Yup.string().trim().max(128, 'Use 128 characters or fewer.').required('Enter a slot name.'),
  assessmentType: Yup.string().oneOf(Object.keys(assessmentSlotTypeLabels)).required(),
  startsAt: validTime,
  endsAt: validTime.test(
    'ends-after-start',
    'End time must be after start time.',
    (value, context) => {
      const start: Dayjs | null = context.parent.startsAt;
      return (
        !start?.isValid() || !value.isValid() || value.format(timeFormat) > start.format(timeFormat)
      );
    }
  ),
});

export function AssessmentSlotDetailsDialog({
  slot,
  onClose,
  onEdit,
}: {
  slot: AssessmentSlot;
  onClose: () => void;
  onEdit?: () => void;
}) {
  return (
    <CustomDialog
      open
      hasForm={false}
      guardUnsavedChanges={false}
      title="View Assessment Slot"
      handleClose={onClose}
    >
      <DialogScrollContent>
        <DetailSection
          title={sectionTitle}
          icon={sectionIcon}
          action={
            onEdit && (
              <Button
                size="small"
                variant="outlined"
                onClick={onEdit}
                startIcon={<Iconify icon={GlobalIcons.edit} />}
              >
                Edit
              </Button>
            )
          }
        >
          <DetailGrid desktopColumns={2}>
            <DetailField label="Slot name" value={slot.name} fullWidth />
            <DetailField
              label="Assessment type"
              value={assessmentSlotTypeLabels[slot.assessmentType]}
              fullWidth
            />
            <DetailField label="Starts at" value={formatAssessmentSlotTime(slot.startsAt)} />
            <DetailField label="Ends at" value={formatAssessmentSlotTime(slot.endsAt)} />
          </DetailGrid>
        </DetailSection>
      </DialogScrollContent>
      <DialogActions sx={footerSx}>
        <Button
          size="small"
          variant="outlined"
          onClick={onClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Close
        </Button>
      </DialogActions>
    </CustomDialog>
  );
}

export function AssessmentSlotEditorDialog({
  slot,
  initialName,
  onClose,
  onSave,
}: {
  slot?: AssessmentSlot;
  initialName?: string;
  onClose: () => void;
  onSave: (input: AssessmentSlotInput) => Promise<void>;
}) {
  const [saveError, setSaveError] = useState('');
  const formik = useFormik<SlotFormValues>({
    initialValues: {
      name: slot?.name ?? initialName ?? '',
      assessmentType: slot?.assessmentType ?? 'exam',
      startsAt: slot ? assessmentSlotTimeValue(slot.startsAt) : null,
      endsAt: slot ? assessmentSlotTimeValue(slot.endsAt) : null,
    },
    validationSchema: schema,
    onSubmit: async ({ name, assessmentType, startsAt, endsAt }) => {
      if (!startsAt?.isValid() || !endsAt?.isValid()) return;
      setSaveError('');
      try {
        await onSave({
          name: name.trim(),
          assessmentType,
          startsAt: startsAt.format(timeFormat),
          endsAt: endsAt.format(timeFormat),
        });
        onClose();
      } catch (error) {
        setSaveError(
          assessmentErrorMessage(error, 'Unable to save the assessment slot. Try again.')
        );
      }
    },
  });
  const busy = formik.isSubmitting;
  const guard = useAdmissionDraftGuard({ dirty: formik.dirty, busy, reset: formik.resetForm });
  const close = () => guard.requestNavigation(onClose);
  const validation = (key: keyof SlotFormValues) => {
    const helperText = formik.touched[key] ? formik.errors[key] : undefined;
    return { error: Boolean(helperText), helperText };
  };

  return (
    <>
      <CustomDialog
        open
        title={slot ? 'Edit Assessment Slot' : 'Create Assessment Slot'}
        titleInfo="Define the time window that staff can reuse when assigning this slot."
        handleClose={close}
        guardUnsavedChanges={false}
        disableClose={busy}
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            formik.handleSubmit();
          },
        }}
      >
        <DialogScrollContent>
          <FormSectionCard title={sectionTitle} icon={sectionIcon}>
            {saveError && (
              <StudentFeedback notificationKey="STU-1061" severity="error">
                {saveError}
              </StudentFeedback>
            )}
            <ShakingTextField error={validation('name').error}>
              <TextField
                label="Slot name"
                required
                fullWidth
                size="small"
                disabled={busy}
                {...formik.getFieldProps('name')}
                {...validation('name')}
              />
            </ShakingTextField>
            <CustomSelect
              label="Assessment type"
              required
              fullWidth
              size="small"
              options={slotTypeOptions}
              value={formik.values.assessmentType}
              onChange={(value) => formik.setFieldValue('assessmentType', value)}
              disabled={busy}
              {...validation('assessmentType')}
            />
            <Grid container spacing={1}>
              {timeFields.map(({ name, label }) => (
                <Grid key={name} size={{ xs: 12, sm: 6 }}>
                  <ShakingTextField error={validation(name).error}>
                    <TimePicker
                      label={label}
                      format="hh:mm A"
                      value={formik.values[name]}
                      onChange={(value) => formik.setFieldValue(name, value)}
                      disabled={busy}
                      slotProps={{
                        textField: {
                          size: 'small',
                          fullWidth: true,
                          required: true,
                          name,
                          onBlur: formik.handleBlur(name),
                          ...validation(name),
                        },
                      }}
                    />
                  </ShakingTextField>
                </Grid>
              ))}
            </Grid>
          </FormSectionCard>
        </DialogScrollContent>
        <DialogActions sx={footerSx}>
          <Button
            size="small"
            variant="outlined"
            onClick={close}
            disabled={busy}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
          >
            Cancel
          </Button>
          <LoadingButton
            size="small"
            variant="contained"
            color="inherit"
            type="submit"
            loading={busy}
            startIcon={<Iconify icon={GlobalIcons.submit} />}
          >
            Save
          </LoadingButton>
        </DialogActions>
      </CustomDialog>
      {guard.confirmation}
    </>
  );
}
