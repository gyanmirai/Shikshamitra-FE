import type { RootState } from 'src/redux/store';
import type { Medium, AcademicYear } from 'src/types/school';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import CustomSelect from 'src/components/custom-select';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { Card, Alert, Stack, Typography } from '@mui/material';

import { DailyTimetableResults } from './DailyTimetableResults';

import type { DailyTimetableView } from './daily-timetable-model';

const dateFormat = 'YYYY-MM-DD';
const schoolDateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' });
const allClasses = { id: 'all', name: 'All classes' };

type Props = {
  view: DailyTimetableView;
  dateParam: string | null;
  standardParam: string | null;
  onDateChange: (date: string) => void;
  onStandardChange: (standardId: string | null) => void;
};

export function DailyTimetablePanel({
  view,
  dateParam,
  standardParam,
  onDateChange,
  onStandardChange,
}: Props) {
  const currentYear: Partial<AcademicYear> = useSelector(
    (state: RootState) => state.globalState.currentYear
  );
  const currentMedium: Partial<Medium> = useSelector(
    (state: RootState) => state.globalState.currentMedium
  );
  const { user, sessionContext, initializationVersion } = useSelector(
    (state: RootState) => state.auth
  );
  const academicYearId = currentYear?.id;
  const academicMediumId = currentMedium?.id;

  if (!academicYearId || !academicMediumId) {
    return (
      <Alert severity="info">Select an academic year and medium to view the daily timetable.</Alert>
    );
  }

  const minDate = currentYear.startDate ? dayjs(currentYear.startDate.slice(0, 10)) : undefined;
  const maxDate = currentYear.endDate ? dayjs(currentYear.endDate.slice(0, 10)) : undefined;
  const today = dayjs(schoolDateFormatter.format(new Date()));
  const defaultDate =
    minDate && today.isBefore(minDate, 'day')
      ? minDate
      : maxDate && today.isAfter(maxDate, 'day')
        ? maxDate
        : today;
  const selectedDate = dateParam ? dayjs(dateParam) : defaultDate;
  const validDate =
    selectedDate.isValid() &&
    (!dateParam || selectedDate.format(dateFormat) === dateParam) &&
    (!minDate || !selectedDate.isBefore(minDate, 'day')) &&
    (!maxDate || !selectedDate.isAfter(maxDate, 'day'));

  const standards =
    currentMedium.educationMediumStages?.flatMap((stage) => stage.standards ?? []) ?? [];
  const standardId = standards.find((standard) => standard.id === standardParam)?.id;
  const tenantId = sessionContext?.tenantId;
  const userId = user?.sub;

  return (
    <Card sx={{ display: 'flex', flexDirection: 'column', flex: { md: 1 }, minHeight: 0, minWidth: 0 }}>
      <Stack
        direction="row"
        useFlexGap
        flexWrap="wrap"
        spacing={1.5}
        justifyContent="space-between"
        alignItems="center"
        sx={{ flexShrink: 0, px: { xs: 1.5, sm: 2 }, py: 1.5, borderBottom: 1, borderColor: 'divider' }}
      >
        <Stack spacing={0.25}>
          <Typography component="h2" variant="subtitle1">Daily Timetable</Typography>
          <Typography variant="caption" color="text.secondary">School time</Typography>
        </Stack>
        <Stack direction="row" useFlexGap flexWrap="wrap" spacing={1} sx={{ width: { xs: '100%', sm: 'auto' } }}>
          <DatePicker
            label="Date"
            format="DD/MM/YYYY"
            value={validDate ? selectedDate : null}
            minDate={minDate}
            maxDate={maxDate}
            onChange={(next, context) => {
              if (next?.isValid() && !context.validationError)
                onDateChange(next.format(dateFormat));
            }}
            slotProps={{
              textField: {
                size: 'small',
                error: !validDate,
                sx: { flex: { xs: '1 1 148px', sm: '0 0 168px' }, width: { sm: 168 } },
              },
            }}
          />
          <CustomSelect
            label="Class"
            name="class"
            size="small"
            options={[allClasses, ...standards]}
            labelKey="name"
            valueKey="id"
            value={standardId ?? allClasses.id}
            formControlProps={{ sx: { flex: { xs: '1 1 144px', sm: '0 0 188px' }, width: { sm: 188 } } }}
            onChange={(value) => onStandardChange(value === allClasses.id ? null : String(value))}
          />
        </Stack>
      </Stack>
      <Stack sx={{ flex: 1, minHeight: 0, minWidth: 0, p: { xs: 1.5, sm: 2 } }}>
        {validDate ? (
          <DailyTimetableResults
            view={view}
            scope={{
              date: selectedDate.format(dateFormat),
              academicYearId,
              academicMediumId,
              standardId,
              accessKey: `${tenantId ?? ''}:${userId ?? ''}:${initializationVersion}`,
              sessionOwner: tenantId && userId ? `${tenantId}:${userId}` : undefined,
            }}
          />
        ) : (
          <Alert severity="info">Choose a date within the selected academic year.</Alert>
        )}
      </Stack>
    </Card>
  );
}
