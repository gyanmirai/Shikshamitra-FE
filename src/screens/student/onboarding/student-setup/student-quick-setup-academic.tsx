'use client';

import type { ReactNode } from 'react';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { studentPaths } from 'src/constants/student-menu';
import CustomTooltip from 'src/components/custom-tooltip';
import { useId, useRef, useState, useEffect } from 'react';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import {
  Box,
  Stack,
  Table,
  Button,
  Skeleton,
  TableRow,
  TableCell,
  TableBody,
  TableHead,
  TextField,
  IconButton,
  Typography,
  InputAdornment,
  CircularProgress,
} from '@mui/material';

import { getOnboardingErrorMessage } from './student-onboarding-messages';

import type { QuickAcademicMode } from './student-quick-setup-academic-model';
import type { StudentQuickSetupAcademicEditor } from './use-student-quick-setup-academic';

const academicColumns = [
  { label: 'Class', width: '12%' },
  { label: 'Division', width: '22%' },
  { label: 'GR number', width: '33%' },
  { label: 'Roll number', width: '33%' },
] as const;

function ClassNumbersTable({
  values,
  rollRule,
}: {
  values: readonly [ReactNode, ReactNode, ReactNode, ReactNode];
  rollRule?: string;
}) {
  const heading = (label: (typeof academicColumns)[number]['label']) => (
    <Stack
      direction="row"
      alignItems="center"
      spacing={0.5}
      sx={label === 'GR number' && rollRule ? { minHeight: { sm: 44, lg: 0 } } : undefined}
    >
      <span>{label}</span>
      {label === 'Roll number' && rollRule && (
        <InfoTooltipIcon label="Roll number rule" title={`Rule: ${rollRule}`} compact />
      )}
    </Stack>
  );

  return (
    <Table
      size="small"
      aria-label="Class & Numbers"
      role="table"
      sx={{
        tableLayout: 'fixed',
        display: { xs: 'block', lg: 'table' },
        '& th, & td': { px: { xs: 0, lg: 1.5 } },
        '& th': { py: 0.5, height: 52, bgcolor: 'background.neutral' },
        '& th:first-of-type': { borderStartStartRadius: 1 },
        '& th:last-of-type': { borderStartEndRadius: 1 },
        '& td': {
          pt: { xs: 0, lg: 1.5 },
          pb: 0,
          verticalAlign: 'top',
          borderBottom: 0,
          overflowWrap: 'anywhere',
        },
      }}
    >
      <TableHead sx={{ display: { xs: 'none', lg: 'table-header-group' } }}>
        <TableRow>
          {academicColumns.map(({ label, width }) => (
            <TableCell key={label} scope="col" sx={{ width }}>
              {heading(label)}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody role="rowgroup" sx={{ display: { xs: 'block', lg: 'table-row-group' } }}>
        <TableRow
          role="row"
          sx={{
            display: { xs: 'grid', lg: 'table-row' },
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
            gap: 2,
          }}
        >
          {academicColumns.map(({ label }, index) => (
            <TableCell key={label} role="cell" sx={{ display: { xs: 'block', lg: 'table-cell' } }}>
              <Box
                sx={{
                  display: { xs: 'block', lg: 'none' },
                  typography: 'subtitle2',
                  mb: 0.5,
                }}
              >
                {heading(label)}
              </Box>
              {values[index]}
            </TableCell>
          ))}
        </TableRow>
      </TableBody>
    </Table>
  );
}

const numberControlSx = {
  minWidth: 0,
  width: 36,
  height: 36,
  p: 0,
  '@media (pointer: coarse)': { width: 44, height: 44 },
} as const;

const numberInputRowSx = {
  '& > :first-child': { minWidth: 0, flex: '1 1 0' },
} as const;

function NumberMode({
  name,
  value,
  disabled,
  automatic,
  manual,
  onChange,
}: {
  name: string;
  value: QuickAcademicMode;
  disabled: boolean;
  automatic: boolean;
  manual: boolean;
  onChange: (mode: QuickAcademicMode) => void;
}) {
  return (
    <Stack
      direction="row"
      spacing={0.5}
      role="group"
      aria-label={`${name} assignment method`}
      sx={{ flexShrink: 0 }}
    >
      {(['automatic', 'manual'] as const).map((mode) => {
        const isAuto = mode === 'automatic';
        const isDisabled = disabled || !(isAuto ? automatic : manual);
        const button = (
          <Button
            size="small"
            variant={value === mode ? 'contained' : 'outlined'}
            aria-label={isAuto ? 'Auto' : 'Manual'}
            aria-pressed={value === mode}
            disabled={isDisabled}
            onClick={() => onChange(mode)}
            sx={numberControlSx}
          >
            <Iconify icon={isAuto ? 'mdi:auto-fix' : GlobalIcons.edit} width={18} aria-hidden />
          </Button>
        );

        return (
          <CustomTooltip
            key={mode}
            describeChild
            placement="top"
            disableInteractive
            title={isAuto ? `Assign ${name} automatically` : `Enter ${name} manually`}
          >
            {isDisabled ? (
              <Box component="span" sx={{ display: 'inline-flex' }}>
                {button}
              </Box>
            ) : (
              button
            )}
          </CustomTooltip>
        );
      })}
    </Stack>
  );
}

export default function StudentQuickSetupAcademic({
  editor,
  overview = false,
}: {
  editor: StudentQuickSetupAcademicEditor;
  overview?: boolean;
}) {
  const { caseData: item, form, disabled, closed, series, grPolicy, grSeries, grFormatError } = editor;
  const [editing, setEditing] = useState(false);
  const grInputRef = useRef<HTMLInputElement>(null);
  const divisionHelpId = useId();
  useEffect(() => setEditing(false), [item?.id]);
  useEffect(() => {
    if (editor.editingGr) grInputRef.current?.focus();
  }, [editor.editingGr]);
  const { values } = form;
  const rollDisabled = disabled || !values.divisionId;
  const grLoadError = editor.seriesQuery.isError
    ? getOnboardingErrorMessage(
        editor.seriesQuery.error,
        'GR numbers could not be loaded. Try again.'
      )
    : editor.settingsQuery.isError
      ? 'GR settings could not be loaded. Try again.'
      : undefined;
  const loadingRecovery = (
    <Button size="small" onClick={editor.retry}>
      Retry
    </Button>
  );
  const formRecovery = (
    <Button size="small" disabled={editor.busy} onClick={editor.retry}>
      Retry
    </Button>
  );
  if (!item || editor.loading) {
    return (
      <Stack spacing={1.5} aria-label="Loading academic setup">
        {!editor.error && <Skeleton variant="rounded" height={244} />}
        {editor.error && (
          <StudentFeedback
            notificationKey="STU-1029"
            presentation={editor.errorPresentation}
            severity="error"
            action={editor.errorPresentation === 'inline' ? loadingRecovery : undefined}
            toastAction={editor.errorPresentation === 'toast' ? loadingRecovery : undefined}
          >
            {editor.error}
          </StudentFeedback>
        )}
      </Stack>
    );
  }
  const fieldError = (name: keyof typeof values) =>
    form.touched[name] ? form.errors[name] : undefined;
  const field = (name: keyof typeof values) => ({
    name,
    value: values[name],
    onChange: form.handleChange,
    onBlur: form.handleBlur,
    error: Boolean(fieldError(name)),
    helperText: fieldError(name),
  });
  const grAssigned = Boolean(item.grNumber && !editor.editingGr);
  const grDraft = values.grValue.trim();
  const grChanged = editor.editingGr && item.grNumber && grDraft && grDraft !== item.grNumber;
  const placementInvalidatesRoll = Boolean(
    item.divisionId && values.divisionId !== item.divisionId && !item.rollNumberLocked
  );
  const rollAssigned = Boolean(item.rollNumber && !editor.editingRoll && !placementInvalidatesRoll);
  const grManual = Boolean(
    grPolicy && grPolicy !== 'automatic' && item.grManualEntryAllowed && !item.grNumberLocked
  );
  const rollAuto =
    item.rollAssignmentMode === 'automatic' ||
    item.rollAssignmentMode === 'both' ||
    Boolean(item.rollNumberLocked && !item.rollNumber);
  const rollManual =
    (item.rollAssignmentMode === 'manual' || item.rollAssignmentMode === 'both') &&
    !item.rollNumberLocked;
  const selectedPlacement =
    values.divisionId && !editor.placements.isError
      ? editor.placements.currentData?.find((option) => option.id === values.divisionId)
      : undefined;
  const grSeriesName = grSeries?.name;
  const grSeriesMissing =
    !editor.seriesQuery.isFetching && Boolean(editor.seriesQuery.currentData) && !series.length;
  const grPolicyMissing =
    !editor.settingsQuery.isFetching && Boolean(editor.settingsQuery.currentData) && !grPolicy;
  const grAcademicPath = [item.intendedBoardName, item.intendedMediumName, item.intendedStandardName]
    .filter(Boolean)
    .join(' / ');
  const grValueError = grFormatError ?? fieldError('grValue');
  const grFormatHelp =
    !grAssigned && !grLoadError && values.grMode === 'manual' && grSeries
      ? `Format example ${grSeries.nextPreview}`
      : undefined;
  const grAutomaticValue = grLoadError ? '' : grSeries?.nextPreview ?? '';
  const placementRule = selectedPlacement?.rollNumberRuleName;
  const rollRuleName =
    editor.rollPreview.ruleName !== undefined
      ? editor.rollPreview.ruleName
      : placementRule !== undefined
        ? placementRule
        : values.divisionId && values.divisionId === item.divisionId
          ? item.rollNumberRuleName
          : undefined;
  const hasVisibleErrors = Object.keys(form.errors).some(
    (key) => form.touched[key as keyof typeof values] && form.errors[key as keyof typeof values]
  );
  const showOverview =
    overview &&
    !editing &&
    !hasVisibleErrors &&
    (closed || Boolean(values.divisionId && grAssigned && rollAssigned));
  const division = editor.placements.data?.find((option) => option.id === values.divisionId);
  const divisionHelp =
    fieldError('divisionId') ||
    (division && !editor.placements.isError
      ? `${division.availableSeats} seats available`
      : undefined);
  const editAction = (
    name: string,
    onClick: () => void,
    { actionDisabled = false, isEditing = false } = {}
  ) => {
    const label = isEditing ? `Cancel ${name} edit` : `Change ${name}`;
    return (
      <CustomTooltip describeChild title={label}>
        <Box component="span" sx={{ display: 'inline-flex', flexShrink: 0 }}>
          <IconButton
            size="small"
            aria-label={label}
            onClick={onClick}
            disabled={actionDisabled}
            sx={numberControlSx}
          >
            <Iconify
              icon={isEditing ? 'mdi:close' : GlobalIcons.edit}
              width={18}
              sx={{ pointerEvents: 'none' }}
              aria-hidden
            />
          </IconButton>
        </Box>
      </CustomTooltip>
    );
  };
  return (
    <Stack spacing={1.5} sx={{ flex: 1 }}>
      {editor.error && (
        <StudentFeedback
          notificationKey="STU-1030"
          presentation={editor.errorPresentation}
          severity="error"
          action={editor.errorPresentation === 'inline' ? formRecovery : undefined}
          toastAction={editor.errorPresentation === 'toast' ? formRecovery : undefined}
        >
          {editor.error}
        </StudentFeedback>
      )}
      <FormSectionCard
        title="Class & Numbers"
        icon="mdi:google-classroom"
        descriptionTooltip="Review class, division and assigned numbers. Changes follow the saved school rules."
        collapsible={showOverview}
        contentSpacing={1.5}
        sx={{ flex: 1 }}
        action={
          overview && !closed && !disabled && (showOverview || editing) ? (
            <Button
              size="small"
              variant="outlined"
              aria-label={editing ? 'Done editing Class & Numbers' : 'Edit Class & Numbers'}
              disabled={editing && (editor.dirty || hasVisibleErrors)}
              startIcon={<Iconify icon={editing ? 'mdi:check' : 'mdi:pencil-outline'} width={18} />}
              onClick={() => setEditing((value) => !value)}
            >
              {editing ? 'Done' : 'Edit'}
            </Button>
          ) : undefined
        }
      >
        {showOverview ? (
          <Box
            component="dl"
            aria-label="Class & Numbers summary"
            sx={{
              m: 0,
              pt: 1.5,
              borderTop: 1,
              borderColor: 'divider',
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(3, minmax(0, 1fr))' },
              gap: 1.5,
              '& > div + div': {
                pl: { sm: 1.5 },
                borderLeft: { sm: 1 },
                borderColor: 'divider',
              },
            }}
          >
            {[
              [
                'Class & division',
                `${item.intendedStandardName || '—'} / ${division?.name || item.divisionName || 'Not assigned'}`,
              ],
              ['GR number', item.grNumber || 'Not assigned'],
              ['Roll number', item.rollNumber ?? 'Not assigned'],
            ].map(([label, value]) => (
              <Box key={label} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                <Typography component="dt" variant="caption" color="text.secondary">
                  {label}
                </Typography>
                <Typography component="dd" variant="subtitle2" sx={{ m: 0 }}>
                  {value}
                </Typography>
              </Box>
            ))}
          </Box>
        ) : (
          <ClassNumbersTable
            rollRule={
              !rollAssigned && !closed && values.divisionId
                ? (rollRuleName ?? undefined)
                : undefined
            }
            values={[
              <Typography
                variant="body2"
                sx={{ display: 'flex', minHeight: 36, alignItems: 'center' }}
              >
                {item.intendedStandardName || '—'}
              </Typography>,
              <Stack id="quick-setup-division" spacing={1}>
                {editor.placements.isLoading && !closed ? (
                  <Skeleton variant="rounded" height={36} aria-label="Loading divisions" />
                ) : closed || !editor.placements.data ? (
                  <Typography variant="body2">{item.divisionName || 'Not assigned'}</Typography>
                ) : (
                  <ShakingTextField
                    animateOnError={false}
                    error={Boolean(fieldError('divisionId'))}
                  >
                    <CustomSelect
                      size="small"
                      fullWidth
                      displayEmpty
                      SelectDisplayProps={{
                        'aria-label': 'Division',
                        'aria-describedby': divisionHelp ? divisionHelpId : undefined,
                      }}
                      name="divisionId"
                      value={values.divisionId}
                      options={editor.placements.data.map((option) => ({
                        value: option.id,
                        label: option.name,
                        availability: `${option.availableSeats} seats available`,
                      }))}
                      optionEndLabelKey="availability"
                      disabledLabel="No seats available"
                      renderValue={() => division?.name ?? 'Select division'}
                      disabledValues={editor.placements.data
                        .filter((option) => option.isFull && option.id !== item.divisionId)
                        .map((option) => option.id)}
                      onChange={(value) => editor.changeDivision(String(value))}
                      onBlur={() => form.setFieldTouched('divisionId', true)}
                      error={Boolean(fieldError('divisionId'))}
                      helperText={divisionHelp}
                      helperTextProps={{ id: divisionHelpId }}
                      disabled={
                        disabled || editor.placements.isFetching || editor.placements.isError
                      }
                      noOptionsMessage="No divisions are available."
                    />
                  </ShakingTextField>
                )}
                {editor.placements.isError && !closed && (
                  <StudentFeedback
                    notificationKey="STU-1031"
                    presentation="toast"
                    severity="error"
                    toastAction={
                      <Button size="small" onClick={editor.retry}>
                        Retry
                      </Button>
                    }
                  >
                    Could not load division availability. Try again.
                  </StudentFeedback>
                )}
                {!closed && values.divisionId !== (item.divisionId ?? '') && item.divisionId && (
                  <ShakingTextField error={Boolean(fieldError('divisionReason'))}>
                    <TextField
                      size="small"
                      fullWidth
                      label="Division change reason"
                      disabled={disabled}
                      {...field('divisionReason')}
                    />
                  </ShakingTextField>
                )}
              </Stack>,
              <Stack id="quick-setup-gr-number" spacing={1}>
                {!grAssigned && series.length > 1 && !closed && (
                  <CustomSelect
                    label="GR series"
                    size="small"
                    fullWidth
                    value={values.numberSeriesId}
                    options={series.map((entry) => ({ value: entry.id, label: entry.name }))}
                    onChange={(value) => form.setFieldValue('numberSeriesId', String(value))}
                    disabled={disabled || editor.seriesQuery.isFetching}
                  />
                )}
                <Stack direction="row" spacing={0.5} alignItems="flex-start" sx={numberInputRowSx}>
                  <ShakingTextField animateOnError={false} error={Boolean(grValueError)}>
                    <TextField
                      size="small"
                      fullWidth
                      inputRef={grInputRef}
                      {...field('grValue')}
                      error={Boolean(grValueError)}
                      helperText={grValueError || grFormatHelp || undefined}
                      value={
                        grAssigned
                          ? item.grNumber
                          : values.grMode === 'automatic'
                            ? grAutomaticValue
                            : values.grValue
                      }
                      slotProps={{
                        htmlInput: { 'aria-label': 'GR number' },
                        input: {
                          readOnly: !editor.editingGr || !grManual || closed,
                          endAdornment: !grAssigned &&
                            values.grMode === 'automatic' &&
                            editor.seriesQuery.isFetching && (
                              <InputAdornment position="end">
                                <CircularProgress size={16} aria-label="Loading GR number preview" />
                              </InputAdornment>
                            ),
                        },
                      }}
                      disabled={disabled && !grAssigned}
                    />
                  </ShakingTextField>
                  {!disabled &&
                    grManual &&
                    editAction('GR number', editor.editingGr ? editor.cancelGrEdit : editor.changeGr, {
                      isEditing: editor.editingGr,
                    })}
                </Stack>
                {!grAssigned &&
                  !closed &&
                  !grLoadError &&
                  grSeriesName && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ overflowWrap: 'anywhere' }}
                    >
                      Series: {grSeriesName}
                    </Typography>
                  )}
                {!grAssigned && !closed && !grLoadError && (grSeriesMissing || grPolicyMissing) && (
                  <StudentFeedback
                    notificationKey="STU-1032"
                    presentation="inline"
                    severity="warning"
                    action={
                      <Stack direction="row" spacing={1}>
                        <Button size="small" onClick={editor.retry}>
                          Refresh
                        </Button>
                        <Button
                          size="small"
                          href={studentPaths.onboarding.settingsSections.grNumber}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Open GR settings
                        </Button>
                      </Stack>
                    }
                  >
                    {grSeriesMissing
                      ? `No published GR series covers ${grAcademicPath || 'this student'}. Publish a series that covers this academic path.`
                      : 'Review the GR assignment settings for this academic year.'}
                  </StudentFeedback>
                )}
                {!grAssigned &&
                  !closed &&
                  !grLoadError &&
                  values.grMode === 'automatic' &&
                  grAutomaticValue && (
                    <Typography variant="caption" color="text.secondary">
                      Preview only · confirmed when saved.
                    </Typography>
                  )}
                {grLoadError && !closed && (
                  <StudentFeedback
                    notificationKey="STU-1032"
                    presentation="inline"
                    severity="error"
                    action={
                      <Stack direction="row" spacing={1}>
                        <Button size="small" onClick={editor.retry}>
                          Retry
                        </Button>
                        <Button
                          size="small"
                          href={studentPaths.onboarding.settingsSections.grNumber}
                        >
                          GR settings
                        </Button>
                      </Stack>
                    }
                  >
                    {grLoadError}
                  </StudentFeedback>
                )}
                {grChanged && (
                  <ShakingTextField error={Boolean(fieldError('grReason'))}>
                    <TextField
                      size="small"
                      fullWidth
                      label="GR change reason"
                      required
                      disabled={disabled}
                      {...field('grReason')}
                    />
                  </ShakingTextField>
                )}
              </Stack>,

              <Stack id="quick-setup-roll-number" spacing={1}>
                <Stack direction="row" spacing={0.5} alignItems="flex-start" sx={numberInputRowSx}>
                  {rollAssigned || values.rollMode !== 'manual' || closed ? (
                    <TextField
                      size="small"
                      fullWidth
                      value={
                        rollAssigned || closed
                          ? (item.rollNumber ?? 0)
                          : editor.rollPreview.status === 'loading'
                            ? 'Loading…'
                            : (editor.rollPreview.number ?? 0)
                      }
                      helperText={
                        !rollAssigned && !closed && values.rollMode === 'automatic'
                          ? !values.divisionId
                            ? 'Select a division to preview the roll number.'
                            : editor.rollPreview.status === 'ready'
                              ? 'Preview only · confirmed when saved.'
                              : undefined
                          : undefined
                      }
                      slotProps={{
                        htmlInput: { 'aria-label': 'Roll number' },
                        input: {
                          readOnly: true,
                          endAdornment: !rollAssigned &&
                            editor.rollPreview.status === 'loading' && (
                              <InputAdornment position="end">
                                <CircularProgress
                                  size={14}
                                  aria-label="Loading roll number preview"
                                />
                              </InputAdornment>
                            ),
                        },
                      }}
                    />
                  ) : (
                    <ShakingTextField
                      animateOnError={false}
                      error={Boolean(fieldError('rollValue'))}
                    >
                      <NumericFormatCustom
                        size="small"
                        fullWidth
                        slotProps={{ htmlInput: { 'aria-label': 'Roll number' } }}
                        prefix=""
                        decimalScale={0}
                        thousandSeparator={false}
                        isAllowed={({ value }) => !value || Number(value) <= 2147483647}
                        roundToWholeRupees={false}
                        name="rollValue"
                        value={values.rollValue}
                        placeholder="0"
                        onValueChange={(value, source) => {
                          if (source.source === 'event')
                            form.setFieldValue('rollValue', value.value);
                        }}
                        onBlur={form.handleBlur}
                        error={Boolean(fieldError('rollValue'))}
                        helperText={
                          fieldError('rollValue') ||
                          (!values.divisionId &&
                            'Select a division before assigning a roll number.')
                        }
                        disabled={rollDisabled || !rollManual}
                      />
                    </ShakingTextField>
                  )}
                  {rollAssigned &&
                    !disabled &&
                    rollManual &&
                    editAction('roll number', editor.changeRoll, { actionDisabled: rollDisabled })}
                  {!rollAssigned && !closed && (
                    <NumberMode
                      name="Roll number"
                      value={values.rollMode}
                      disabled={rollDisabled}
                      automatic={rollAuto && (!item.rollNumber || placementInvalidatesRoll)}
                      manual={rollManual}
                      onChange={editor.changeRollMode}
                    />
                  )}
                </Stack>
                {!rollAssigned && !closed && !item.rollAssignmentMode && (
                  <Typography variant="caption" color="text.secondary">
                    Roll number settings are unavailable. Ask an administrator to check the
                    settings.
                  </Typography>
                )}
                {editor.editingRoll &&
                  values.rollValue !== String(item.rollNumber) &&
                  item.rollChangeReasonRequired && (
                    <ShakingTextField error={Boolean(fieldError('rollReason'))}>
                      <TextField
                        size="small"
                        fullWidth
                        label="Roll change reason"
                        required
                        disabled={disabled}
                        {...field('rollReason')}
                      />
                    </ShakingTextField>
                  )}
                {placementInvalidatesRoll && (
                  <Typography variant="caption" color="text.secondary">
                    Roll number will be checked for the new division.
                  </Typography>
                )}
              </Stack>,
            ]}
          />
        )}
      </FormSectionCard>
    </Stack>
  );
}
