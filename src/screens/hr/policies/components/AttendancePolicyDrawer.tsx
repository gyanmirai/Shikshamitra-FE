'use client';

import type { EditablePolicyStatus } from 'src/redux/hr/hr-policy-api';

import { useState } from 'react';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { Box, Chip, Alert, Stack, Button, MenuItem, TextField, Typography } from '@mui/material';

import { AttendanceAdvancedRules } from './AttendanceAdvancedRules';
import { defaultAttendanceForm, ATTENDANCE_ADVANCED_KEYS } from '../hr-policy-workspace.constants';
import {
  DrawerField,
  PolicySection,
  DrawerFormGrid,
  DrawerSelectField,
  DrawerSwitchField,
  PolicyDrawerLayout,
} from './HRPolicySharedUI';

import type { HRPolicyWorkspaceContext } from '../hooks/useHRPolicyWorkspace';

export {
  ATTENDANCE_PENALTY_ACTION_OPTIONS,
  ATTENDANCE_HOLIDAY_COMPENSATION_OPTIONS,
  ATTENDANCE_OVERTIME_CALCULATION_OPTIONS,
} from './AttendanceAdvancedRules';
export const ATTENDANCE_MISSING_PUNCH_OPTIONS = [
  { label: 'Requires Review', value: 'requires_review' },
  { label: 'Mark Absent', value: 'mark_absent' },
  { label: 'Mark Half Day', value: 'mark_half_day' },
] as const;

export const ATTENDANCE_CAPTURE_MODE_OPTIONS = [
  { label: 'Manual status', value: 'manual_status' },
  { label: 'Manual with time', value: 'manual_with_time' },
  { label: 'Integrated', value: 'integrated' },
] as const;

export function AttendancePolicyDrawer({ ctx }: { ctx: HRPolicyWorkspaceContext }) {
  const [resetOpen, setResetOpen] = useState(false);
  const {
    drawer,
    formError,
    attendanceForm,
    attendanceCalendarId = attendanceForm.workCalendarPolicyId,
    setAttendanceForm,
    attendanceAdvancedMode,
    setAttendanceAdvancedMode,
    currentAttendanceUnchanged,
    createAttendanceState,
    updateAttendanceState,
    activePolicyOperation,
    activeCalendars,
    calendarsLoading,
    calendarsError,
    refetchCalendars,
    canEditPolicy,
    canCreatePolicy,
    canSetDefaultPolicy,
    closeDrawer,
    saveAttendance,
    getAttendanceNumericFieldProps,
  } = ctx;

  if (!drawer || drawer.kind !== 'attendance') return null;

  const isCurrentSaveOperation =
    activePolicyOperation?.key === 'save-attendance' ||
    activePolicyOperation?.key === 'save-calendar' ||
    activePolicyOperation?.key === 'save-payroll' ||
    activePolicyOperation?.key === 'save-assignment';
  const isManualStatusMode = attendanceForm.captureMode === 'manual_status';
  const defaults = defaultAttendanceForm(attendanceForm.workCalendarPolicyId);
  const changedAdvancedKeys = ATTENDANCE_ADVANCED_KEYS.filter(
    (key) => attendanceForm[key] !== defaults[key]
  );
  const resetBusy = Boolean(activePolicyOperation);
  const hasActiveCalendar = activeCalendars.some(
    (calendar) => calendar.id === attendanceCalendarId
  );
  const calendarUnavailable = calendarsLoading || Boolean(calendarsError) || !hasActiveCalendar;

  return (
    <PolicyDrawerLayout
      title={`${drawer.mode === 'edit' ? 'Edit' : 'New'} Attendance Policy`}
      helpText="Start with the standard school setup. Use Advanced Settings only when the school has special attendance rules."
      error={formError}
      onClose={closeDrawer}
      onSave={saveAttendance}
      disabled={
        calendarUnavailable ||
        (drawer.mode === 'edit'
          ? !canEditPolicy || Boolean(currentAttendanceUnchanged)
          : !canCreatePolicy)
      }
      disabledReason={currentAttendanceUnchanged ? 'No changes to save' : undefined}
      loading={createAttendanceState.isLoading || updateAttendanceState.isLoading}
      operation={isCurrentSaveOperation ? activePolicyOperation : null}
    >
      {calendarsError ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={refetchCalendars}>
              Retry
            </Button>
          }
        >
          Could not load work calendars.
        </Alert>
      ) : !calendarsLoading && activeCalendars.length === 0 ? (
        <Alert severity="warning">Create an active work calendar first.</Alert>
      ) : null}
      <PolicySection title="Policy Details">
        <DrawerFormGrid columns={3} alignItems="center">
          <Box sx={{ gridColumn: { sm: 'span 2' } }}>
            <DrawerField label="Name *">
              <TextField
                fullWidth
                size="small"
                value={attendanceForm.name}
                onChange={(event) =>
                  setAttendanceForm((current) => ({ ...current, name: event.target.value }))
                }
              />
            </DrawerField>
          </Box>
          <DrawerSelectField
            label="Status"
            value={attendanceForm.status}
            onChange={(event) => {
              const status = event.target.value as EditablePolicyStatus;
              setAttendanceForm((current) => {
                if (status === 'draft' && current.isDefault && !canSetDefaultPolicy) return current;
                return { ...current, status, isDefault: status === 'active' && current.isDefault };
              });
            }}
          >
            <MenuItem value="draft" disabled={attendanceForm.isDefault && !canSetDefaultPolicy}>
              Draft
            </MenuItem>
            <MenuItem value="active">Active</MenuItem>
          </DrawerSelectField>
          <Box sx={{ gridColumn: { sm: 'span 2' } }}>
            <DrawerSelectField
              label="Work Calendar *"
              value={hasActiveCalendar ? attendanceCalendarId : ''}
              disabled={calendarsLoading || Boolean(calendarsError) || activeCalendars.length === 0}
              onChange={(event) =>
                setAttendanceForm((current) => ({
                  ...current,
                  workCalendarPolicyId: event.target.value,
                }))
              }
            >
              {calendarsLoading && <MenuItem disabled>Loading work calendars</MenuItem>}
              {activeCalendars.map((item) => (
                <MenuItem key={item.id} value={item.id}>
                  {item.name}
                </MenuItem>
              ))}
            </DrawerSelectField>
          </Box>
          <DrawerSwitchField
            compact
            label="Default policy"
            help="Applies to staff without an explicit staff or group assignment. Changing the calendar keeps this choice."
            checked={attendanceForm.isDefault}
            disabled={!canSetDefaultPolicy || attendanceForm.status !== 'active'}
            onChange={(checked) =>
              setAttendanceForm((current) => ({ ...current, isDefault: checked }))
            }
          />
          <DrawerSelectField
            label="Attendance capture mode"
            help="Controls whether attendance is marked by status only, status with time, or integrated punch data."
            value={attendanceForm.captureMode}
            onChange={(event) =>
              setAttendanceForm((current) => ({
                ...current,
                captureMode: event.target.value as typeof current.captureMode,
              }))
            }
          >
            {ATTENDANCE_CAPTURE_MODE_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </DrawerSelectField>
        </DrawerFormGrid>
      </PolicySection>
      {!isManualStatusMode && changedAdvancedKeys.length > 0 ? (
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          {!attendanceAdvancedMode ? <Chip size="small" label="Custom rules active" /> : null}
          <Button size="small" disabled={resetBusy} onClick={() => setResetOpen(true)}>
            Reset advanced rules
          </Button>
        </Stack>
      ) : null}
      <ConfirmDialog
        open={resetOpen}
        title="Reset Advanced Rules?"
        icon="warning"
        cancelText="Keep editing"
        disableBackdropClick
        disableCancel={resetBusy}
        disableEscapeKeyDown={resetBusy}
        onClose={() => {
          if (!resetBusy) setResetOpen(false);
        }}
        content={
          <Stack spacing={1}>
            <Typography variant="body2">
              These draft values will reset to the existing form defaults. Submit still requires the
              normal policy review.
            </Typography>
            {changedAdvancedKeys.map((key) => (
              <Typography variant="body2" key={key}>
                {key.replace(/([A-Z])/g, ' $1')}:{' '}
                {attendanceForm[key] === '' ? 'empty' : String(attendanceForm[key])} →{' '}
                {defaults[key] === '' ? 'empty' : String(defaults[key])}
              </Typography>
            ))}
          </Stack>
        }
        action={
          <Button
            size="small"
            color="warning"
            variant="contained"
            disabled={resetBusy}
            onClick={() => {
              if (resetBusy) return;
              setAttendanceForm((current) =>
                ATTENDANCE_ADVANCED_KEYS.reduce(
                  (next, key) => ({ ...next, [key]: defaults[key] }),
                  current
                )
              );
              setResetOpen(false);
            }}
          >
            Reset rules
          </Button>
        }
      />
      {!isManualStatusMode && (
        <PolicySection
          title="Attendance Thresholds"
          description="Set the worked-time percentages used to classify full-day and half-day attendance."
        >
          <DrawerFormGrid>
            <DrawerField
              label="Full day threshold"
              help="Minimum worked time percentage required to count the day as a full day."
            >
              <TextField {...getAttendanceNumericFieldProps('fullDayThresholdPercentage')} />
            </DrawerField>
            <DrawerField
              label="Half day threshold"
              help="Minimum worked time percentage required to count the day as a half day."
            >
              <TextField {...getAttendanceNumericFieldProps('halfDayThresholdPercentage')} />
            </DrawerField>
          </DrawerFormGrid>
        </PolicySection>
      )}
      {!isManualStatusMode && (
        <HrNotice severity="info" sx={{ mb: 2 }}>
          Showing or hiding rules keeps their current values. Review the policy summary and use the
          separate reset action only when you intend to replace custom advanced rules.
        </HrNotice>
      )}
      <PolicySection title="Exceptions">
        <DrawerFormGrid columns={3} rowGap={1} alignItems="center">
          {!isManualStatusMode && (
            <DrawerSelectField
              label="Missing Punch"
              help="Controls what happens when a staff member has incomplete punch data for the day."
              value={attendanceForm.missingPunchBehavior}
              onChange={(event) =>
                setAttendanceForm((current) => ({
                  ...current,
                  missingPunchBehavior: event.target.value,
                }))
              }
            >
              {ATTENDANCE_MISSING_PUNCH_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </DrawerSelectField>
          )}
          <DrawerSwitchField
            compact
            label="Manual correction"
            help="Allows HR users to correct attendance records manually when punch data is wrong or incomplete."
            checked={attendanceForm.manualCorrectionAllowed}
            onChange={(checked) =>
              setAttendanceForm((current) => ({ ...current, manualCorrectionAllowed: checked }))
            }
          />
          {!isManualStatusMode && (
            <DrawerSwitchField
              compact
              label="Advanced settings"
              help="Show or hide detailed attendance, penalty, overtime, holiday, and payroll integration rules. Hiding them keeps their current values."
              checked={attendanceAdvancedMode}
              onChange={setAttendanceAdvancedMode}
            />
          )}
        </DrawerFormGrid>
      </PolicySection>
      {!isManualStatusMode && attendanceAdvancedMode ? <AttendanceAdvancedRules ctx={ctx} /> : null}
    </PolicyDrawerLayout>
  );
}
