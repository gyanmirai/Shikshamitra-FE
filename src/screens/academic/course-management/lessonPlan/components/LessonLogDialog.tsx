import type { LessonLogPeriod, LessonLogDetails } from 'src/redux/academicAPI/CurriculumManagementApi/LessonPlanApi/lesson-log-api';

import * as Yup from 'yup';
import { useId } from 'react';
import { useFormik } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatDateOnly } from 'src/utils/date-only';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { useUnsavedNavigation } from 'src/hooks/use-unsaved-navigation';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Alert, Radio, Button, FormLabel, TextField, RadioGroup, Typography, FormControl,
  DialogActions, FormControlLabel,
} from '@mui/material';

import { periodTime, periodLabel, periodClassName } from '../lessonLogPeriodDisplay';

const initialValues = { classConducted: true, topicCovered: '', missedReason: '', notes: '' };
const maxDetailLength = 256;
const maxNotesLength = 2048;
const validationSchema = Yup.object({
  classConducted: Yup.boolean().required(),
  topicCovered: Yup.string().trim().when('classConducted', {
    is: true,
    then: (schema) => schema.required('Enter the topic covered.').max(maxDetailLength, 'Use 256 characters or fewer.'),
  }),
  missedReason: Yup.string().trim().when('classConducted', {
    is: false,
    then: (schema) => schema.required('Enter the reason the class was missed.').max(maxDetailLength, 'Use 256 characters or fewer.'),
  }),
  notes: Yup.string().trim().max(maxNotesLength, 'Use 2,048 characters or fewer.'),
});

type Props = {
  period: LessonLogPeriod;
  onClose: () => void;
  onSave: (details: LessonLogDetails) => Promise<string | undefined>;
  navigate?: (href: string) => void;
};

export function LessonLogDialog({ period, onClose, onSave, navigate }: Props) {
  const id = useId();
  const form = useFormik({
    initialValues,
    validationSchema,
    onSubmit: async (values, helpers) => {
      helpers.setStatus(undefined);
      const message = await onSave({
        classConducted: values.classConducted,
        topicCovered: values.classConducted ? values.topicCovered.trim() : null,
        missedReason: values.classConducted ? null : values.missedReason.trim(),
        notes: values.notes.trim() || null,
      });
      if (message) helpers.setStatus(message);
    },
  });
  const { requestNavigation, confirmation } = useUnsavedNavigation(form.dirty, {
    blockNavigation: form.isSubmitting,
    guardContextChanges: true,
    push: navigate,
    onNavigationApproved: onClose,
  });
  const field = form.values.classConducted ? 'topicCovered' : 'missedReason';
  const detailError = form.touched[field] ? form.errors[field] : undefined;
  const notesError = form.touched.notes ? form.errors.notes : undefined;

  return (
    <>
      <CustomDialog
        open
        title="Log Lesson"
        titleInfo="Record whether this class took place and what happened during the period."
        handleClose={() => requestNavigation(() => {})}
        disableClose={form.isSubmitting}
        guardUnsavedChanges={false}
        formProps={{
          noValidate: true,
          onSubmit: (event) => {
            event.preventDefault();
            event.stopPropagation();
            form.handleSubmit();
          },
        }}
      >
        <DialogScrollContent>
          <FormSectionCard
            icon={GlobalIcons.notebook}
            title="Period Details"
            descriptionTooltip="The date and class come from your timetable."
          >
            <Typography variant="body2">
              {period.subjectName || 'Assigned subject'} · {periodClassName(period)}
              <br />
              {formatDateOnly(period.key.date, 'D MMM YYYY')} · {periodLabel(period)} · {periodTime(period)}
            </Typography>
            {form.status && <Alert severity="error">{form.status}</Alert>}
            <FormControl component="fieldset" disabled={form.isSubmitting}>
              <FormLabel component="legend" id={`${id}-conducted`}>Was the class conducted?</FormLabel>
              <RadioGroup
                row
                aria-labelledby={`${id}-conducted`}
                name="classConducted"
                value={String(form.values.classConducted)}
                onChange={(_, value) => form.setFieldValue('classConducted', value === 'true')}
              >
                <FormControlLabel value="true" control={<Radio size="small" />} label="Yes" />
                <FormControlLabel value="false" control={<Radio size="small" />} label="No" />
              </RadioGroup>
            </FormControl>
            <ShakingTextField error={Boolean(detailError)}>
              <TextField
                key={field}
                {...form.getFieldProps(field)}
                id={`${id}-${field}`}
                label={form.values.classConducted ? 'Topic covered' : 'Reason class was missed'}
                required size="small" fullWidth multiline minRows={2}
                disabled={form.isSubmitting}
                error={Boolean(detailError)}
                helperText={detailError}
                slotProps={{ htmlInput: { maxLength: maxDetailLength }, formHelperText: { role: 'status' } }}
              />
            </ShakingTextField>
            <TextField
              {...form.getFieldProps('notes')}
              id={`${id}-notes`}
              label="Notes"
              size="small" fullWidth multiline minRows={2}
              disabled={form.isSubmitting}
              error={Boolean(notesError)}
              helperText={notesError}
              slotProps={{ htmlInput: { maxLength: maxNotesLength }, formHelperText: { role: 'status' } }}
            />
          </FormSectionCard>
        </DialogScrollContent>
        <DialogActions>
          <Button
            variant="outlined" color="inherit" disabled={form.isSubmitting}
            startIcon={<Iconify icon={GlobalIcons.cancel} />}
            onClick={() => requestNavigation(() => {})}
          >
            Cancel
          </Button>
          <Button type="submit" variant="contained" color="inherit" loading={form.isSubmitting} startIcon={<Iconify icon={GlobalIcons.submit} />}>
            Submit
          </Button>
        </DialogActions>
      </CustomDialog>
      {confirmation}
    </>
  );
}
