import CustomSelect from 'src/components/custom-select';
import ReportCheckboxSelect from 'src/components/common-report/ReportCheckboxSelect';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import ShakingTextField from 'src/components/shaking-text-field';
import { skeletonReducedMotionSx } from 'src/theme/styles/skeleton';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import { reportFieldMotion } from 'src/components/common-report/report-selection-motion';
import { Grid, Skeleton, Checkbox, TextField, FormHelperText, FormControlLabel } from '@mui/material';

import RecordsStudentPicker from '../../records/records-student-picker';
import { reportAdmissionTrackLabels } from '../utils/compliance-report-model';
import { birthdayDateShortcuts } from '../../records/student-birthday-filters';
import { isDemographicReport, studentListScopeChoices } from '../utils/student-list-report-model';

import type { useScopedStudentReportForm } from '../hooks/use-scoped-student-report-form';

type Props = {
  editor: ReturnType<typeof useScopedStudentReportForm>;
};

const allReportFilterValue = '__all__';

const scopeFields = [
  {
    key: 'boardId',
    multi: 'boardIds',
    label: 'Board',
    all: 'All available boards',
    options: 'boards',
  },
  {
    key: 'mediumId',
    multi: 'mediumIds',
    label: 'Medium',
    all: 'All available mediums',
    options: 'mediums',
  },
  {
    key: 'standardId',
    multi: 'standardIds',
    label: 'Class',
    all: 'All available classes',
    options: 'standards',
  },
  {
    key: 'divisionId',
    multi: 'divisionIds',
    label: 'Division',
    all: 'All available divisions',
    options: 'divisions',
  },
] as const;

function scopeChoiceLabels(editor: Props['editor'], field: (typeof scopeFields)[number]) {
  const index = scopeFields.findIndex((item) => item.key === field.key);
  return studentListScopeChoices(
    editor[field.options],
    scopeFields
      .slice(0, index)
      .reverse()
      .map((level) => editor[level.options])
  );
}

export default function StudentReportScopeFields({ editor }: Props) {
  const loading =
    editor.options.isFetching && !editor.options.currentData && !editor.options.isError;
  return (
    <Grid
      container
      spacing={2}
      aria-busy={editor.options.isFetching}
      sx={[skeletonReducedMotionSx, !loading && reportFieldMotion]}
    >
      {scopeFields.map((field) => {
        const value = editor.form.values[field.key];
        const options = editor.enhanced
          ? scopeChoiceLabels(editor, field)
          : editor[field.options].map((item) => ({ value: item.id, label: item.name }));
        const selected = editor.form.values.listFilters[field.multi] ?? [];
        const unavailable = Boolean(value && !options.some((item) => item.value === value));
        const invalid = editor.scopeReady && unavailable;
        return (
          <Grid key={field.key} size={{ xs: 12, sm: 6 }}>
            {loading ? (
              <Skeleton variant="rounded" height={40} />
            ) : editor.enhanced ? (
              <ReportCheckboxSelect
                name={field.multi}
                label={field.label}
                options={options}
                selected={selected}
                disabled={!editor.scopeReady || editor.form.isSubmitting || editor.isQueueing}
                error={
                  editor.scopeReady &&
                  selected.some((id) => !options.some((option) => option.value === id))
                }
                onChange={(next) => editor.changeListFilter(field.multi, next)}
              />
            ) : (
              <ShakingTextField error={invalid}>
                <CustomSelect
                  fullWidth
                  size="small"
                  name={field.key}
                  label={field.label}
                  value={value || allReportFilterValue}
                  options={[
                    { value: allReportFilterValue, label: field.all },
                    ...(unavailable ? [{ value, label: 'Unavailable selection' }] : []),
                    ...options,
                  ]}
                  disabledValues={unavailable ? [value] : []}
                  disabled={!editor.scopeReady || editor.form.isSubmitting || editor.isQueueing}
                  error={invalid}
                  onChange={(next) =>
                    editor.change(field.key, next === allReportFilterValue ? '' : String(next))
                  }
                />
              </ShakingTextField>
            )}
          </Grid>
        );
      })}
    </Grid>
  );
}

export function StudentReportFilterFields({ editor }: Props) {
  const disabled =
    !editor.scopeReady || !editor.validScope || editor.form.isSubmitting || editor.isQueueing;
  const ageError =
    (editor.form.touched.ageAsOf || editor.form.submitCount > 0) && editor.form.errors.ageAsOf;
  const rangeField = editor.showBirthdayDates ? 'birthdayDates' : 'admissionDates';
  const rangeError =
    (editor.form.submitCount > 0 || editor.form.values[rangeField].some(Boolean)) &&
    editor.form.errors[rangeField];
  const studentError = editor.form.submitCount > 0 && editor.form.errors.studentId;
  const exitFields = [
    {
      key: 'exitFrom',
      label: 'Exit from',
      helperText: 'Defaults to the start of the academic year.',
    },
    { key: 'exitTo', label: 'Exit to', helperText: 'Defaults to the end of the academic year.' },
  ] as const;
  const dateFields = editor.showExitDates ? exitFields : editor.showUdiseDates ? [
    { key: 'udiseExportFrom', label: 'Last UDISE export from', helperText: 'Optional start date.' },
    { key: 'udiseExportTo', label: 'Last UDISE export to', helperText: 'Optional end date, inclusive.' },
  ] as const : [];
  return (
    <Grid container spacing={2} sx={[reportFieldMotion, { '--report-field-delay': '160ms' }]}>
      {editor.showStudent && editor.canRead && editor.year?.id && (
        <Grid size={{ xs: 12 }}>
          <ShakingTextField error={Boolean(studentError)}>
            <RecordsStudentPicker
              key={scopeFields
                .map(({ key, multi }) =>
                  editor.enhanced
                    ? JSON.stringify(editor.form.values.listFilters[multi] ?? [])
                    : editor.form.values[key]
                )
                .join(':')}
              size="small"
              required
              searchOnly
              requireEnrollment
              toastRecovery
              disabled={disabled}
              selectedId={editor.form.values.studentId}
              academicYearId={editor.year.id}
              placementScope={
                editor.enhanced
                  ? {
                      boardIds: editor.form.values.listFilters.boardIds,
                      mediumIds: editor.form.values.listFilters.mediumIds,
                      standardIds: editor.form.values.listFilters.standardIds,
                      divisionIds: editor.form.values.listFilters.divisionIds,
                    }
                  : {
                      boardId: editor.form.values.boardId || undefined,
                      mediumId: editor.form.values.mediumId || undefined,
                      standardId: editor.form.values.standardId || undefined,
                      divisionId: editor.form.values.divisionId || undefined,
                    }
              }
              error={Boolean(studentError)}
              helperText={
                studentError || 'Search for one student within the selected academic scope.'
              }
              onSearchInput={() => {
                if (editor.form.values.studentId) editor.form.setFieldValue('studentId', '');
                editor.setRequest(null);
              }}
              onSelect={(student) => {
                editor.form.setFieldValue('studentId', student?.studentId ?? '');
                editor.setRequest(null);
              }}
            />
          </ShakingTextField>
        </Grid>
      )}
      {editor.enhanced &&
        editor.listReportFilters.map(({ field, label, choices: options }) => (
          <Grid key={field} size={{ xs: 12, sm: 6 }}>
            <ReportCheckboxSelect
              name={field}
              label={label}
              options={options}
              selected={editor.form.values.listFilters[field] ?? []}
              disabled={disabled}
              helperText={
                editor.reportType === 'AddressLabels' && field === 'addressAvailability'
                  ? 'All includes printable labels. Select Missing Address to audit unavailable addresses.'
                  : undefined
              }
              onChange={(next) => editor.changeListFilter(field, next)}
            />
          </Grid>
        ))}
      {editor.reportType === 'DivisionStrength' && (
        <Grid size={{ xs: 12 }}>
          <FormControlLabel
            label="Include empty divisions"
            control={<Checkbox checked={editor.form.values.listFilters.includeEmptyDivisions !== false} disabled={disabled}
              onChange={(_, checked) => {
                editor.form.setFieldValue('listFilters.includeEmptyDivisions', checked);
                editor.setRequest(null);
              }} />}
          />
        </Grid>
      )}
      {isDemographicReport(editor.reportType) && (
        <Grid size={{ xs: 12 }}>
          <FormControlLabel
            label="Show Class & Division Breakdown"
            control={
              <Checkbox
                checked={editor.form.values.listFilters.showClassDivisionBreakdown === true}
                disabled={disabled}
                onChange={(_, checked) => {
                  editor.form.setFieldValue('listFilters.showClassDivisionBreakdown', checked);
                  editor.setRequest(null);
                }}
              />
            }
          />
          <FormHelperText>
            Percentages use each class and division when selected, or the overall matching students.
          </FormHelperText>
        </Grid>
      )}
      {editor.showAgeRange && (['minimumAge', 'maximumAge'] as const).map((field) => {
        const error = editor.form.errors.listFilters?.[field];
        return (
          <Grid key={field} size={{ xs: 12, sm: 6 }}>
            <TextField
              fullWidth size="small" type="number"
              label={field === 'minimumAge' ? 'Minimum age (years)' : 'Maximum age (years)'}
              value={editor.form.values.listFilters[field] ?? ''}
              disabled={disabled}
              error={Boolean(error)} helperText={error || 'All ages when left blank.'}
              slotProps={{ htmlInput: { min: 0, max: 150, step: 1 } }}
              onChange={(event) => {
                editor.form.setFieldValue(`listFilters.${field}`, event.target.value === '' ? undefined : Number(event.target.value));
                editor.setRequest(null);
              }}
            />
          </Grid>
        );
      })}
      {editor.showAdmissionTrack && (
        <Grid size={{ xs: 12, sm: 6 }}>
          <CustomSelect
            fullWidth
            size="small"
            label="Admission category"
            name="admissionTrack"
            value={editor.form.values.admissionTrack || allReportFilterValue}
            disabled={disabled}
            options={[
              { value: allReportFilterValue, label: 'All categories' },
              ...Object.entries(reportAdmissionTrackLabels).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
            onChange={(value) => {
              editor.form.setFieldValue(
                'admissionTrack',
                value === allReportFilterValue ? '' : value
              );
              editor.setRequest(null);
            }}
          />
        </Grid>
      )}
      {editor.showAgeAsOf && (
        <Grid size={{ xs: 12, sm: 6 }}>
          <ShakingTextField error={Boolean(ageError)}>
            <DatePicker
              label="Age as of"
              format="DD-MM-YYYY"
              value={editor.form.values.ageAsOf}
              disabled={disabled}
              readOnly={editor.showBirthdayDates}
              onChange={(value) => {
                editor.form.setFieldValue('ageAsOf', value);
                editor.setRequest(null);
              }}
              slotProps={{
                textField: {
                  name: 'ageAsOf',
                  required: true,
                  size: 'small',
                  fullWidth: true,
                  error: Boolean(ageError),
                  helperText: ageError || (editor.showBirthdayDates || editor.reportType === 'AgeStudentList' ? 'Age in years, months and days on this date.' : undefined),
                  onBlur: () => editor.form.setFieldTouched('ageAsOf'),
                },
              }}
            />
          </ShakingTextField>
        </Grid>
      )}
      {(editor.showBirthdayDates || editor.showAdmissionDates) && (
        <Grid size={{ xs: 12, sm: 6 }}>
          <ShakingTextField error={Boolean(rangeError)}>
            <CustomDateRangePicker
              label={editor.showBirthdayDates ? 'Birthday dates' : 'Activation dates'}
              name={rangeField}
              required
              dateFormat="DD-MM-YYYY"
              value={editor.form.values[rangeField]}
              showShortcuts={editor.showBirthdayDates}
              referenceDate={editor.showBirthdayDates ? editor.schoolDate : undefined}
              shortcuts={editor.showBirthdayDates ? birthdayDateShortcuts(editor.schoolDate) : undefined}
              disabled={disabled}
              error={Boolean(rangeError)}
              helperText={
                typeof rangeError === 'string'
                  ? rangeError
                  : editor.showBirthdayDates
                    ? 'Choose up to 366 days, including both dates.'
                    : 'Includes both dates.'
              }
              onChange={(value) => {
                editor.form.setFieldValue(rangeField, value);
                editor.setRequest(null);
              }}
            />
          </ShakingTextField>
        </Grid>
      )}
      {dateFields.map(({ key, label, helperText }) => {
          const error =
            (editor.form.touched[key] || editor.form.submitCount > 0) && editor.form.errors[key];
          return (
            <Grid key={key} size={{ xs: 12, sm: 6 }}>
              <ShakingTextField error={Boolean(error)}>
                <DatePicker
                  label={label}
                  format="DD-MM-YYYY"
                  value={editor.form.values[key]}
                  disabled={disabled}
                  onChange={(value) => {
                    editor.form.setFieldValue(key, value);
                    editor.setRequest(null);
                  }}
                  slotProps={{
                    textField: {
                      name: key,
                      size: 'small',
                      fullWidth: true,
                      error: Boolean(error),
                      helperText: error || helperText,
                      onBlur: () => editor.form.setFieldTouched(key),
                    },
                    field: { clearable: true },
                  }}
                />
              </ShakingTextField>
            </Grid>
          );
        })}
    </Grid>
  );
}
