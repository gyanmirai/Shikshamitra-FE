import type { PayslipCorrectionLine } from 'src/redux/hr/payslip-api';

import { useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import {
  useHasSalaryTdsRulesQuery,
  useGetPayrollAdjustmentEarningOptionsQuery,
} from 'src/redux/runPayroll/runPayrollApi';
import {
  Box,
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

import { isIncomeTaxLine } from './payslip-correction-lines';
import { useSalaryTds } from '../run-payroll/use-salary-tds';
import { SalaryTdsFields } from '../run-payroll/salary-tds-fields';
import { SALARY_TDS, isSalaryTdsName, reservedTdsName, manualTdsReason, MANUAL_SALARY_TDS } from '../run-payroll/salary-tds';
import {
  newAdjustment,
  adjustmentType,
  getAdjustmentAmountError,
  getPayrollAdjustmentSourceLabel,
} from '../run-payroll/run-payroll-adjustment-utils';

import type { CorrectionLineDraft } from './payslip-correction-lines';

type Props = {
  lines: CorrectionLineDraft[];
  original: PayslipCorrectionLine[];
  sourceMonth: string;
  paid: boolean;
  disabled: boolean;
  onChange: (lines: CorrectionLineDraft[]) => void;
  onPending: (pending: boolean) => void;
};
type Editor = ReturnType<typeof newAdjustment> & { key: string | null };
const emptyEditor: Editor = { key: null, ...newAdjustment() };

export function PayslipCorrectionLines({
  lines,
  original,
  sourceMonth,
  paid,
  disabled,
  onChange,
  onPending,
}: Props) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [checked, setChecked] = useState(false);
  const pending = editor !== null;
  useEffect(() => {
    onPending(pending);
    return () => onPending(false);
  }, [pending, onPending]);
  const options = useGetPayrollAdjustmentEarningOptionsQuery(undefined, {
    skip: disabled || editor?.type !== 'earning',
  });
  const rules = useHasSalaryTdsRulesQuery(sourceMonth, { skip: paid || !editor || disabled });
  const supportsTdsCalculation = rules.currentData === true && !rules.isError;
  const tds = useSalaryTds(sourceMonth, editor?.type === 'tds' ? editor.tds : undefined);
  const editing = lines.find((line) => line.key === editor?.key);
  const open = (next: Editor | null) => {
    setEditor(next);
    setChecked(false);
  };
  const update = (change: Partial<Editor>) => setEditor((value) => value && { ...value, ...change });

  // A paid payslip can only refund a deduction, so its issued total is the limit.
  const paidLimit =
    paid && editor?.type === 'deduction'
      ? original
          .filter((line) => !line.isEarning && line.name === editing?.name)
          .reduce((sum, line) => sum + line.amount, 0) -
        lines
          .filter((line) => !line.isEarning && line.name === editing?.name && line !== editing)
          .reduce((sum, line) => sum + line.amount, 0)
      : null;
  const amountError =
    !editor || tds
      ? ''
      : getAdjustmentAmountError(editor.amount) ||
        (paidLimit !== null && Number(editor.amount) > paidLimit
          ? `Enter ${formatPayrollCurrency(paidLimit)} or less. Add increases to the next open payroll.`
          : '');
  const manual = editor?.type === 'manualTds';
  const nameError = !editor?.name.trim() ? 'Enter a name.' :
    editor.type === 'deduction' && isSalaryTdsName(editor.name) ? reservedTdsName : '';
  const reasonError = !editor?.reason.trim() ? 'Enter a reason.' : '';
  const duplicateTax =
    !!editor &&
    editor.type !== 'earning' &&
    (manual || !!tds || isSalaryTdsName(editor.name)) &&
    lines.some((line) => line !== editing && isIncomeTaxLine(line));

  const save = () => {
    setChecked(true);
    if (!editor || disabled || nameError || reasonError || amountError || duplicateTax) return;
    if (tds && (!tds.amount || !tds.input?.confirmedResidentSalaryOnly)) return;
    const line: CorrectionLineDraft = {
      key: editing?.key ?? crypto.randomUUID(),
      id: editing?.id,
      description: editing?.description ?? null,
      name: editor.name.trim(),
      amount: tds?.amount ?? Number(editor.amount),
      isEarning: editor.type === 'earning',
      earningComponentId: (editor.type === 'earning' && editor.earningComponentId) || null,
      reason: editor.reason.trim(),
      sourceType: tds ? SALARY_TDS : manual ? MANUAL_SALARY_TDS : null,
      isSystemGenerated: false,
      ...(tds?.input && { salaryTds: tds.input }),
    };
    onChange(editing ? lines.map((item) => (item === editing ? line : item)) : [...lines, line]);
    open(null);
  };
  const edit = (line: CorrectionLineDraft) =>
    open({
      ...emptyEditor,
      key: line.key,
      type: adjustmentType(line),
      name: line.name,
      amount: String(line.amount),
      earningComponentId: line.earningComponentId ?? '',
      reason: line.reason,
    });
  const readOnlyReason = (line: CorrectionLineDraft) =>
    line.isSystemGenerated
      ? 'Payroll calculated this amount. Correct it at its source.'
      : paid && isIncomeTaxLine(line)
        ? 'This payslip is already paid. Adjust TDS in the next open payroll.'
        : '';

  return (
    <Stack spacing={1.5}>
      {paid && (
        <Typography variant="body2">
          This payslip is already paid, so differences go into a later payroll. You can change
          earnings and reduce or remove deductions. Add new deductions and TDS changes to the next
          open payroll.
        </Typography>
      )}
      {!lines.length && <Typography variant="body2">No one-off amounts.</Typography>}
      {lines.map((line) => {
        const reason = readOnlyReason(line);
        return (
          <Stack key={line.key} direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
            <Box sx={{ minWidth: 0, flex: 1, overflowWrap: 'anywhere' }}>
              <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="body2" fontWeight={600}>
                  {line.name}
                </Typography>
                {line.isSystemGenerated && (
                  <Chip
                    size="small"
                    variant="outlined"
                    label={getPayrollAdjustmentSourceLabel(line)}
                  />
                )}
              </Stack>
              <Typography variant="caption" color="text.secondary">
                {line.reason}
              </Typography>
            </Box>
            <Typography variant="body2" sx={{ flexShrink: 0 }}>
              {line.isEarning ? '+' : '-'}
              {formatPayrollCurrency(line.amount)}
            </Typography>
            {(['Edit', 'Remove'] as const).map((command) => (
              <Tooltip key={command} title={reason || `${command} ${line.name}`}>
                <span>
                  <IconButton
                    size="small"
                    aria-label={`${command} ${line.name}`}
                    disabled={disabled || pending || !!reason}
                    onClick={() =>
                      command === 'Edit'
                        ? edit(line)
                        : onChange(lines.filter((item) => item !== line))
                    }
                  >
                    <Iconify
                      icon={command === 'Edit' ? GlobalIcons.edit : GlobalIcons.delete}
                      width={16}
                    />
                  </IconButton>
                </span>
              </Tooltip>
            ))}
          </Stack>
        );
      })}
      {!editor && (
        <Button
          size="small"
          variant="outlined"
          disabled={disabled}
          onClick={() => open(emptyEditor)}
          sx={{ alignSelf: 'flex-start' }}
        >
          Add amount
        </Button>
      )}
      {editor && (
        <Grid container spacing={2} sx={{ pt: 1 }} role="group" aria-label={editing ? `Edit ${editing.name}` : 'Add amount'}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              select
              fullWidth
              size="small"
              label="Type"
              value={editor.type}
              disabled={disabled || !!editing}
              onChange={(event) => {
                const type = event.target.value as Editor['type'];
                update(newAdjustment(type));
              }}
            >
              <MenuItem value="earning">Earning</MenuItem>
              {(!paid || editor.type === 'deduction') && (
                <MenuItem value="deduction">Deduction</MenuItem>
              )}
              {!paid && supportsTdsCalculation && <MenuItem value="tds">Salary TDS</MenuItem>}
              {!paid && <MenuItem value="manualTds">Manual salary TDS</MenuItem>}
            </TextField>
          </Grid>
          {editor.type === 'earning' && (
            <Grid size={{ xs: 12, sm: 8 }}>
              <TextField
                select
                fullWidth
                size="small"
                label="Earning component"
                value={
                  options.data?.some((option) => option.id === editor.earningComponentId)
                    ? editor.earningComponentId
                    : ''
                }
                disabled={disabled || options.isFetching || options.isError}
                slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
                helperText={
                  options.isError
                    ? 'Earning components could not be loaded.'
                    : 'Choose a component so ESI uses its saved setting.'
                }
                onChange={(event) => {
                  const option = options.data?.find((item) => item.id === event.target.value);
                  update({
                    earningComponentId: option?.id ?? '',
                    ...(option && !editor.name.trim() && { name: option.name }),
                  });
                }}
              >
                <MenuItem value="">Custom earning</MenuItem>
                {options.data?.map((option) => (
                  <MenuItem key={option.id} value={option.id}>
                    {option.name}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          )}
          {tds && (
            <Grid size={12}>
              <SalaryTdsFields
                draft={editor.tds}
                result={tds}
                onChange={(change) => update({ tds: { ...editor.tds, ...change } })}
              />
            </Grid>
          )}
          <Grid size={{ xs: 12, sm: 8 }}>
            <TextField
              fullWidth
              required
              size="small"
              label="Name"
              value={editor.name}
              disabled={disabled || !!tds || (paid && editor.type === 'deduction')}
              error={checked && !!(nameError || duplicateTax)}
              helperText={
                checked &&
                (duplicateTax ? 'This payslip already has TDS. Edit that amount instead.' : nameError)
              }
              slotProps={{ htmlInput: { maxLength: 100 } }}
              onChange={(event) => update({ name: event.target.value })}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <NumericFormatCustom
              fullWidth
              required
              size="small"
              name="amount"
              label="Amount"
              roundToWholeRupees={false}
              allowNegative
              valueIsNumericString
              isAllowed={() => true}
              disabled={disabled || !!tds}
              value={tds ? String(tds.amount ?? '') : editor.amount}
              onValueChange={({ value }, { source }) => {
                if (source === 'event') update({ amount: value });
              }}
              error={checked && !!amountError}
              helperText={checked && amountError}
            />
          </Grid>
          <Grid size={12}>
            <TextField
              fullWidth
              required
              size="small"
              label="Reason"
              value={editor.reason}
              disabled={disabled}
              error={checked && !!reasonError}
              helperText={(checked && reasonError) || (manual && manualTdsReason)}
              slotProps={{ htmlInput: { maxLength: 500 } }}
              onChange={(event) => update({ reason: event.target.value })}
            />
          </Grid>
          <Grid size={12}>
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="contained"
                disabled={disabled || (!!tds && (!tds.amount || !tds.input?.confirmedResidentSalaryOnly))}
                onClick={save}
              >
                Save amount
              </Button>
              <Button size="small" disabled={disabled} onClick={() => open(null)}>
                Discard amount
              </Button>
            </Stack>
          </Grid>
        </Grid>
      )}
    </Stack>
  );
}
