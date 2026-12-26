'use client';

import type { EditablePolicyStatus } from 'src/redux/hr/hr-policy-api';

import { varAlpha } from 'src/theme/styles';
import { Iconify } from 'src/components/iconify';
import { HrLoadingNotice } from 'src/screens/hr/components/hr-notice';
import {
  useGetWorkCalendarPolicyHolidaysQuery,
  useGetWorkCalendarHolidayImportPreviewQuery,
} from 'src/redux/hr/hr-policy-api';
import {
  Box,
  Chip,
  Alert,
  Paper,
  Radio,
  Stack,
  Table,
  Button,
  Tooltip,
  MenuItem,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TextField,
  RadioGroup,
  Typography,
  TableContainer,
} from '@mui/material';

import { PolicyCalendarPicker } from './PolicyCalendarPicker';
import { payrollPolicyPreview } from '../payroll-policy-preview';
import { followsSchoolCalendar, getCalendarHolidayRows } from '../hooks/work-calendar-draft';
import {
  PAYROLL_DAY_CALCULATION_OPTIONS,
  PAYROLL_SATURDAY_POLICY_OPTIONS,
} from '../hr-policy-workspace.constants';
import {
  toLabel,
  formatRange,
  numberOrNull,
  formatBasisDays,
  isValidManualDayCount,
  buildManualMonthDaysMap,
} from '../hr-policy-workspace-utils';
import {
  EmptyRows,
  DrawerField,
  PolicySection,
  DrawerFormGrid,
  DrawerSelectField,
  DrawerSwitchField,
  PolicyDrawerLayout,
} from './HRPolicySharedUI';

import type { HRPolicyWorkspaceContext } from '../hooks/useHRPolicyWorkspace';

export function PayrollPolicyDrawer({ ctx }: { ctx: HRPolicyWorkspaceContext }) {
  const {
    drawer,
    formError,
    payrollForm,
    setPayrollForm,
    currentPayrollUnchanged,
    createPayrollState,
    updatePayrollState,
    activePolicyOperation,
    calendars,
    currentYear,
    canEditPolicy,
    canCreatePolicy,
    canSetDefaultPolicy,
    closeDrawer,
    savePayroll,
  } = ctx;

  const isCurrentSaveOperation =
    activePolicyOperation?.key === 'save-payroll' ||
    activePolicyOperation?.key === 'save-calendar' ||
    activePolicyOperation?.key === 'save-attendance' ||
    activePolicyOperation?.key === 'save-assignment';

  const selectedPayrollCalendar = calendars.find(
    (item) => item.id === payrollForm.workCalendarPolicyId
  );
  const {
    currentData: selectedPayrollCalendarHolidays = [],
    isFetching: savedHolidaysLoading,
    isError: savedHolidaysFailed,
  } = useGetWorkCalendarPolicyHolidaysQuery(
    { id: payrollForm.workCalendarPolicyId },
    { skip: drawer?.kind !== 'payroll' || !payrollForm.workCalendarPolicyId }
  );
  const calendarFollowsSchool = followsSchoolCalendar(selectedPayrollCalendar?.holidaySyncMode);
  const {
    currentData: schoolHolidays = [],
    isFetching: schoolHolidaysLoading,
    isError: schoolHolidaysFailed,
  } = useGetWorkCalendarHolidayImportPreviewQuery(
    { academicYearId: selectedPayrollCalendar?.academicYearId ?? '' },
    {
      skip: drawer?.kind !== 'payroll' || !calendarFollowsSchool,
      refetchOnMountOrArgChange: true,
    }
  );
  const payrollCalendarHolidaysLoading = savedHolidaysLoading || schoolHolidaysLoading;
  const payrollCalendarHolidaysFailed =
    savedHolidaysFailed || (calendarFollowsSchool && schoolHolidaysFailed);
  const selectedPayrollCalendarForPreview = selectedPayrollCalendar
    ? {
        ...selectedPayrollCalendar,
        holidays: getCalendarHolidayRows(
          {
            holidaySyncMode: selectedPayrollCalendar.holidaySyncMode,
            holidays:
              selectedPayrollCalendarHolidays.length > 0
                ? selectedPayrollCalendarHolidays
                : selectedPayrollCalendar.holidays,
          },
          schoolHolidays
        ).map((row) => row.holiday),
      }
    : undefined;

  if (!drawer || drawer.kind !== 'payroll') return null;

  const {
    payrollPreviewMode,
    payrollBasisPreviewRows,
    payrollPreviewTotalBasis,
    payrollPreviewMissingManualDays,
    isSaturdayWorking,
    saturdayPreviewLabel,
    calendarDaysManualMap,
  } = payrollPolicyPreview(payrollForm, currentYear, selectedPayrollCalendarForPreview);

  const selectPayrollDayCalculationType = (value: string) => {
    setPayrollForm((current) => ({
      ...current,
      dayCalculationType: value,
      manualMonthDays:
        value === 'manual-days'
          ? buildManualMonthDaysMap({
              academicYearStart: currentYear?.startDate,
              academicYearEnd: currentYear?.endDate,
              existing: Object.keys(current.manualMonthDays).length
                ? current.manualMonthDays
                : calendarDaysManualMap,
            })
          : current.manualMonthDays,
    }));
  };

  const copyCalendarDaysToManualMonths = () => {
    setPayrollForm((current) => ({
      ...current,
      manualMonthDays: buildManualMonthDaysMap({
        academicYearStart: currentYear?.startDate,
        academicYearEnd: currentYear?.endDate,
        existing: calendarDaysManualMap,
      }),
    }));
  };

  return (
    <PolicyDrawerLayout
      title={`${drawer.mode === 'edit' ? 'Edit' : 'New'} Payroll Policy`}
      helpText="Configure how salary basis days are calculated for payroll preview, lock, and salary slips."
      error={formError}
      onClose={closeDrawer}
      onSave={savePayroll}
      disabled={
        (ctx.hasMoreCalendars && !selectedPayrollCalendar) ||
        (drawer.mode === 'edit'
          ? !canEditPolicy || Boolean(currentPayrollUnchanged)
          : !canCreatePolicy)
      }
      disabledReason={currentPayrollUnchanged ? 'No changes to save' : undefined}
      loading={createPayrollState.isLoading || updatePayrollState.isLoading}
      operation={isCurrentSaveOperation ? activePolicyOperation : null}
    >
      <PolicySection title="Policy Details">
        <DrawerFormGrid alignItems="center">
          <DrawerField label="Name *">
            <TextField
              fullWidth
              size="small"
              value={payrollForm.name}
              onChange={(event) =>
                setPayrollForm((current) => ({ ...current, name: event.target.value }))
              }
            />
          </DrawerField>
          <DrawerSelectField
            label="Status"
            value={payrollForm.status}
            onChange={(event) => {
              const status = event.target.value as EditablePolicyStatus;
              setPayrollForm((current) => {
                if (status === 'draft' && current.isDefault && !canSetDefaultPolicy) return current;
                return { ...current, status, isDefault: status === 'active' && current.isDefault };
              });
            }}
          >
            <MenuItem value="draft" disabled={payrollForm.isDefault && !canSetDefaultPolicy}>
              Draft
            </MenuItem>
            <MenuItem value="active">Active</MenuItem>
          </DrawerSelectField>
          <PolicyCalendarPicker
            ctx={ctx}
            value={payrollForm.workCalendarPolicyId}
            onChange={(workCalendarPolicyId) =>
              setPayrollForm((current) => ({ ...current, workCalendarPolicyId }))
            }
          />
          <DrawerSwitchField
            label="Default policy"
            checked={payrollForm.isDefault}
            disabled={!canSetDefaultPolicy || payrollForm.status !== 'active'}
            onChange={(checked) =>
              setPayrollForm((current) => ({ ...current, isDefault: checked }))
            }
          />
        </DrawerFormGrid>
      </PolicySection>
      <PolicySection
        title="Payroll Day Calculation"
        description="Choose the salary proration basis for preview, lock, and slips."
      >
        <Stack spacing={1.75}>
          <RadioGroup
            aria-label="Payroll day calculation"
            name="payrollDayCalculationType"
            value={payrollPreviewMode}
          >
            <DrawerFormGrid columns={3}>
              {PAYROLL_DAY_CALCULATION_OPTIONS.map((option) => {
                const selected = payrollPreviewMode === option.value;
                return (
                  <Box key={option.value}>
                    <Paper
                      component="label"
                      variant="outlined"
                      sx={{
                        display: 'block',
                        width: 1,
                        p: 1.25,
                        height: 1,
                        minHeight: 84,
                        cursor: 'pointer',
                        borderColor: selected ? 'primary.main' : 'divider',
                        bgcolor: (theme) =>
                          selected
                            ? varAlpha(theme.vars.palette.primary.mainChannel, 0.08)
                            : 'background.paper',
                        transition: (theme) =>
                          theme.transitions.create(['background-color', 'border-color'], {
                            duration: theme.transitions.duration.shortest,
                          }),
                        '&:hover': {
                          borderColor: selected ? 'primary.main' : 'text.secondary',
                          bgcolor: selected ? undefined : 'action.hover',
                        },
                      }}
                    >
                      <Stack direction="row" spacing={1} alignItems="flex-start">
                        <Radio
                          value={option.value}
                          checked={selected}
                          disabled={Boolean(activePolicyOperation)}
                          onChange={() => selectPayrollDayCalculationType(option.value)}
                          inputProps={{ 'aria-label': option.label }}
                          size="small"
                          sx={{ p: 0 }}
                        />
                        <Stack spacing={0.35}>
                          <Typography variant="subtitle2">{option.label}</Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ lineHeight: 1.35 }}
                          >
                            {option.description}
                          </Typography>
                        </Stack>
                      </Stack>
                    </Paper>
                  </Box>
                );
              })}
            </DrawerFormGrid>
          </RadioGroup>
          <Paper variant="outlined" sx={{ px: 1.25, py: 1, bgcolor: 'background.default' }}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.25}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
            >
              <Stack spacing={0.25}>
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Typography variant="subtitle2">Saturday</Typography>
                  <Chip size="small" variant="outlined" label={saturdayPreviewLabel} />
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  {isSaturdayWorking
                    ? 'Applies because Saturday is a working day in the selected calendar.'
                    : selectedPayrollCalendar
                      ? 'Saturday is a weekly off in the selected Work Calendar.'
                      : 'Select a work calendar to configure Saturday payroll units.'}
                </Typography>
              </Stack>
              {isSaturdayWorking ? (
                <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
                  {PAYROLL_SATURDAY_POLICY_OPTIONS.map((option) => {
                    const selected = payrollForm.saturdayWorkPolicy === option.value;
                    return (
                      <Tooltip key={option.value} title={option.description} arrow>
                        <Button
                          size="small"
                          variant={selected ? 'contained' : 'outlined'}
                          color={selected ? 'primary' : 'inherit'}
                          onClick={() =>
                            setPayrollForm((current) => ({
                              ...current,
                              saturdayWorkPolicy: option.value,
                            }))
                          }
                          sx={{ minWidth: 70, whiteSpace: 'nowrap' }}
                        >
                          {selected ? <Iconify icon="mdi:check" width={16} /> : null}
                          {option.label}
                        </Button>
                      </Tooltip>
                    );
                  })}
                </Stack>
              ) : null}
            </Stack>
          </Paper>
        </Stack>
      </PolicySection>
      <PolicySection
        title="Academic Year Preview"
        description="This preview estimates the payroll denominator used for proration. Final payroll may also depend on locked attendance and holiday overrides."
      >
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            <Chip
              size="small"
              variant="outlined"
              label={`Academic year: ${formatRange(currentYear?.startDate, currentYear?.endDate)}`}
            />
            <Chip size="small" variant="outlined" label={`Mode: ${toLabel(payrollPreviewMode)}`} />
            <Chip size="small" variant="outlined" label={`Saturday: ${saturdayPreviewLabel}`} />
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`Total basis: ${formatBasisDays(payrollPreviewTotalBasis)}`}
            />
          </Stack>
          {payrollPreviewMode === 'manual-days' ? (
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
            >
              <Typography variant="body2" color="text.secondary">
                Calendar days are filled by default. Edit only the months that need a different
                payroll basis.
              </Typography>
              <Button size="small" variant="outlined" onClick={copyCalendarDaysToManualMonths}>
                Copy calendar days
              </Button>
            </Stack>
          ) : null}
          {!selectedPayrollCalendar ? (
            <Alert severity="warning">
              Select a work calendar to preview working-day basis correctly.
            </Alert>
          ) : null}
          {selectedPayrollCalendar && payrollCalendarHolidaysLoading ? (
            <HrLoadingNotice>
              Loading work-calendar holidays for payroll basis preview.
            </HrLoadingNotice>
          ) : null}
          {selectedPayrollCalendar && !payrollCalendarHolidaysLoading && payrollCalendarHolidaysFailed ? (
            <Alert severity="warning">
              Could not load the calendar holidays, so this preview may show too many working days.
            </Alert>
          ) : null}
          {payrollPreviewMissingManualDays ? (
            <Alert severity="warning">
              Manual Days mode needs valid payroll basis days for every month in the academic year.
            </Alert>
          ) : null}
          <TableContainer
            sx={{
              border: (theme) => `1px solid ${(theme.vars || theme).palette.divider}`,
              borderRadius: 1,
              maxHeight: 320,
            }}
          >
            <Table size="small" stickyHeader aria-label="Payroll basis configuration">
              <TableHead>
                <TableRow>
                  {[
                    'Month',
                    'Calendar Days',
                    'Saturdays',
                    'Saturday Units',
                    'Working Units',
                    'Holiday Units Excluded',
                    'Payroll Basis Days',
                    'Calculation Source',
                  ].map((column) => (
                    <TableCell key={column}>{column}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {payrollBasisPreviewRows.length ? (
                  payrollBasisPreviewRows.map((row) => (
                    <TableRow
                      key={row.monthKey}
                      hover
                      sx={{ bgcolor: row.isCurrentMonth ? 'action.hover' : 'inherit' }}
                    >
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{row.monthLabel}</TableCell>
                      <TableCell>{row.calendarDays}</TableCell>
                      <TableCell>{row.saturdayCount}</TableCell>
                      <TableCell
                        sx={{
                          color:
                            payrollPreviewMode === 'working-days' ? 'primary.main' : 'text.primary',
                          fontWeight: payrollPreviewMode === 'working-days' ? 700 : 400,
                        }}
                      >
                        {formatBasisDays(row.saturdayUnits)}
                      </TableCell>
                      <TableCell
                        sx={{
                          color:
                            payrollPreviewMode === 'working-days' ? 'primary.main' : 'text.primary',
                          fontWeight: payrollPreviewMode === 'working-days' ? 700 : 400,
                        }}
                      >
                        {formatBasisDays(row.workingUnits)}
                      </TableCell>
                      <TableCell>{formatBasisDays(row.holidayUnitsExcluded)}</TableCell>
                      <TableCell>
                        {payrollPreviewMode === 'manual-days' ? (
                          <TextField
                            size="small"
                            type="number"
                            value={payrollForm.manualMonthDays[row.monthKey] || ''}
                            error={
                              Boolean(payrollForm.manualMonthDays[row.monthKey]) &&
                              !isValidManualDayCount(
                                numberOrNull(payrollForm.manualMonthDays[row.monthKey])
                              )
                            }
                            inputProps={{
                              min: 1,
                              max: 31,
                              step: 1,
                              'aria-label': `Payroll basis days for ${row.monthLabel}`,
                            }}
                            sx={{ width: 120 }}
                            onChange={(event) =>
                              setPayrollForm((current) => ({
                                ...current,
                                manualMonthDays: {
                                  ...current.manualMonthDays,
                                  [row.monthKey]: event.target.value,
                                },
                              }))
                            }
                          />
                        ) : (
                          <Typography variant="subtitle2">
                            {formatBasisDays(row.basisDays)}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{row.source}</TableCell>
                    </TableRow>
                  ))
                ) : (
                  <EmptyRows
                    colSpan={8}
                    message="Select an academic year with valid start and end dates to preview payroll basis days."
                  />
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Stack>
      </PolicySection>
    </PolicyDrawerLayout>
  );
}
