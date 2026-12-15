import React, { memo } from 'react';
import { Grid } from '@mui/material';
import { useFormikContext } from 'formik';
import { GlobalIcons } from 'src/utils/icons';
import { DateTimePicker } from '@mui/x-date-pickers';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';

import {
  ANNOUNCEMENT_TIME_ZONE,
  getAnnouncementDueMinimum,
  getAnnouncementAcademicYearBounds,
} from '../../announcementDateTime';

import type { ISchoolWiseAnnouncementFormValues } from '../../type';
import type { AnnouncementAcademicYearDates } from '../../announcementDateTime';

const SchedulingSection = ({ academicYear }: { academicYear?: AnnouncementAcademicYearDates }) => {
  const { values, errors, touched, setFieldValue, setFieldTouched } =
    useFormikContext<ISchoolWiseAnnouncementFormValues>();
  const bounds = getAnnouncementAcademicYearBounds(academicYear);
  const dueMin = getAnnouncementDueMinimum(bounds, values.startDate);
  const noDueMinute = Boolean(bounds && dueMin?.isAfter(bounds.end));
  const rangeHelp = bounds
    ? `School time (IST) · ${bounds.start.format('DD/MM/YYYY')} to ${bounds.end.format('DD/MM/YYYY')}`
    : 'Select an academic year with configured dates.';

  return (
    <FormSectionCard
      title="Timing"
      icon={GlobalIcons.calendar}
      descriptionTooltip="Both times use school time (IST)."
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          <ShakingTextField error={Boolean(touched.startDate && errors.startDate)}>
            <DateTimePicker
              label="Publish date and time"
              format="DD/MM/YYYY HH:mm"
              timezone={ANNOUNCEMENT_TIME_ZONE}
              ampm={false}
              minDate={bounds?.start}
              maxDate={bounds?.end}
              minDateTime={bounds?.start}
              maxDateTime={bounds?.end}
              disabled={!bounds}
              value={values.startDate}
              onChange={(value) => {
                setFieldTouched('startDate', true, false);
                if (values.endDate) setFieldTouched('endDate', true, false);
                setFieldValue('startDate', value);
              }}
              slotProps={{
                textField: {
                  fullWidth: true,
                  size: 'small',
                  onBlur: () => setFieldTouched('startDate', true),
                  error: Boolean(touched.startDate && errors.startDate),
                  helperText:
                    touched.startDate && errors.startDate ? String(errors.startDate) : rangeHelp,
                },
              }}
            />
          </ShakingTextField>
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <ShakingTextField error={Boolean(touched.endDate && errors.endDate)}>
            <DateTimePicker
              label="Due date and time"
              format="DD/MM/YYYY HH:mm"
              timezone={ANNOUNCEMENT_TIME_ZONE}
              ampm={false}
              timeSteps={{ minutes: 1 }}
              minDate={bounds?.start}
              maxDate={bounds?.end}
              minDateTime={noDueMinute ? bounds?.start : dueMin}
              maxDateTime={bounds?.end}
              disabled={!bounds || noDueMinute}
              value={values.endDate}
              onChange={(value) => {
                setFieldTouched('endDate', true, false);
                setFieldValue('endDate', value);
              }}
              slotProps={{
                textField: {
                  fullWidth: true,
                  size: 'small',
                  onBlur: () => setFieldTouched('endDate', true),
                  error: Boolean(touched.endDate && errors.endDate),
                  helperText:
                    touched.endDate && errors.endDate
                      ? String(errors.endDate)
                      : noDueMinute
                        ? 'Choose an earlier publish time to set a due time.'
                        : bounds
                          ? 'The due time must be after the publish time and within the academic year.'
                          : rangeHelp,
                },
              }}
            />
          </ShakingTextField>
        </Grid>
      </Grid>
    </FormSectionCard>
  );
};

export default memo(SchedulingSection);
