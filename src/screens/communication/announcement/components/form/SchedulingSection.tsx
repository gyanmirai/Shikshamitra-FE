import { Grid } from '@mui/material';
import { useFormikContext } from 'formik';
import React, { memo, useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { formatStr } from 'src/utils/format-time';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { DateTimePicker, renderTimeViewClock } from '@mui/x-date-pickers';

import { AnnouncementFieldSkeleton } from '../AnnouncementSkeletons';
import {
  ANNOUNCEMENT_TIME_ZONE,
  getAnnouncementDueMinimum,
  getAnnouncementCurrentMinute,
  getAnnouncementAcademicYearBounds,
} from '../../announcementDateTime';

import type { ISchoolWiseAnnouncementFormValues } from '../../type';
import type { AnnouncementAcademicYearDates } from '../../announcementDateTime';

const timeViewRenderers = { hours: renderTimeViewClock, minutes: renderTimeViewClock };

const SchedulingSection = ({
  academicYear,
  isAcademicYearLoading,
}: {
  academicYear?: AnnouncementAcademicYearDates;
  isAcademicYearLoading?: boolean;
}) => {
  const { values, errors, touched, setFieldValue, setFieldTouched } =
    useFormikContext<ISchoolWiseAnnouncementFormValues>();
  const [currentMinute, setCurrentMinute] = useState(getAnnouncementCurrentMinute);
  useEffect(() => {
    let timer: number;
    const refresh = () => {
      setCurrentMinute(getAnnouncementCurrentMinute());
      timer = window.setTimeout(refresh, 60_000 - (Date.now() % 60_000));
    };
    refresh();
    return () => window.clearTimeout(timer);
  }, []);

  const yearBounds = getAnnouncementAcademicYearBounds(academicYear);
  const start = yearBounds?.start.isAfter(currentMinute) ? yearBounds.start : currentMinute;
  const bounds =
    yearBounds && !start.isAfter(yearBounds.end) ? { start, end: yearBounds.end } : undefined;
  const nextMinute = currentMinute.add(1, 'minute');
  const publishDueMin = getAnnouncementDueMinimum(bounds, values.startDate);
  const dueMin = publishDueMin?.isBefore(nextMinute) ? nextMinute : publishDueMin;
  const noDueMinute = Boolean(bounds && dueMin?.isAfter(bounds.end));

  return (
    <FormSectionCard
      title="Timing"
      icon={GlobalIcons.calendar}
      descriptionTooltip="Choose when the announcement is delivered and when it is due."
    >
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6 }}>
          {isAcademicYearLoading ? (
            <AnnouncementFieldSkeleton label="Loading publish date options" />
          ) : (
            <ShakingTextField error={Boolean(touched.startDate && errors.startDate)}>
              <DateTimePicker
                label="Publish date and time"
                name="startDate"
                format={formatStr.split.dateTime}
                timezone={ANNOUNCEMENT_TIME_ZONE}
                ampm
                viewRenderers={timeViewRenderers}
                minDate={bounds?.start}
                maxDate={bounds?.end}
                minDateTime={bounds?.start}
                maxDateTime={bounds?.end}
                disabled={!bounds}
                value={values.startDate}
                onOpen={() => setCurrentMinute(getAnnouncementCurrentMinute())}
                onChange={(value) => {
                  setFieldTouched('startDate', true, false);
                  if (values.endDate) setFieldTouched('endDate', true, false);
                  setFieldValue('startDate', value?.startOf('minute') ?? null);
                }}
                slotProps={{
                  popper: { placement: 'top-start' },
                  textField: {
                    required: true,
                    fullWidth: true,
                    size: 'small',
                    onBlur: () => setFieldTouched('startDate', true),
                    error: Boolean(touched.startDate && errors.startDate),
                    helperText: touched.startDate && errors.startDate,
                  },
                }}
              />
            </ShakingTextField>
          )}
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          {isAcademicYearLoading ? (
            <AnnouncementFieldSkeleton label="Loading due date options" />
          ) : (
            <ShakingTextField error={Boolean(touched.endDate && errors.endDate)}>
              <DateTimePicker
                label="Due date and time"
                name="endDate"
                format={formatStr.split.dateTime}
                timezone={ANNOUNCEMENT_TIME_ZONE}
                ampm
                viewRenderers={timeViewRenderers}
                minDate={bounds?.start}
                maxDate={bounds?.end}
                minDateTime={noDueMinute ? bounds?.start : dueMin}
                maxDateTime={bounds?.end}
                disabled={!bounds || noDueMinute}
                value={values.endDate}
                onOpen={() => setCurrentMinute(getAnnouncementCurrentMinute())}
                onChange={(value) => {
                  setFieldTouched('endDate', true, false);
                  setFieldValue('endDate', value?.startOf('minute') ?? null);
                }}
                slotProps={{
                  popper: { placement: 'top-start' },
                  textField: {
                    required: true,
                    fullWidth: true,
                    size: 'small',
                    onBlur: () => setFieldTouched('endDate', true),
                    error: Boolean(touched.endDate && errors.endDate),
                    helperText:
                      (touched.endDate && errors.endDate) ||
                      (noDueMinute
                        ? 'Choose an earlier publish time to set a due time.'
                        : undefined),
                  },
                }}
              />
            </ShakingTextField>
          )}
        </Grid>
      </Grid>
    </FormSectionCard>
  );
};

export default memo(SchedulingSection);
