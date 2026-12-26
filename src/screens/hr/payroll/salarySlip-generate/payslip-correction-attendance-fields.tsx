import type { PayslipCorrection, PayslipPunchOperation, PayslipCorrectionAttendance } from 'src/redux/hr/payslip-api';

import dayjs from 'dayjs';
import { getIn } from 'formik';
import { Stack, Button, MenuItem, TextField, Typography } from '@mui/material';

import type { usePayslipCorrection } from './use-payslip-correction';

type Controls = Pick<
  ReturnType<typeof usePayslipCorrection>,
  | 'form' | 'blocked' | 'usesFrozenAttendance' | 'newDate' | 'setNewDate'
  | 'newStatus' | 'setNewStatus' | 'addAttendance'
>;

export function PayslipCorrectionAttendanceFields({
  correction,
  form,
  blocked,
  usesFrozenAttendance,
  newDate,
  setNewDate,
  newStatus,
  setNewStatus,
  addAttendance,
}: Controls & { correction: PayslipCorrection }) {
  return (
    <Stack spacing={2}>
      <Stack spacing={1}>
        {form.values.attendance.map((record, index) => (
          <Stack
            key={record.date}
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
          >
            <TextField
              select
              size="small"
              label={dayjs(record.date).format('DD MMM')}
              value={record.status}
              disabled={blocked || record.attendanceReadOnly}
              sx={{ flex: 1, minWidth: 0 }}
              onChange={(event) =>
                form.setFieldValue(
                  `attendance.${index}.status`,
                  Number(event.target.value)
                )
              }
            >
              <MenuItem value={0}>Present</MenuItem>
              <MenuItem value={1}>Half-day leave</MenuItem>
              <MenuItem value={2}>Full-day leave</MenuItem>
            </TextField>
            <Stack direction="row" spacing={1} sx={{ flex: 2, minWidth: 0 }}>
              {record.attendanceReadOnly && (
                <Typography variant="body2" color="text.secondary">
                  {record.hasApprovedHalfDay
                    ? `Approved leave ${record.approvedPaidUnits ?? 0} paid, ${record.approvedUnpaidUnits ?? 0} unpaid units`
                    : 'Attendance unavailable for editing'}
                </Typography>
              )}
              {usesFrozenAttendance &&
                !record.attendanceReadOnly &&
                record.canEditPunches !== false &&
                (['timeIn', 'timeOut'] as const).map((field) => {
                  const operation =
                    field === 'timeIn' ? 'inOperation' : 'outOperation';
                  const label = field === 'timeIn' ? 'Time in' : 'Time out';
                  const name = `attendance[${index}].${field}`;
                  const fieldError =
                    getIn(form.touched, name) && getIn(form.errors, name);
                  return (
                    <Stack key={field} spacing={1} sx={{ flex: 1 }}>
                      <TextField
                        select
                        size="small"
                        fullWidth
                        label={label}
                        disabled={blocked}
                        value={record[operation] ?? 'keep'}
                        onChange={(event) =>
                          form.setFieldValue(
                            `attendance[${index}].${operation}`,
                            event.target.value as PayslipPunchOperation
                          )
                        }
                      >
                        <MenuItem value="keep">
                          {record[field] ? `Keep ${record[field]}` : 'Keep empty'}
                        </MenuItem>
                        {record.canReplacePunches !== false && (
                          <MenuItem value="replace">Replace punch</MenuItem>
                        )}
                        <MenuItem value="clear">Clear punch</MenuItem>
                        {record.canRestoreOriginalPunches && (
                          <MenuItem value="restoreOriginal">
                            Restore original punch
                          </MenuItem>
                        )}
                      </TextField>
                      {record[operation] === 'replace' && (
                        <TextField
                          size="small"
                          fullWidth
                          label={`${label} school time`}
                          placeholder="HH:mm:ss"
                          name={name}
                          value={record[field]}
                          disabled={blocked}
                          onChange={form.handleChange}
                          onBlur={form.handleBlur}
                          error={!!fieldError}
                          helperText={fieldError || undefined}
                        />
                      )}
                    </Stack>
                  );
                })}
              {!usesFrozenAttendance &&
                (['timeIn', 'timeOut'] as const).map((field) => {
                  const name = `attendance[${index}].${field}`;
                  const fieldError =
                    getIn(form.touched, name) && getIn(form.errors, name);
                  return (
                    <TextField
                      key={field}
                      type="time"
                      size="small"
                      fullWidth
                      label={`${field === 'timeIn' ? 'Time in' : 'Time out'} (${dayjs(record.date).format('DD MMM')})`}
                      name={name}
                      value={record[field]}
                      disabled={blocked}
                      onChange={form.handleChange}
                      onBlur={form.handleBlur}
                      error={!!fieldError}
                      helperText={fieldError || undefined}
                      sx={{ minWidth: 0 }}
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                  );
                })}
            </Stack>
          </Stack>
        ))}
      </Stack>
      {!form.values.attendance.length && (
        <Typography variant="body2">
          No recorded attendance. Recalculation uses the existing payroll rules for
          missing attendance.
        </Typography>
      )}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <TextField
          label="Attendance date"
          type="date"
          size="small"
          value={newDate}
          disabled={blocked}
          onChange={(event) => setNewDate(event.target.value)}
          slotProps={{
            inputLabel: { shrink: true },
            htmlInput: {
              min: `${correction.sourceMonth}-01`,
              max: dayjs(`${correction.sourceMonth}-01`)
                .endOf('month')
                .format('YYYY-MM-DD'),
            },
          }}
        />
        <TextField
          label="Attendance"
          select
          size="small"
          value={newStatus}
          disabled={blocked}
          sx={{ minWidth: 170 }}
          onChange={(event) =>
            setNewStatus(
              Number(event.target.value) as PayslipCorrectionAttendance['status']
            )
          }
        >
          <MenuItem value="" disabled>
            Select attendance
          </MenuItem>
          <MenuItem value={0}>Present</MenuItem>
          <MenuItem value={1}>Half-day leave</MenuItem>
          <MenuItem value={2}>Full-day leave</MenuItem>
        </TextField>
        <Button
          size="small"
          disabled={blocked || !newDate || newStatus === ''}
          onClick={addAttendance}
        >
          Add attendance
        </Button>
      </Stack>
    </Stack>
  );
}
