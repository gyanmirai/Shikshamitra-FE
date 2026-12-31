import type { RootState } from 'src/redux/store';

import dayjs from 'dayjs';
import { memo } from 'react';
import { varAlpha } from 'src/theme/styles';
import CustomTooltip from 'src/components/custom-tooltip';
import ShakingTextField from 'src/components/shaking-text-field';
import { TimePicker, renderTimeViewClock } from '@mui/x-date-pickers';
import { AcademicDatePicker as DatePicker } from 'src/components/academic-date-picker';
import {
  Box,
  Chip,
  Stack,
  TableRow,
  TableCell,
  TableHead,
  TextField,
  Typography,
  Autocomplete,
} from '@mui/material';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function DurationCell({
  startTime,
  endTime,
}: {
  startTime?: dayjs.Dayjs | null;
  endTime?: dayjs.Dayjs | null;
}) {
  if (!startTime || !endTime) {
    return (
      <Typography variant="caption" color="text.disabled" sx={{ fontStyle: 'italic' }}>
        &mdash;
      </Typography>
    );
  }
  const start = dayjs(startTime);
  const end = dayjs(endTime);
  const dummyDate = dayjs('2000-01-01');
  const dStart = dummyDate.hour(start.hour()).minute(start.minute()).second(0).millisecond(0);
  const dEnd = dummyDate.hour(end.hour()).minute(end.minute()).second(0).millisecond(0);
  const diffMins = dEnd.diff(dStart, 'minute');
  if (diffMins <= 0) {
    return (
      <Chip
        label="Invalid"
        size="small"
        color="error"
        variant="soft"
        sx={{ fontSize: '0.68rem', height: 20 }}
      />
    );
  }
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  const label = hrs > 0 ? `${hrs}h${mins > 0 ? ` ${mins}m` : ''}` : `${mins}m`;
  return (
    <Chip
      label={label}
      size="small"
      color="info"
      variant="soft"
      sx={{ fontSize: '0.68rem', height: 22, fontWeight: 600 }}
    />
  );
}

const HELPER_TEXT_PROPS = {
  sx: { margin: 0, position: 'static' as const, whiteSpace: 'normal' as const },
};

const LABEL_PROPS = { sx: { lineHeight: '1.2em' } };

const SELECTABLE_SETTING_STATUSES = new Set([0, 2, 'Active', 'SystemDefault']);

export const isSelectableSetting = (item: { status?: string | number }) =>
  item?.status == null || SELECTABLE_SETTING_STATUSES.has(item.status);

// ---------------------------------------------------------------------------
// ScheduleTableHead
// ---------------------------------------------------------------------------
const COLUMNS = [
  { label: 'Subject', minWidth: 200, sticky: true },
  { label: 'Date', minWidth: 155 },
  { label: 'Start Time', minWidth: 155 },
  { label: 'End Time', minWidth: 155 },
  { label: 'Duration', minWidth: 90 },
  { label: 'Grade Scale', minWidth: 180 },
  { label: 'Total Marks', minWidth: 155 },
  { label: 'Passing Marks', minWidth: 165 },
  { label: 'Notes', minWidth: 200 },
];

export const ScheduleTableHead = memo(() => (
  <TableHead>
    <TableRow>
      {COLUMNS.map((col) => (
        <TableCell
          key={col.label}
          sx={{
            minWidth: col.minWidth,
            fontWeight: 700,
            fontSize: '0.68rem',
            letterSpacing: '0.06em',
            color: 'text.secondary',
            textTransform: 'uppercase',
            py: 1,
            px: 1.5,
            bgcolor: (theme) => varAlpha(theme.vars.palette.grey['500Channel'], 0.06),
            borderBottom: '2px solid',
            borderColor: 'divider',
            ...(col.sticky
              ? {
                  position: 'sticky',
                  left: 0,
                  zIndex: 3,
                  // Opaque background required so scrolling columns don't bleed through.
                  // background.paper adapts correctly to both light and dark mode.
                  bgcolor: 'background.paper',
                }
              : {}),
          }}
        >
          {col.label}
        </TableCell>
      ))}
    </TableRow>
  </TableHead>
));

ScheduleTableHead.displayName = 'ScheduleTableHead';

// ---------------------------------------------------------------------------
// SubjectScheduleRow
// ---------------------------------------------------------------------------
export type GradeOption = {
  id: string;
  name: string;
  totalMarks?: number | null;
  passMarks?: number | null;
  status?: number | string;
};

interface SubjectRowValues {
  subjectColor?: string;
  subjectName?: string;
  subjectCode?: string;
  examDate?: dayjs.Dayjs | null;
  startTime?: dayjs.Dayjs | null;
  endTime?: dayjs.Dayjs | null;
  gradeScalingId?: string | null;
  totalMarks?: number | string;
  passingMarks?: number | string;
  notes?: string;
  assignedStudentCount?: number;
  isExamSelectionDisabled?: boolean;
}

interface SubjectScheduleRowProps {
  namePrefix: string;
  values: SubjectRowValues;
  errors?: Record<string, string>;
  touched?: Record<string, boolean>;
  onFieldChange: (field: string, value: unknown) => Promise<unknown> | void;
  onFieldBlur: (field: string) => void;
  gradeScalings: GradeOption[];
  isGradeScalingsLoading: boolean;
  currentYear: RootState['globalState']['currentYear'];
  standardId?: string | null;
  divisionIds?: string[];
  isReadOnly?: boolean;
}

export const SubjectScheduleRow = memo(
  ({
    namePrefix,
    values,
    errors = {},
    touched = {},
    onFieldChange,
    onFieldBlur,
    gradeScalings,
    isGradeScalingsLoading,
    currentYear,
    standardId,
    divisionIds,
    isReadOnly = false,
  }: SubjectScheduleRowProps) => (
    <TableRow
      sx={{
        '& .MuiTableCell-root': {
          verticalAlign: 'top',
          py: 1,
          px: 1.5,
        },
        '&:hover': {
          bgcolor: (theme) => varAlpha(theme.vars.palette.grey['500Channel'], 0.03),
        },
        '&:last-child td': { borderBottom: 0 },
        opacity: isReadOnly ? 0.55 : 1,
        ...(isReadOnly ? { pointerEvents: 'none', userSelect: 'none' } : {}),
      }}
    >
      {/* Subject */}
      <TableCell
        sx={{
          position: 'sticky',
          left: 0,
          zIndex: 2,
          bgcolor: 'background.paper',
          minWidth: 230,
          verticalAlign: 'top',
          py: 1,
          px: 1.5,
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minHeight: 40 }}>
          <Box
            sx={{
              width: 5,
              height: 34,
              borderRadius: '3px',
              flexShrink: 0,
              bgcolor: values.subjectColor || '#9E9E9E',
            }}
          />
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography
              variant="body2"
              fontWeight={700}
              display="block"
              noWrap
              title={values.subjectName}
            >
              {values.subjectName}
            </Typography>
            <Stack
              direction="row"
              alignItems="center"
              spacing={0.75}
              flexWrap="wrap"
              useFlexGap
              sx={{ mt: 0.5 }}
            >
              {values.subjectCode && (
                <Chip
                  label={values.subjectCode}
                  size="small"
                  variant="outlined"
                  sx={{ height: 19, fontSize: '0.65rem', fontWeight: 600 }}
                />
              )}
              {typeof values.assignedStudentCount === 'number' && (
                <Chip
                  label={
                    values.assignedStudentCount === 0
                      ? 'No students'
                      : `${values.assignedStudentCount} student${values.assignedStudentCount === 1 ? '' : 's'}`
                  }
                  size="small"
                  color={values.assignedStudentCount === 0 ? 'default' : 'warning'}
                  variant="soft"
                  sx={{ height: 19, fontSize: '0.65rem', fontWeight: 600 }}
                />
              )}
            </Stack>
          </Box>
        </Stack>
      </TableCell>

      {/* Date */}
      <TableCell sx={{ minWidth: 155, py: 1, px: 1.5, verticalAlign: 'top' }}>
        <ShakingTextField error={!!(touched.examDate && errors.examDate)}>
          <DatePicker
            value={values.examDate || null}
            format="DD/MM/YYYY"
            label="Date *"
            name={`${namePrefix}.examDate`}
            onChange={async (v) => {
              await onFieldChange('examDate', v);
              onFieldBlur('examDate');
            }}
            minDate={dayjs()}
            maxDate={dayjs(currentYear?.endDate)}
            academicYearId={currentYear?.id}
            standardId={standardId}
            divisionIds={divisionIds}
            validationType="ExamSchedule"
            slotProps={{
              textField: {
                size: 'small',
                sx: { width: 145 },
                inputProps: { 'aria-required': true },
                error: !!(touched.examDate && errors.examDate),
                helperText: touched.examDate && errors.examDate ? errors.examDate : ' ',
                FormHelperTextProps: HELPER_TEXT_PROPS,
                InputLabelProps: LABEL_PROPS,
                onBlur: () => onFieldBlur('examDate'),
              },
            }}
          />
        </ShakingTextField>
      </TableCell>

      {/* Start Time */}
      <TableCell sx={{ minWidth: 155, py: 1, px: 1.5, verticalAlign: 'top' }}>
        <ShakingTextField error={!!(touched.startTime && errors.startTime)}>
          <TimePicker
            value={values.startTime || null}
            format="hh:mm a"
            label="Start time *"
            name={`${namePrefix}.startTime`}
            onChange={async (v) => {
              await onFieldChange('startTime', v);
              onFieldBlur('startTime');
            }}
            viewRenderers={{ hours: renderTimeViewClock, minutes: renderTimeViewClock }}
            slotProps={{
              textField: {
                size: 'small',
                sx: { width: 140 },
                inputProps: { 'aria-required': true },
                error: !!(touched.startTime && errors.startTime),
                helperText: touched.startTime && errors.startTime ? errors.startTime : ' ',
                FormHelperTextProps: HELPER_TEXT_PROPS,
                InputLabelProps: LABEL_PROPS,
              },
            }}
          />
        </ShakingTextField>
      </TableCell>

      {/* End Time */}
      <TableCell sx={{ minWidth: 155, py: 1, px: 1.5, verticalAlign: 'top' }}>
        <ShakingTextField error={!!(touched.endTime && errors.endTime)}>
          <TimePicker
            value={values.endTime || null}
            format="hh:mm a"
            label="End time *"
            name={`${namePrefix}.endTime`}
            onChange={async (v) => {
              await onFieldChange('endTime', v);
              onFieldBlur('endTime');
            }}
            viewRenderers={{ hours: renderTimeViewClock, minutes: renderTimeViewClock }}
            slotProps={{
              textField: {
                size: 'small',
                sx: { width: 140 },
                error: !!(touched.endTime && errors.endTime),
                inputProps: { 'aria-required': true },
                helperText: touched.endTime && errors.endTime ? errors.endTime : ' ',
                FormHelperTextProps: HELPER_TEXT_PROPS,
                InputLabelProps: LABEL_PROPS,
              },
            }}
          />
        </ShakingTextField>
      </TableCell>

      {/* Duration */}
      <TableCell sx={{ minWidth: 90, py: 1, px: 1.5, verticalAlign: 'top' }}>
        <Box sx={{ minHeight: 40, display: 'flex', alignItems: 'center' }}>
          <DurationCell startTime={values.startTime} endTime={values.endTime} />
        </Box>
      </TableCell>

      {/* Grade Scale */}
      <TableCell sx={{ minWidth: 200, py: 1, px: 1.5, verticalAlign: 'top' }}>
        <ShakingTextField error={!!(touched.gradeScalingId && errors.gradeScalingId)}>
          <CustomTooltip
            title={
              gradeScalings?.find((g) => String(g.id) === String(values.gradeScalingId))?.name ||
              'Select grade scale for this subject'
            }
            placement="top"
          >
            <Autocomplete
              size="small"
              options={gradeScalings || []}
              loading={isGradeScalingsLoading}
              value={
                gradeScalings?.find((g) => String(g.id) === String(values.gradeScalingId)) || null
              }
              getOptionLabel={(option) => option?.name || ''}
              isOptionEqualToValue={(option, value) => String(option?.id) === String(value?.id)}
              onChange={async (_event, selectedOption) => {
                const selectedId = selectedOption?.id || null;
                await onFieldChange('gradeScalingId', selectedId);
                onFieldBlur('gradeScalingId');
                if (selectedOption?.totalMarks !== undefined) {
                  await onFieldChange('totalMarks', selectedOption.totalMarks ?? '');
                  onFieldBlur('totalMarks');
                }
                if (selectedOption?.passMarks !== undefined) {
                  await onFieldChange('passingMarks', selectedOption.passMarks ?? '');
                  onFieldBlur('passingMarks');
                }
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Scale *"
                  name={`${namePrefix}.gradeScalingId`}
                  inputProps={{ ...params.inputProps, 'aria-required': true }}
                  size="small"
                  sx={{ width: 175 }}
                  error={!!(touched.gradeScalingId && errors.gradeScalingId)}
                  helperText={
                    touched.gradeScalingId && errors.gradeScalingId
                      ? errors.gradeScalingId
                      : 'Select grade scale for this subject'
                  }
                  FormHelperTextProps={{
                    sx: {
                      margin: 0,
                      position: 'static',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    },
                  }}
                  InputLabelProps={LABEL_PROPS}
                />
              )}
            />
          </CustomTooltip>
        </ShakingTextField>
      </TableCell>

      {/* Total Marks */}
      <TableCell sx={{ minWidth: 155, py: 1, px: 1.5, verticalAlign: 'top' }}>
        <ShakingTextField error={!!(touched.totalMarks && errors.totalMarks)}>
          <TextField
            value={values.totalMarks ?? ''}
            type="number"
            label="Total marks *"
            name={`${namePrefix}.totalMarks`}
            inputProps={{ 'aria-required': true }}
            size="small"
            onKeyDown={(e) => ['e', 'E', '+', '-', '.'].includes(e.key) && e.preventDefault()}
            onChange={async (e) => {
              await onFieldChange('totalMarks', e.target.value);
            }}
            onBlur={() => onFieldBlur('totalMarks')}
            error={!!(touched.totalMarks && errors.totalMarks)}
            helperText={touched.totalMarks && errors.totalMarks ? errors.totalMarks : ' '}
            FormHelperTextProps={HELPER_TEXT_PROPS}
            InputLabelProps={LABEL_PROPS}
          />
        </ShakingTextField>
      </TableCell>

      {/* Passing Marks */}
      <TableCell sx={{ minWidth: 165, py: 1, px: 1.5, verticalAlign: 'top' }}>
        {(() => {
          const totalVal = Number(values.totalMarks);
          const passingVal = Number(values.passingMarks);
          const exceedsTotal =
            !Number.isNaN(totalVal) &&
            !Number.isNaN(passingVal) &&
            totalVal > 0 &&
            passingVal > totalVal;
          const hasError = !!(touched.passingMarks && errors.passingMarks) || exceedsTotal;
          return (
            <ShakingTextField error={hasError}>
              <TextField
                value={values.passingMarks ?? ''}
                type="number"
                label="Passing marks *"
                name={`${namePrefix}.passingMarks`}
                inputProps={{ 'aria-required': true }}
                size="small"
                onKeyDown={(e) => ['e', 'E', '+', '-', '.'].includes(e.key) && e.preventDefault()}
                onChange={async (e) => {
                  await onFieldChange('passingMarks', e.target.value);
                }}
                onBlur={() => onFieldBlur('passingMarks')}
                error={hasError}
                helperText={
                  exceedsTotal
                    ? 'Exceeds total marks'
                    : touched.passingMarks && errors.passingMarks
                      ? errors.passingMarks
                      : ' '
                }
                FormHelperTextProps={HELPER_TEXT_PROPS}
                InputLabelProps={LABEL_PROPS}
              />
            </ShakingTextField>
          );
        })()}
      </TableCell>

      {/* Notes */}
      <TableCell sx={{ minWidth: 200, py: 1, px: 1.5, verticalAlign: 'top' }}>
        <ShakingTextField error={Boolean(errors.notes || (touched.notes && errors.notes))}>
          <TextField
            value={values.notes ?? ''}
            multiline
            rows={1}
            label="Notes"
            name={`${namePrefix}.notes`}
            size="small"
            onChange={async (e) => {
              await onFieldChange('notes', e.target.value);
            }}
            onBlur={() => onFieldBlur('notes')}
            error={Boolean(errors.notes || (touched.notes && errors.notes))}
            helperText={errors.notes || (touched.notes && errors.notes) || ' '}
            FormHelperTextProps={HELPER_TEXT_PROPS}
            InputLabelProps={LABEL_PROPS}
          />
        </ShakingTextField>
      </TableCell>
    </TableRow>
  )
);

SubjectScheduleRow.displayName = 'SubjectScheduleRow';
