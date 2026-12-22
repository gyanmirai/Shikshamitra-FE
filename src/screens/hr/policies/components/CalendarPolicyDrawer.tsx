'use client';

import type { EditablePolicyStatus } from 'src/redux/hr/hr-policy-api';

import dayjs from 'dayjs';
import { DatePicker } from '@mui/x-date-pickers';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { Box, Chip, Paper, Stack, MenuItem, TextField, Typography } from '@mui/material';

import { CalendarHolidayReview } from './CalendarHolidayReview';
import {
  sortWeekDays,
  getWeeklyOffsForRule,
  getWorkingDaysForRule,
} from '../hr-policy-workspace-utils';
import {
  WEEKDAY_OPTIONS,
  HR_POLICY_MAX_YEAR,
  HR_POLICY_MIN_YEAR,
  WEEKLY_RULE_OPTIONS,
} from '../hr-policy-workspace.constants';
import {
  DrawerField,
  PolicySection,
  DrawerFormGrid,
  InfoTooltipIcon,
  DrawerSelectField,
  PolicyDrawerLayout,
} from './HRPolicySharedUI';

import type { HRPolicyWorkspaceContext } from '../hooks/useHRPolicyWorkspace';

export function CalendarPolicyDrawer({ ctx }: { ctx: HRPolicyWorkspaceContext }) {
  const {
    drawer,
    formError,
    calendarForm,
    setCalendarForm,
    currentCalendarUnchanged,
    createCalendarState,
    updateCalendarState,
    activePolicyOperation,
    canEditPolicy,
    canCreatePolicy,
    closeDrawer,
    saveCalendar,
  } = ctx;

  if (!drawer || drawer.kind !== 'calendar') return null;

  const isCurrentSaveOperation =
    activePolicyOperation?.key === 'save-calendar' ||
    activePolicyOperation?.key === 'save-payroll' ||
    activePolicyOperation?.key === 'save-attendance' ||
    activePolicyOperation?.key === 'save-assignment';

  const previewWeeklyOffs = getWeeklyOffsForRule(
    calendarForm.weeklyOffPattern,
    calendarForm.customWeeklyOffs
  );
  const previewWorkingDays = getWorkingDaysForRule(
    calendarForm.weeklyOffPattern,
    calendarForm.customWeeklyOffs
  );
  return (
    <PolicyDrawerLayout
      title={`${drawer.mode === 'edit' ? 'Edit' : 'New'} Work Calendar`}
      helpText="Define the active working pattern and holiday set used by attendance and payroll policies."
      error={formError}
      onClose={closeDrawer}
      onSave={saveCalendar}
      disabled={
        drawer.mode === 'edit'
          ? !canEditPolicy || Boolean(currentCalendarUnchanged)
          : !canCreatePolicy
      }
      disabledReason={currentCalendarUnchanged ? 'No changes to save' : undefined}
      loading={createCalendarState.isLoading || updateCalendarState.isLoading}
      operation={isCurrentSaveOperation ? activePolicyOperation : null}
    >
      <PolicySection
        title="Policy Details"
        help="Basic calendar identity and validity dates used by attendance and payroll policy calculations."
      >
        <DrawerFormGrid>
          <DrawerField label="Name *">
            <TextField
              fullWidth
              size="small"
              value={calendarForm.name}
              onChange={(event) =>
                setCalendarForm((current) => ({ ...current, name: event.target.value }))
              }
            />
          </DrawerField>
          <DrawerSelectField
            label="Status"
            value={calendarForm.status}
            onChange={(event) =>
              setCalendarForm((current) => ({
                ...current,
                status: event.target.value as EditablePolicyStatus,
              }))
            }
          >
            <MenuItem value="draft">Draft</MenuItem>
            <MenuItem value="active">Active</MenuItem>
          </DrawerSelectField>
          <DrawerField
            label="Effective From *"
            help="Start of the calendar's configured date range. Use the staff check in Policies & Rules to see what resolves on a date."
          >
            <DatePicker
              minDate={dayjs(`${HR_POLICY_MIN_YEAR}-01-01`)}
              maxDate={dayjs(`${HR_POLICY_MAX_YEAR}-12-31`)}
              value={calendarForm.effectiveFrom ? dayjs(calendarForm.effectiveFrom) : null}
              onChange={(val) =>
                setCalendarForm((current) => ({
                  ...current,
                  effectiveFrom: val?.format('YYYY-MM-DD') || '',
                }))
              }
              format="DD-MM-YYYY"
              slotProps={{
                textField: {
                  size: 'small',
                  fullWidth: true,
                  helperText: `Supported years: ${HR_POLICY_MIN_YEAR}–${HR_POLICY_MAX_YEAR}.`,
                },
              }}
            />
          </DrawerField>
          <DrawerField
            label="Effective To"
            help="Optional end of the calendar's configured date range."
          >
            <DatePicker
              minDate={dayjs(`${HR_POLICY_MIN_YEAR}-01-01`)}
              maxDate={dayjs(`${HR_POLICY_MAX_YEAR}-12-31`)}
              value={calendarForm.effectiveTo ? dayjs(calendarForm.effectiveTo) : null}
              onChange={(val) =>
                setCalendarForm((current) => ({
                  ...current,
                  effectiveTo: val?.format('YYYY-MM-DD') || '',
                }))
              }
              format="DD-MM-YYYY"
              slotProps={{
                textField: {
                  size: 'small',
                  fullWidth: true,
                  placeholder: 'No end date',
                  helperText: `Optional. Supported years: ${HR_POLICY_MIN_YEAR}–${HR_POLICY_MAX_YEAR}.`,
                },
              }}
            />
          </DrawerField>
        </DrawerFormGrid>
      </PolicySection>
      <PolicySection
        title="Weekly Schedule"
        help="Defines the weekly working pattern. Use custom weekly offs only when the default rules do not match the institution schedule."
        description="Weekly offs repeat every week. Use Holiday Rules for one-time dates."
      >
        <DrawerFormGrid>
          <DrawerSelectField
            label="Weekly Rule *"
            help="Choose the repeating weekly off rule that determines normal working days for this calendar."
            value={calendarForm.weeklyOffPattern}
            onChange={(event) =>
              setCalendarForm((current) => ({
                ...current,
                weeklyOffPattern: event.target.value,
              }))
            }
          >
            {WEEKLY_RULE_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </DrawerSelectField>
          <Box>
            <Paper
              variant="outlined"
              sx={{
                p: 1.5,
                height: 1,
                bgcolor: 'background.default',
                borderColor: (theme) =>
                  theme.palette.mode === 'dark' ? 'rgba(145, 158, 171, 0.24)' : 'divider',
              }}
            >
              <Stack spacing={1.25}>
                <Stack direction="row" spacing={0.75} alignItems="center">
                  <Typography variant="subtitle2">Weekly preview</Typography>
                  <InfoTooltipIcon title="Preview of working days and weekly offs generated from the selected weekly rule." />
                </Stack>
                <Stack spacing={1}>
                  {[
                    { label: 'Working days', days: previewWorkingDays, color: 'success' },
                    { label: 'Weekly offs', days: previewWeeklyOffs, color: 'warning' },
                  ].map((row) => (
                    <Stack
                      key={row.label}
                      direction={{ xs: 'column', sm: 'row' }}
                      spacing={0.75}
                      alignItems={{ xs: 'flex-start', sm: 'center' }}
                    >
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ minWidth: 86, flexShrink: 0 }}
                      >
                        {row.label}
                      </Typography>
                      <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap">
                        {row.days.length ? (
                          row.days.map((day) => (
                            <Chip
                              key={`${row.label}-${day}`}
                              size="small"
                              label={
                                WEEKDAY_OPTIONS.find((option) => option.value === day)?.short || day
                              }
                              color={row.color as 'success' | 'warning'}
                              variant="outlined"
                              sx={{ minWidth: 40 }}
                            />
                          ))
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            -
                          </Typography>
                        )}
                      </Stack>
                    </Stack>
                  ))}
                </Stack>
              </Stack>
            </Paper>
          </Box>
        </DrawerFormGrid>
        {calendarForm.weeklyOffPattern === 'custom' ? (
          <Stack spacing={1}>
            <Typography variant="subtitle2">Select weekly off days</Typography>
            <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
              {WEEKDAY_OPTIONS.map((day) => {
                const selected = calendarForm.customWeeklyOffs.includes(day.value);
                return (
                  <Chip
                    key={day.value}
                    clickable
                    label={day.short}
                    color={selected ? 'primary' : 'default'}
                    variant={selected ? 'filled' : 'outlined'}
                    disabled={!selected && calendarForm.customWeeklyOffs.length >= 6}
                    onClick={() =>
                      setCalendarForm((current) => ({
                        ...current,
                        customWeeklyOffs: selected
                          ? current.customWeeklyOffs.filter((item) => item !== day.value)
                          : sortWeekDays([...current.customWeeklyOffs, day.value]),
                      }))
                    }
                  />
                );
              })}
            </Stack>
            {calendarForm.customWeeklyOffs.length >= 6 ? (
              <HrNotice role="alert" severity="info">
                At least one working day is required, so the remaining day cannot be selected as a
                weekly off.
              </HrNotice>
            ) : null}
          </Stack>
        ) : null}
      </PolicySection>
      <CalendarHolidayReview ctx={ctx} />{' '}
    </PolicyDrawerLayout>
  );
}
