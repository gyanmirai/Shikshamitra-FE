'use client';

import dayjs from 'dayjs';
import { CustomTabs } from 'src/components/custom-tabs';
import CustomizableTable from 'src/components/customizabaleTable';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import { PAYROLL_ISSUE_LABELS } from 'src/constants/payroll-issues';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import {
  Box,
  Tab,
  Alert,
  Stack,
  Button,
  Skeleton,
  TextField,
  Typography,
  DialogActions,
} from '@mui/material';

import { compareComponents } from './payslip-correction-lines';
import PayslipSettlementControls from './payslip-settlement-controls';
import { PayslipCorrectionLines } from './payslip-correction-line-fields';
import { PayslipCorrectionAttendanceFields } from './payslip-correction-attendance-fields';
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
    tab,
    setTab,
    pendingLine,
    setPendingLine,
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
                      <CustomTabs
                        density="compact"
                        value={tab}
                        onChange={(_, value: typeof tab) => setTab(value)}
                        aria-label="Correction details"
                        slotProps={{ flexContainer: { gap: 1 } }}
                        sx={{ borderRadius: 1 }}
                      >
                        <Tab value="attendance" label="Attendance" id="correction-tab-attendance" aria-controls="correction-panel-attendance" />
                        <Tab value="amounts" label="One-off amounts" id="correction-tab-amounts" aria-controls="correction-panel-amounts" />
                      </CustomTabs>
                      <Box role="tabpanel" id="correction-panel-attendance" aria-labelledby="correction-tab-attendance" hidden={tab !== 'attendance'}>
                        <PayslipCorrectionAttendanceFields
                          correction={correction}
                          form={form}
                          blocked={blocked}
                          usesFrozenAttendance={usesFrozenAttendance}
                          newDate={newDate}
                          setNewDate={setNewDate}
                          newStatus={newStatus}
                          setNewStatus={setNewStatus}
                          addAttendance={addAttendance}
                        />
                      </Box>
                      <Box role="tabpanel" id="correction-panel-amounts" aria-labelledby="correction-tab-amounts" hidden={tab !== 'amounts'}>
                        <PayslipCorrectionLines
                          key={correction.concurrencyStamp}
                          lines={form.values.lines}
                          original={correction.originalAdjustments}
                          sourceMonth={correction.sourceMonth}
                          paid={paid}
                          disabled={blocked}
                          onChange={(lines) => form.setFieldValue('lines', lines)}
                          onPending={setPendingLine}
                        />
                      </Box>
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
                              exportDisabled={form.dirty || pendingLine || blocked}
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
                              Recalculate to include your changes.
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
                            {(
                              [
                                ['Earnings', compareComponents(correction.originalEarningComponents, candidate.earningComponents)],
                                ['Employee deductions', compareComponents(correction.originalDeductionComponents, candidate.deductionComponents)],
                                ['Employer contributions', compareComponents(null, candidate.employerContributions)],
                              ] as const
                            )
                              .filter(([, components]) => components.length > 0)
                              .map(([label, components]) => (
                                <Stack key={label} spacing={0.5} flex={1}>
                                  <Typography variant="subtitle2">{label}</Typography>
                                  {components.map((item) => (
                                    <Typography key={item.name} variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                                      {item.name}: {item.text}
                                    </Typography>
                                  ))}
                                </Stack>
                              ))}
                          </Stack>
                          {!paid && (
                            <Typography variant="body2">
                              Reissuing changes this month&apos;s PF, ESI, professional tax and TDS reports. If you have
                              already filed returns for {dayjs(`${correction.sourceMonth}-01`).format('MMM YYYY')}, check
                              whether they need revising.
                            </Typography>
                          )}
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
              disabled={blocked || pendingAttendance || pendingLine}
            >
              {correction ? 'Recalculate' : 'Start correction'}
            </Button>
            {correction?.status === 'CALCULATED' && (
              <Button
                size="small"
                disabled={blocked || !canReview || form.dirty || pendingAttendance || pendingLine}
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
