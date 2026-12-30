'use client';

import { CustomTabs } from 'src/components/custom-tabs';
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

import PayslipSettlementControls from './payslip-settlement-controls';
import { PayslipCorrectionLines } from './payslip-correction-line-fields';
import { PayslipCorrectionComparison } from './payslip-correction-comparison';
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
  const { document, canEdit, disabledReason, onRetry } = props;
  const {
    history,
    error,
    correction,
    form,
    paid,
    blocked,
    saving,
    approvalMessage,
    attendance,
    settlement,
    editor,
    actions,
    confirmation,
  } = usePayslipCorrection(props);
  const { tab, setTab, pendingLine, setPendingLine } = editor;
  return (
    <>
      <CustomDialog
        open
        title="Correct payroll"
        maxWidth="md"
        handleClose={actions.close}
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
              {history.loading && (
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
              {history.showForm && (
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
                        <Tab
                          value="attendance"
                          label="Attendance"
                          id="correction-tab-attendance"
                          aria-controls="correction-panel-attendance"
                        />
                        <Tab
                          value="amounts"
                          label="One-off amounts"
                          id="correction-tab-amounts"
                          aria-controls="correction-panel-amounts"
                        />
                      </CustomTabs>
                      <Box
                        role="tabpanel"
                        id="correction-panel-attendance"
                        aria-labelledby="correction-tab-attendance"
                        hidden={tab !== 'attendance'}
                      >
                        <PayslipCorrectionAttendanceFields
                          correction={correction}
                          {...attendance}
                        />
                      </Box>
                      <Box
                        role="tabpanel"
                        id="correction-panel-amounts"
                        aria-labelledby="correction-tab-amounts"
                        hidden={tab !== 'amounts'}
                      >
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
                      <PayslipCorrectionComparison
                        correction={correction}
                        paid={paid}
                        dirty={form.dirty}
                        exportDisabled={form.dirty || pendingLine || blocked}
                      />
                    </>
                  )}
                  {paid && correction?.status === 'REVIEWED' && (
                    <PayslipSettlementControls correction={correction} {...settlement} />
                  )}
                  {history.previousCorrections.length > 0 && (
                    <Stack spacing={1}>
                      <Typography variant="subtitle2">Previous corrections</Typography>
                      {history.previousCorrections.map((item) => (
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
            <Button size="small" onClick={actions.close} disabled={saving}>
              Close
            </Button>
            {correction && (
              <Button size="small" disabled={blocked} onClick={actions.cancel}>
                Cancel correction
              </Button>
            )}
            <Button
              size="small"
              variant="outlined"
              type="submit"
              disabled={!actions.canRecalculate}
            >
              {correction ? 'Recalculate' : 'Start correction'}
            </Button>
            {correction?.status === 'CALCULATED' && (
              <Button size="small" disabled={!actions.canReview} onClick={actions.review}>
                Mark reviewed
              </Button>
            )}
            {!paid && correction?.status === 'REVIEWED' && (
              <Button
                size="small"
                variant="contained"
                disabled={!actions.canApply}
                onClick={actions.apply}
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
