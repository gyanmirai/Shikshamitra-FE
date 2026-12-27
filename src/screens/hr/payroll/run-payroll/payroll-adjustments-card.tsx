import { useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import { useGetPayrollAdjustmentEarningOptionsQuery } from 'src/redux/runPayroll/runPayrollApi';
import {
  Box,
  Card,
  Chip,
  Grid,
  Stack,
  Button,
  Tooltip,
  MenuItem,
  TextField,
  IconButton,
  Typography,
} from '@mui/material';

import { manualTdsReason } from './salary-tds';
import { SalaryTdsFields } from './salary-tds-fields';
import {
  newAdjustment,
  type AdjustmentType,
  getPayrollAdjustmentSourceLabel,
  isSystemGeneratedPayrollAdjustment,
} from './run-payroll-adjustment-utils';

import type { PayrollAdjustment, usePayrollCommands } from './use-payroll-commands';

type Props = {
  activeRow: {
    status: 'PENDING' | 'REVIEWED' | 'SUBMITTED' | 'LOCKED';
    payrollAdjustments: PayrollAdjustment[];
  };
  activeRowIsCurrent: boolean;
  canAdjustPayroll: boolean;
  adjustments: ReturnType<typeof usePayrollCommands>['adjustments'];
};

export function PayrollAdjustmentsCard({
  activeRow,
  activeRowIsCurrent,
  canAdjustPayroll,
  adjustments,
}: Props) {
  const {
    tds,
    activeRowCanAdjust,
    amountError,
    setAmountTouched,
    adjustmentDraft,
    setAdjustmentDraft,
    editingAdjustmentId,
    createAdjustmentLoading,
    updateAdjustmentLoading,
    deleteAdjustmentLoading,
    addPayrollAdjustment,
    removePayrollAdjustment,
    startEditingAdjustment,
    cancelEditingAdjustment,
  } = adjustments;
  const [removal, setRemoval] = useState<PayrollAdjustment | null>(null);
  const pending = activeRowCanAdjust && removal
    ? activeRow.payrollAdjustments.find(
        (item) => item.id === removal.id && item.name === removal.name &&
          item.amount === removal.amount && item.isEarning === removal.isEarning &&
          item.reason === removal.reason && !isSystemGeneratedPayrollAdjustment(item)
      )
    : undefined;
  if (removal && !pending) setRemoval(null);
  const earningOptions = useGetPayrollAdjustmentEarningOptionsQuery(undefined, {
    skip: !activeRowCanAdjust || adjustmentDraft.type !== 'earning',
  });
  return (
    <Card variant="outlined" sx={{ p: { xs: 1, sm: 1.25 } }}>
      <Stack spacing={{ xs: 1, sm: 1.25 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="subtitle2">Payroll-only adjustments</Typography>
          <Chip size="small" label={`${activeRow.payrollAdjustments.length}`} variant="outlined" />
        </Stack>
        {activeRow.payrollAdjustments.length ? (
          <Stack spacing={0.75}>
            {activeRow.payrollAdjustments.map((adjustment) => {
              const isSystemGenerated = isSystemGeneratedPayrollAdjustment(adjustment);
              const sourceLabel = getPayrollAdjustmentSourceLabel(adjustment);

              return (
                <Stack
                  key={adjustment.id}
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1}
                  sx={{ minWidth: 0 }}
                >
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={600} noWrap>
                        {adjustment.name}
                      </Typography>
                      {isSystemGenerated ? (
                        <Chip size="small" label={sourceLabel} color="warning" variant="outlined" />
                      ) : null}
                    </Stack>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {adjustment.reason}
                    </Typography>
                  </Box>
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={0.5}
                    sx={{ flexShrink: 0, minWidth: 0 }}
                  >
                    <Chip
                      size="small"
                      color={adjustment.isEarning ? 'success' : 'error'}
                      variant="outlined"
                      label={`${adjustment.isEarning ? '+' : '-'}${formatPayrollCurrency(adjustment.amount)}`}
                      sx={{
                        maxWidth: { xs: 140, sm: 180 },
                        '& .MuiChip-label': {
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        },
                      }}
                    />
                    {activeRowCanAdjust ? (
                      <>
                        <Tooltip
                          title={
                            isSystemGenerated ? 'System-generated adjustment' : 'Edit adjustment'
                          }
                        >
                          <span>
                            <IconButton
                              size="small"
                              aria-label="Edit adjustment"
                              disabled={
                                isSystemGenerated ||
                                updateAdjustmentLoading ||
                                deleteAdjustmentLoading
                              }
                              onClick={() => startEditingAdjustment(adjustment)}
                            >
                              <Iconify icon="solar:pen-linear" width={16} />
                            </IconButton>
                          </span>
                        </Tooltip>
                        <Tooltip
                          title={
                            isSystemGenerated ? 'System-generated adjustment' : 'Remove adjustment'
                          }
                        >
                          <span>
                            <IconButton
                              size="small"
                              aria-label="Remove adjustment"
                              disabled={isSystemGenerated || deleteAdjustmentLoading}
                              onClick={() => setRemoval(adjustment)}
                            >
                              <Iconify icon="solar:trash-bin-trash-linear" width={16} />
                            </IconButton>
                          </span>
                        </Tooltip>
                      </>
                    ) : null}
                  </Stack>
                </Stack>
              );
            })}
          </Stack>
        ) : (
          <Typography variant="caption" color="text.secondary">
            No payroll-only adjustments.
          </Typography>
        )}
        {!activeRowIsCurrent ? (
          <Typography variant="caption" color="text.secondary">
            Adjustments require this employee&apos;s current preview row to be loaded.
          </Typography>
        ) : null}
        {activeRow.status === 'LOCKED' ? (
          <Typography variant="caption" color="text.secondary">
            Locked payroll rows cannot be adjusted.
          </Typography>
        ) : activeRow.status !== 'REVIEWED' ? (
          <Typography variant="caption" color="text.secondary">
            Mark this payroll row reviewed before adding payroll-only adjustments.
          </Typography>
        ) : !canAdjustPayroll ? (
          <Typography variant="caption" color="text.secondary">
            You do not have permission to change payroll-only adjustments.
          </Typography>
        ) : (
          <Grid container spacing={1}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                fullWidth
                size="small"
                label="Name"
                error={Boolean(adjustments.nameError)}
                helperText={adjustments.nameError}
                slotProps={{ htmlInput: { maxLength: 100 } }}
                disabled={Boolean(tds)}
                value={adjustmentDraft.name}
                onChange={(event) =>
                  setAdjustmentDraft((prev) => ({
                    ...prev,
                    name: event.target.value,
                  }))
                }
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField
                select
                fullWidth
                size="small"
                label="Type"
                value={adjustmentDraft.type}
                onChange={(event) => {
                  const type = event.target.value as AdjustmentType;
                  setAmountTouched(false);
                  setAdjustmentDraft((prev) =>
                    [prev.type, type].some((item) => item === 'tds' || item === 'manualTds')
                      ? newAdjustment(type)
                      : { ...prev, type }
                  );
                }}
              >
                <MenuItem value="earning">Earning</MenuItem>
                <MenuItem value="deduction">Deduction</MenuItem>
                {adjustments.supportsTdsCalculation && <MenuItem value="tds">Salary TDS</MenuItem>}
                <MenuItem value="manualTds">Manual salary TDS</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <NumericFormatCustom
                fullWidth
                size="small"
                name="amount"
                label="Amount"
                roundToWholeRupees={false}
                allowNegative
                valueIsNumericString
                disabled={Boolean(tds)}
                value={tds ? String(tds.amount ?? '') : adjustmentDraft.amount}
                isAllowed={() => true}
                onValueChange={({ value }, { source }) => {
                  if (source === 'event')
                    setAdjustmentDraft((prev) => ({ ...prev, amount: value }));
                }}
                onBlur={() => setAmountTouched(true)}
                error={Boolean(amountError)}
                helperText={amountError}
              />
            </Grid>
            {tds && (
              <Grid size={12}>
                <SalaryTdsFields
                  draft={adjustmentDraft.tds}
                  result={tds}
                  onChange={(change) => setAdjustmentDraft((prev) => ({ ...prev, tds: { ...prev.tds, ...change } }))}
                />
              </Grid>
            )}
            {adjustmentDraft.type === 'earning' && (
              <Grid size={12}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Earning component"
                  value={adjustmentDraft.earningComponentId}
                  onChange={(event) => setAdjustmentDraft((prev) => ({ ...prev, earningComponentId: event.target.value }))}
                  helperText={earningOptions.isError ? 'Unable to load earning components. Retry before choosing a classified earning.' : 'Choose a configured component to apply its statutory wage classification.'}
                  disabled={earningOptions.isFetching || earningOptions.isError}
                >
                  <MenuItem value="">Custom earning</MenuItem>
                  {earningOptions.data?.map((option) => <MenuItem key={option.id} value={option.id}>{option.name}</MenuItem>)}
                </TextField>
              </Grid>
            )}
            <Grid size={12}>
              <TextField
                fullWidth
                size="small"
                label="Reason"
                slotProps={{ htmlInput: { maxLength: 500 } }}
                helperText={adjustmentDraft.type === 'manualTds' && manualTdsReason}
                value={adjustmentDraft.reason}
                onChange={(event) =>
                  setAdjustmentDraft((prev) => ({
                    ...prev,
                    reason: event.target.value,
                  }))
                }
              />
            </Grid>
            <Grid size={12}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <Button
                  size="small"
                  variant="contained"
                  loading={createAdjustmentLoading || updateAdjustmentLoading}
                  disabled={!activeRowCanAdjust || Boolean(adjustments.nameError) || Boolean(tds && (!tds.amount || !tds.input?.confirmedResidentSalaryOnly))}
                  startIcon={
                    <Iconify
                      icon={editingAdjustmentId ? 'solar:diskette-bold' : 'solar:add-circle-bold'}
                    />
                  }
                  onClick={addPayrollAdjustment}
                  sx={{ width: { xs: '100%', sm: 'auto' } }}
                >
                  {editingAdjustmentId ? 'Save adjustment' : 'Add adjustment'}
                </Button>
                {editingAdjustmentId ? (
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={cancelEditingAdjustment}
                    sx={{ width: { xs: '100%', sm: 'auto' } }}
                  >
                    Cancel
                  </Button>
                ) : null}
              </Stack>
            </Grid>
          </Grid>
        )}
      </Stack>
      {pending && (
        <ConfirmDialog
          open
          title="Remove adjustment?"
          icon="warning"
          onClose={() => setRemoval(null)}
          content={
            <Typography variant="body2">
              Remove <strong>{pending.name}</strong> ({formatPayrollCurrency(pending.amount)}{' '}
              {pending.isEarning ? 'earning' : 'deduction'}) from this month’s payroll?
            </Typography>
          }
          action={
            <Button
              size="small"
              variant="contained"
              color="error"
              disabled={deleteAdjustmentLoading || updateAdjustmentLoading || createAdjustmentLoading}
              onClick={() => {
                setRemoval(null);
                removePayrollAdjustment(pending.id);
              }}
            >
              Remove
            </Button>
          }
        />
      )}
    </Card>
  );
}
