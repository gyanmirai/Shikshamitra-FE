import { Alert, Paper, Stack, MenuItem, TextField, Typography } from '@mui/material';

import { DEFAULT_OVERTIME_RATE } from '../hr-policy-change-utils';
import {
  DrawerField,
  PolicySection,
  DrawerFormGrid,
  DrawerSelectField,
  DrawerSwitchField,
} from './HRPolicySharedUI';

import type { HRPolicyWorkspaceContext } from '../hooks/useHRPolicyWorkspace';

export const ATTENDANCE_PENALTY_ACTION_OPTIONS = [
  { label: 'None', value: 'none' },
  { label: 'Warning', value: 'warning' },
  { label: 'Salary Deduction', value: 'salary_deduction' },
  { label: 'Half Day', value: 'deduct_half_day' },
  { label: 'Full Day', value: 'deduct_full_day' },
] as const;

export const ATTENDANCE_HOLIDAY_COMPENSATION_OPTIONS = [
  { label: 'No Benefit', value: 'no_benefit' },
  { label: 'Comp Off', value: 'comp_off' },
  { label: 'Overtime Pay', value: 'ot_payout' },
  { label: 'Both', value: 'both' },
  { label: 'Paid', value: 'paid' },
] as const;

export const ATTENDANCE_OVERTIME_CALCULATION_OPTIONS = [
  { label: 'Multiplier (1.5x)', value: '1.5x' },
  { label: 'Multiplier (2x)', value: '2.0x' },
] as const;

const optionLabel = (
  options: readonly { label: string; value: string }[],
  value: string | null | undefined,
  fallback = 'None'
) => options.find((option) => option.value === value)?.label ?? fallback;

function buildAttendanceSummary(form: HRPolicyWorkspaceContext['attendanceForm']) {
  const penaltyLabel = optionLabel(ATTENDANCE_PENALTY_ACTION_OPTIONS, form.penaltyType);
  const holidayLabel = optionLabel(
    ATTENDANCE_HOLIDAY_COMPENSATION_OPTIONS,
    form.holidayWorkBehavior,
    'Comp Off'
  );
  const earlyExitSummary = form.earlyExitEnabled
    ? `Early exit tracking enabled after ${Number(form.earlyExitGraceTime || 0)} minutes grace`
    : 'Early exit tracking disabled';
  const holidaySummary =
    form.holidayWorkBehavior === 'paid'
      ? 'Holiday work: paid as regular work (not applied to pay yet)'
      : `Holiday work: ${holidayLabel} (not applied to pay yet)`;
  const penaltyAmount = Number(form.penaltyDeductionAmount || 0);
  const penaltySummary =
    form.penaltyType === 'salary_deduction' && penaltyAmount > 0
      ? `${penaltyLabel} applies after ${Number(form.penaltyCountThreshold || 0)} violations at INR ${penaltyAmount} each`
      : `${penaltyLabel} applies after ${Number(form.penaltyCountThreshold || 0)} violations`;
  const summary = [
    `Staff receive ${Number(form.graceTime || 0)} minutes grace period`,
    `${Number(form.maxLateAllowedPerMonth || 0)} late arrivals allowed per month`,
    form.penaltyType === 'none' ? 'No late-arrival penalty configured' : penaltySummary,
    earlyExitSummary,
    form.overtimeEnabled
      ? `Overtime enabled from ${Number(form.minOvertimeMinutes || 0)} minutes`
      : 'Overtime disabled',
    holidaySummary,
  ];

  return summary;
}
export function AttendanceAdvancedRules({ ctx }: { ctx: HRPolicyWorkspaceContext }) {
  const { attendanceForm, setAttendanceForm, getAttendanceNumericFieldProps } = ctx;
  return (
    <PolicySection
      title="Advanced Rules"
      description="Readable attendance behavior grouped by business rule."
    >
      <Stack spacing={2}>
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            bgcolor: 'primary.lighter',
            borderColor: 'primary.light',
            borderRadius: 1,
          }}
        >
          <Typography variant="subtitle2" sx={{ mb: 1, color: 'primary.darker' }}>
            Attendance Policy Summary
          </Typography>
          <Stack spacing={0.75}>
            {buildAttendanceSummary(attendanceForm).map((item) => (
              <Typography key={item} variant="body2" color="primary.darker">
                - {item}
              </Typography>
            ))}
          </Stack>
        </Paper>

        <DrawerFormGrid columns={2} alignItems="flex-start">
          <Paper variant="outlined" sx={{ p: 2, borderRadius: 1, height: '100%' }}>
            <Stack spacing={2}>
              <Typography variant="subtitle2">Late Arrival Policy</Typography>
              <DrawerField
                label="Grace Period"
                help="Late arrival minutes ignored before the staff is counted as late."
              >
                <TextField {...getAttendanceNumericFieldProps('graceTime')} />
              </DrawerField>
              <DrawerField
                label="Monthly Late Allowance"
                help="Number of late arrivals allowed in a month before penalties can apply."
              >
                <TextField {...getAttendanceNumericFieldProps('maxLateAllowedPerMonth')} />
              </DrawerField>
              <DrawerSelectField
                label="Penalty Action"
                help="Action applied after the configured late-arrival threshold is crossed."
                value={attendanceForm.penaltyType}
                onChange={(event) =>
                  setAttendanceForm((current) => ({
                    ...current,
                    penaltyType: event.target.value,
                    penaltyDeductionAmount:
                      event.target.value === 'salary_deduction'
                        ? current.penaltyDeductionAmount
                        : '',
                  }))
                }
              >
                {ATTENDANCE_PENALTY_ACTION_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </DrawerSelectField>
              {attendanceForm.penaltyType !== 'none' ? (
                <DrawerField
                  label="Apply Penalty After"
                  help="Number of qualifying late instances required before the selected action is applied."
                >
                  <TextField {...getAttendanceNumericFieldProps('penaltyCountThreshold')} />
                </DrawerField>
              ) : null}
              {attendanceForm.penaltyType === 'salary_deduction' ? (
                <DrawerField
                  label="Deduction Amount"
                  help="Payroll deduction amount charged for each qualifying late arrival."
                >
                  <TextField {...getAttendanceNumericFieldProps('penaltyDeductionAmount')} />
                </DrawerField>
              ) : null}
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 1, height: '100%' }}>
            <Stack spacing={2}>
              <Typography variant="subtitle2">Early Exit Policy</Typography>
              <DrawerSwitchField
                compact
                label="Track Early Exit"
                help="Tracks staff leaving before the scheduled end time."
                checked={attendanceForm.earlyExitEnabled}
                onChange={(checked) =>
                  setAttendanceForm((current) => ({ ...current, earlyExitEnabled: checked }))
                }
              />
              {attendanceForm.earlyExitEnabled ? (
                <DrawerField
                  label="Grace Period"
                  help="Early departure minutes ignored before the exit is flagged."
                >
                  <TextField {...getAttendanceNumericFieldProps('earlyExitGraceTime')} />
                </DrawerField>
              ) : null}
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 1, height: '100%' }}>
            <Stack spacing={2}>
              <Typography variant="subtitle2">Overtime Policy</Typography>
              <DrawerSwitchField
                compact
                label="Enable Overtime"
                help="Enables overtime calculation when staff work beyond the scheduled time."
                checked={attendanceForm.overtimeEnabled}
                onChange={(checked) =>
                  setAttendanceForm((current) => ({
                    ...current,
                    overtimeEnabled: checked,
                    overtimeRate: checked ? current.overtimeRate || DEFAULT_OVERTIME_RATE : '',
                  }))
                }
              />
              {attendanceForm.overtimeEnabled ? (
                <>
                  <DrawerField
                    label="Minimum Overtime Minutes"
                    help="Minimum extra minutes required before overtime is counted."
                  >
                    <TextField {...getAttendanceNumericFieldProps('minOvertimeMinutes')} />
                  </DrawerField>
                  <DrawerField
                    label="Overtime Rate"
                    help="Business-facing rate currently selected for overtime."
                  >
                    <TextField
                      fullWidth
                      size="small"
                      value={optionLabel(
                        ATTENDANCE_OVERTIME_CALCULATION_OPTIONS,
                        attendanceForm.overtimeRate,
                        'Multiplier (2x)'
                      )}
                      disabled
                    />
                  </DrawerField>
                  <DrawerSelectField
                    label="Calculation Method"
                    help="How payroll should interpret overtime for this policy."
                    value={attendanceForm.overtimeRate || DEFAULT_OVERTIME_RATE}
                    onChange={(event) =>
                      setAttendanceForm((current) => ({
                        ...current,
                        overtimeRate: event.target.value,
                      }))
                    }
                  >
                    {ATTENDANCE_OVERTIME_CALCULATION_OPTIONS.map((option) => (
                      <MenuItem key={option.value} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </DrawerSelectField>
                  {attendanceForm.overtimeRate === '1.5x' && (
                    <Alert severity="warning">
                      Verify that the staff covered by this policy are eligible for the 1.5x rate before saving.
                    </Alert>
                  )}
                </>
              ) : null}
            </Stack>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, borderRadius: 1, height: '100%' }}>
            <Stack spacing={2}>
              <Typography variant="subtitle2">Holiday Rules</Typography>
              <DrawerSelectField
                label="Holiday Compensation"
                help="Records the school's rule for work on holidays. It is not applied to pay yet, so holiday work adds no amount to a payslip."
                value={attendanceForm.holidayWorkBehavior}
                onChange={(event) =>
                  setAttendanceForm((current) => ({
                    ...current,
                    holidayWorkBehavior: event.target.value,
                  }))
                }
              >
                {ATTENDANCE_HOLIDAY_COMPENSATION_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </DrawerSelectField>
            </Stack>
          </Paper>
        </DrawerFormGrid>

        <DrawerFormGrid columns={2}>
          <DrawerField
            label="Absence Conversion Threshold"
            help="Worked time percentage at or below this value is treated as absent."
          >
            <TextField {...getAttendanceNumericFieldProps('absentThresholdPercentage')} />
          </DrawerField>
        </DrawerFormGrid>
      </Stack>
    </PolicySection>
  );
}
