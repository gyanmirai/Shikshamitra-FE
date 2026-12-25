'use client';

import type { PayslipPunchOperation, PayslipCorrectionAttendance } from 'src/redux/hr/payslip-api';

import dayjs from 'dayjs';
import { getIn } from 'formik';
import CustomizableTable from 'src/components/customizabaleTable';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { PAYROLL_ISSUE_LABELS } from 'src/constants/payroll-issues';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Box,
  Alert,
  Stack,
  Button,
  Skeleton,
  MenuItem,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';

import PayslipSettlementControls from './payslip-settlement-controls';
import { usePayslipCorrection, type PayslipCorrectionProps } from './use-payslip-correction';

const statuses = {
  DRAFT: 'Draft',
  CALCULATED: 'Calculated',
  REVIEWED: 'Reviewed',
  APPLIED: 'Applied',
  CANCELLED: 'Cancelled',
};

export default function PayslipCorrectionDialog(props: PayslipCorrectionProps) {
  const { document, canEdit, canReview, disabledReason, onRetry, onClose } = props;
  const {
    previousCorrections,
    history,
    error,
    setSettlementBusy,
    setSettlementDirty,
    paid,
    newDate,
    setNewDate,
    newStatus,
    setNewStatus,
    saved,
    correction,
    usesFrozenAttendance,
    form,
    saving,
    pendingAttendance,
    blockingHistoryLoad,
    requestNavigation,
    confirmation,
    close,
    action,
    candidate,
    attentionIssues,
    blocked,
    completionBlocked,
    approvalMessage,
    addAttendance,
  } = usePayslipCorrection(props);
  return (
    <>
      <CustomDialog
        open
        title="Correct payroll"
        maxWidth="md"
        handleClose={close}
        disableClose={saving}
        guardUnsavedChanges={false}
        hasForm={false}
      >
        <form onSubmit={form.handleSubmit}>
          <DialogScrollContent>
            <Stack spacing={2}>
              {disabledReason && (
                <Stack direction="row" spacing={1} alignItems="center">
                  <Typography variant="body2" role="status">
                    {disabledReason}
                  </Typography>
                  {onRetry && (
                    <Button size="small" disabled={saving} onClick={onRetry}>
                      Retry
                    </Button>
                  )}
                </Stack>
              )}
              {blockingHistoryLoad && (
                <Stack aria-label="Loading correction">
                  <Skeleton height={48} />
                  <Skeleton height={180} />
                </Stack>
              )}
              {history.isError && (
                <Alert
                  severity="error"
                  action={
                    <Button size="small" disabled={saving} onClick={() => history.refetch()}>
                      Retry
                    </Button>
                  }
                >
                  Correction history could not be refreshed.
                </Alert>
              )}
              {error && <Alert severity="error">{error}</Alert>}
              {approvalMessage && (
                <Typography variant="body2" role="status">
                  {approvalMessage}
                </Typography>
              )}
              {!canEdit && !correction && history.isSuccess && (
                <Typography variant="body2" role="status">
                  No correction is waiting for this payslip.
                </Typography>
              )}
              {!blockingHistoryLoad && (!history.isError || saved || form.dirty) && (
                <>
                  <TextField
                    label="Correction reason"
                    size="small"
                    name="reason"
                    multiline
                    minRows={2}
                    value={form.values.reason}
                    onChange={form.handleChange}
                    onBlur={form.handleBlur}
                    disabled={blocked || !!correction}
                    error={!!(form.touched.reason && form.errors.reason)}
                    helperText={form.touched.reason && form.errors.reason}
                  />
                  {correction && (
                    <>
                      <Typography variant="body2">
                        {statuses[correction.status]} · Original revision {document.revision}{' '}
                        {paid ? 'remains paid and unchanged.' : 'remains issued until reissue.'}
                      </Typography>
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
                      {candidate && (
                        <>
                          <Box
                            role="region"
                            aria-label="Correction comparison"
                            tabIndex={0}
                            sx={{ minWidth: 0 }}
                          >
                            <CustomizableTable
                              tableId="hr-payslip-correction-comparison"
                              tableTitle="Correction comparison"
                              noDataText="No changes to compare."
                              variant="embedded"
                              showColumns
                              showExport
                              showFullScreen
                              exportScope="all"
                              isSearch={false}
                              isFilter={false}
                              isPagination={false}
                              isShowedDense={false}
                              exportDisabled={form.dirty || blocked}
                              columns={[
                                { id: 'label', label: 'Amount', minWidth: 180 },
                                {
                                  filterType: 'number',
                                  id: 'before',
                                  label: 'Issued',
                                  valueType: 'money',
                                  align: 'right',
                                  render: formatPayrollCurrency,
                                },
                                {
                                  filterType: 'number',
                                  id: 'after',
                                  label: 'Recalculated',
                                  valueType: 'money',
                                  align: 'right',
                                  render: formatPayrollCurrency,
                                },
                              ]}
                              data={[
                                {
                                  id: 'gross',
                                  label: 'Earned gross',
                                  before: correction.originalEarnings,
                                  after: candidate.totalEarnings,
                                },
                                {
                                  id: 'deductions',
                                  label: 'Employee deductions',
                                  before: correction.originalDeductions,
                                  after: candidate.totalDeduction,
                                },
                                {
                                  id: 'net',
                                  label: 'Net pay',
                                  before: correction.originalNetPay,
                                  after: candidate.netPay,
                                },
                                {
                                  id: 'cost',
                                  label: 'School cost',
                                  before: correction.originalEmployerCost,
                                  after: candidate.employerCost,
                                },
                              ]}
                            />
                          </Box>
                          {form.dirty && (
                            <Typography variant="body2">
                              Recalculate to include your attendance changes.
                            </Typography>
                          )}
                          {!!attentionIssues.length && (
                            <Alert
                              severity={
                                attentionIssues.some(
                                  (code) => PAYROLL_ISSUE_LABELS[code]?.severity === 'CRITICAL'
                                )
                                  ? 'error'
                                  : 'warning'
                              }
                              sx={{ overflowWrap: 'anywhere' }}
                            >
                              Payroll issues:{' '}
                              {attentionIssues
                                .map((code) => PAYROLL_ISSUE_LABELS[code]?.label || code)
                                .join(', ')}
                            </Alert>
                          )}
                          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                            {[
                              ['Earnings', candidate.earningComponents],
                              ['Employee deductions', candidate.deductionComponents],
                              ['Employer contributions', candidate.employerContributions],
                            ]
                              .filter(
                                ([, components]) =>
                                  (components as { name: string; amount: number }[]).length > 0
                              )
                              .map(([label, components]) => (
                                <Stack key={label as string} spacing={0.5} flex={1}>
                                  <Typography variant="subtitle2">{label as string}</Typography>
                                  {(components as { name: string; amount: number }[]).map(
                                    (item, index) => (
                                      <Typography key={`${item.name}-${index}`} variant="body2">
                                        {item.name}: {formatPayrollCurrency(item.amount)}
                                      </Typography>
                                    )
                                  )}
                                </Stack>
                              ))}
                          </Stack>
                        </>
                      )}
                    </>
                  )}
                  {paid && correction?.status === 'REVIEWED' && (
                    <PayslipSettlementControls
                      correction={correction}
                      disabled={completionBlocked}
                      onSettled={onClose}
                      onBusy={setSettlementBusy}
                      onDirty={setSettlementDirty}
                    />
                  )}
                  {previousCorrections.length > 0 && (
                    <Stack spacing={1}>
                      <Typography variant="subtitle2">Previous corrections</Typography>
                      {previousCorrections.map((item) => (
                        <Typography key={item.id} variant="body2">
                          {statuses[item.status]} · {item.reason}
                        </Typography>
                      ))}
                    </Stack>
                  )}
                </>
              )}
            </Stack>
          </DialogScrollContent>
          <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
            <Button size="small" onClick={close} disabled={saving}>
              Close
            </Button>
            {correction && (
              <Button
                size="small"
                disabled={blocked}
                onClick={() =>
                  requestNavigation(() => {
                    action('cancel');
                  })
                }
              >
                Cancel correction
              </Button>
            )}
            <Button
              size="small"
              variant="outlined"
              type="submit"
              disabled={blocked || pendingAttendance}
            >
              {correction ? 'Recalculate' : 'Start correction'}
            </Button>
            {correction?.status === 'CALCULATED' && (
              <Button
                size="small"
                disabled={blocked || !canReview || form.dirty || pendingAttendance}
                onClick={() => action('review')}
              >
                Mark reviewed
              </Button>
            )}
            {!paid && correction?.status === 'REVIEWED' && (
              <Button
                size="small"
                variant="contained"
                disabled={completionBlocked}
                onClick={() => action('apply')}
              >
                Reissue payslip
              </Button>
            )}
          </DialogActions>
        </form>
      </CustomDialog>
      {confirmation}
    </>
  );
}
