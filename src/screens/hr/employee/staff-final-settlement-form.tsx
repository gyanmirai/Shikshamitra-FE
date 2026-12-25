'use client';

import type { FormikErrors, FormikTouched } from 'formik';
import type { FinalSettlement, SaveFinalSettlement } from 'src/redux/hr/staff-final-settlement-api';

import dayjs from 'dayjs';
import * as Yup from 'yup';
import { useFormik } from 'formik';
import { useRef, useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { formatPayrollCurrency } from 'src/utils/payroll-currency';
import NumericFormatCustom from 'src/components/custom-numeric-format';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { useGetPayrollAdjustmentEarningOptionsQuery } from 'src/redux/runPayroll/runPayrollApi';
import {
  FinalSettlementNotice,
  useSaveStaffFinalSettlementMutation,
} from 'src/redux/hr/staff-final-settlement-api';
import {
  Grid,
  Alert,
  Stack,
  Button,
  MenuItem,
  TextField,
  IconButton,
  Typography,
  DialogActions,
} from '@mui/material';

const maxLines = 10;

export const formatDays = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

type LineValues = {
  key: number;
  type: 'due' | 'recovery';
  name: string;
  amount: string;
  reason: string;
  earningComponentId: string;
};

type SettlementValues = {
  leaveDays: string;
  leaveComponentId: string;
  notice: number;
  noticeDays: string;
  noticeComponentId: string;
  lines: LineValues[];
};

const dayCount = Yup.string().matches(/^\d+(\.\d{1,2})?$/, {
  message: 'Enter days with up to two decimal places.',
  excludeEmptyString: true,
});

const settlementSchema = (available: number, hasRate: boolean) =>
  Yup.object({
    leaveDays: dayCount.test(
      'available',
      `Only ${available} unused leave days can be paid.`,
      (value) => !value || Number(value) <= available
    ),
    noticeDays: Yup.string().when('notice', ([notice]) =>
      Number(notice) === FinalSettlementNotice.None
        ? Yup.string()
        : dayCount
            .required('Enter the notice days.')
            .test(
              'range',
              'Enter between 0.01 and 366 days.',
              (value) => Number(value) > 0 && Number(value) <= 366
            )
            .test('rate', 'The daily rate is unavailable.', () => hasRate)
    ),
    lines: Yup.array().of(
      Yup.object({
        name: Yup.string().trim().max(128, 'Use up to 128 characters.').required('Enter a name.'),
        amount: Yup.string()
          .required('Enter an amount.')
          .test(
            'amount',
            'Enter an amount above zero with up to two decimal places.',
            (value) =>
              /^\d+(\.\d{1,2})?$/.test(value ?? '') &&
              Number(value) > 0 &&
              Number(value) < 100_000_000
          ),
        reason: Yup.string()
          .trim()
          .max(512, 'Use up to 512 characters.')
          .required('Enter a reason.'),
      })
    ),
  });

const toValues = ({
  current,
  locked,
  suggestedLeaveDays,
  noticeDaysShort,
}: FinalSettlement): SettlementValues => ({
  leaveDays: String((current ? current.leaveDays : suggestedLeaveDays) || ''),
  leaveComponentId: current?.leaveComponentId ?? '',
  notice: current?.notice ?? FinalSettlementNotice.None,
  noticeDays: String((current ? current.noticeDays : !locked.length && noticeDaysShort) || ''),
  noticeComponentId: current?.noticeComponentId ?? '',
  lines: (current?.lines ?? []).map((line, key) => ({
    key,
    type: line.isEarning ? 'due' : 'recovery',
    name: line.name,
    amount: String(line.amount),
    reason: line.reason,
    earningComponentId: line.earningComponentId ?? '',
  })),
});

const toSettlementRequest = (
  values: SettlementValues,
  concurrencyStamp: string | null
): SaveFinalSettlement => ({
  concurrencyStamp,
  leaveDays: Number(values.leaveDays || 0),
  leaveComponentId: values.leaveComponentId || null,
  notice: values.notice as SaveFinalSettlement['notice'],
  noticeDays: values.notice === FinalSettlementNotice.None ? 0 : Number(values.noticeDays),
  noticeComponentId: values.noticeComponentId || null,
  lines: values.lines.map((line) => ({
    name: line.name.trim(),
    amount: Number(line.amount),
    isEarning: line.type === 'due',
    reason: line.reason.trim(),
    earningComponentId: (line.type === 'due' && line.earningComponentId) || null,
  })),
});

const estimateTotal = (request: SaveFinalSettlement, dailyRate: number) => {
  const notice = { 0: 0, 1: -1, 2: 1 }[request.notice] * request.noticeDays;
  return request.lines.reduce(
    (total, line) => total + (line.isEarning ? line.amount : -line.amount),
    (request.leaveDays + notice) * dailyRate
  );
};

type StaffFinalSettlementFormProps = {
  employeeId: string;
  employeeName: string;
  settlement: FinalSettlement;
  payMonthLabel: string;
  handleClose: () => void;
};

export function StaffFinalSettlementForm({
  employeeId,
  employeeName,
  settlement,
  payMonthLabel,
  handleClose,
}: StaffFinalSettlementFormProps) {
  const { dailyRate, leaveDaysAvailable, agreedNoticeDays, noticeGivenOn, noticeDaysShort } =
    settlement;
  // Keep the version the draft started from, so a change by someone else is reported.
  const [stamp] = useState(settlement.current?.concurrencyStamp ?? null);
  const nextKey = useRef(settlement.current?.lines.length ?? 0);
  const [save, { isLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSaveStaffFinalSettlementMutation,
  });
  const earningOptions = useGetPayrollAdjustmentEarningOptionsQuery();
  const [initialValues] = useState(() => toValues(settlement));
  const {
    values,
    errors,
    touched,
    dirty,
    submitCount,
    handleBlur,
    handleChange,
    handleSubmit,
    setFieldValue,
  } = useFormik<SettlementValues>({
    initialValues,
    validationSchema: settlementSchema(leaveDaysAvailable, dailyRate !== null),
    onSubmit: async (form) => {
      const body = toSettlementRequest(form, stamp);
      if (!body.leaveDays && !body.noticeDays && !body.lines.length) return;
      try {
        await save({ employeeId, body }).unwrap();
        shikshaMitraToast.success({
          message: `Final settlement added to the ${payMonthLabel} payroll.`,
        });
        handleClose();
      } catch {
        // The shared mutation hook shows the failure and the form keeps its values.
      }
    },
  });
  const request = toSettlementRequest(values, stamp);
  const isEmpty = !request.leaveDays && !request.noticeDays && !request.lines.length;
  const estimate = estimateTotal(request, dailyRate ?? 0);
  const rateText = dailyRate === null ? '' : `${formatPayrollCurrency(dailyRate)} a day`;

  const componentField = (name: string, value: string) => (
    <TextField
      select
      fullWidth
      size="small"
      name={name}
      label="Salary component"
      value={value}
      onChange={handleChange}
      disabled={isLoading || earningOptions.isFetching || earningOptions.isError}
      helperText={
        earningOptions.isError
          ? 'Salary components could not be loaded.'
          : 'Decides whether ESIC counts this amount as wages.'
      }
    >
      <MenuItem value="">None</MenuItem>
      {earningOptions.data?.map((option) => (
        <MenuItem key={option.id} value={option.id}>
          {option.name}
        </MenuItem>
      ))}
    </TextField>
  );

  const addLine = () => {
    setFieldValue('lines', [
      ...values.lines,
      {
        key: nextKey.current,
        type: 'due',
        name: '',
        amount: '',
        reason: '',
        earningComponentId: '',
      } satisfies LineValues,
    ]);
    nextKey.current += 1;
  };

  return (
    <CustomDialog
      open
      title="Final Settlement"
      maxWidth="sm"
      hasUnsavedChanges={dirty}
      disableClose={isLoading}
      handleClose={handleClose}
    >
      <DialogScrollContent>
        <Stack spacing={3}>
          <Typography variant="body2">
            {employeeName}’s last working day was {dayjs(settlement.lastDay).format('DD/MM/YYYY')}.
            These amounts join the {payMonthLabel} payroll and follow its usual review and lock.
          </Typography>
          {dailyRate === null && (
            <Alert severity="warning" variant="outlined">
              The daily rate is unavailable, so leave and notice days cannot be priced. Check the
              salary and payroll policy for the exit month.
            </Alert>
          )}
          <Stack spacing={1.5}>
            <Typography variant="subtitle2" component="h4">
              Unused leave
            </Typography>
            {settlement.pendingLeaveDays > 0 && (
              <Alert severity="info" variant="outlined">
                {formatDays(settlement.pendingLeaveDays)} of leave still needs a decision. Decide it
                first because it can change the unused days.
              </Alert>
            )}
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <NumericFormatCustom
                  fullWidth
                  size="small"
                  name="leaveDays"
                  label="Leave days to pay"
                  prefix=""
                  decimalScale={2}
                  roundToWholeRupees={false}
                  valueIsNumericString
                  value={values.leaveDays}
                  disabled={isLoading || dailyRate === null || leaveDaysAvailable === 0}
                  onBlur={handleBlur}
                  onValueChange={({ value }, { source }) => {
                    if (source === 'event') setFieldValue('leaveDays', value);
                  }}
                  error={Boolean(touched.leaveDays && errors.leaveDays)}
                  helperText={
                    (touched.leaveDays && errors.leaveDays) ||
                    (settlement.leaveYearClosed
                      ? 'The leave year is already closed.'
                      : [`${formatDays(leaveDaysAvailable)} unused`, rateText]
                          .filter(Boolean)
                          .join(' at '))
                  }
                />
              </Grid>
              {request.leaveDays > 0 && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  {componentField('leaveComponentId', values.leaveComponentId)}
                </Grid>
              )}
            </Grid>
          </Stack>
          <Stack spacing={1.5}>
            <Typography variant="subtitle2" component="h4">
              Notice period
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {agreedNoticeDays === null
                ? 'No agreed notice is recorded in the service book.'
                : `Agreed notice is ${formatDays(agreedNoticeDays)}. ${
                    noticeGivenOn
                      ? `Notice was given on ${dayjs(noticeGivenOn).format('DD/MM/YYYY')}, leaving ${formatDays(noticeDaysShort ?? 0)} not worked.`
                      : 'The date notice was given is not recorded.'
                  }`}
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  name="notice"
                  label="Notice not worked"
                  value={values.notice}
                  disabled={isLoading || dailyRate === null}
                  onChange={(event) => setFieldValue('notice', Number(event.target.value))}
                >
                  <MenuItem value={FinalSettlementNotice.None}>No adjustment</MenuItem>
                  <MenuItem value={FinalSettlementNotice.DeductFromPay}>
                    Deduct from final pay
                  </MenuItem>
                  <MenuItem value={FinalSettlementNotice.PayInLieu}>School pays for it</MenuItem>
                </TextField>
              </Grid>
              {values.notice !== FinalSettlementNotice.None && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <NumericFormatCustom
                    fullWidth
                    size="small"
                    name="noticeDays"
                    label="Notice days *"
                    prefix=""
                    decimalScale={2}
                    roundToWholeRupees={false}
                    valueIsNumericString
                    value={values.noticeDays}
                    disabled={isLoading}
                    onBlur={handleBlur}
                    onValueChange={({ value }, { source }) => {
                      if (source === 'event') setFieldValue('noticeDays', value);
                    }}
                    error={Boolean(touched.noticeDays && errors.noticeDays)}
                    helperText={(touched.noticeDays && errors.noticeDays) || rateText}
                  />
                </Grid>
              )}
              {values.notice === FinalSettlementNotice.PayInLieu && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  {componentField('noticeComponentId', values.noticeComponentId)}
                </Grid>
              )}
            </Grid>
          </Stack>
          <Stack spacing={1.5} alignItems="flex-start">
            <Typography variant="subtitle2" component="h4">
              Other amounts
            </Typography>
            {values.lines.map((line, index) => {
              const lineErrors = errors.lines?.[index] as FormikErrors<LineValues> | undefined;
              const lineTouched = touched.lines?.[index] as FormikTouched<LineValues> | undefined;
              const shown = (field: 'name' | 'amount' | 'reason') =>
                lineTouched?.[field] ? lineErrors?.[field] : undefined;
              return (
                <Grid
                  key={line.key}
                  container
                  spacing={2}
                  role="group"
                  aria-label={line.name.trim() || `Amount ${index + 1}`}
                  sx={{ width: 1 }}
                >
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      select
                      fullWidth
                      size="small"
                      name={`lines.${index}.type`}
                      label="Type"
                      value={line.type}
                      disabled={isLoading}
                      onChange={handleChange}
                    >
                      <MenuItem value="due">Pay to staff</MenuItem>
                      <MenuItem value="recovery">Recover from staff</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 8 }}>
                    <TextField
                      fullWidth
                      size="small"
                      name={`lines.${index}.name`}
                      label="Name *"
                      value={line.name}
                      disabled={isLoading}
                      onBlur={handleBlur}
                      onChange={handleChange}
                      error={Boolean(shown('name'))}
                      helperText={shown('name') || 'Printed on the payslip.'}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <NumericFormatCustom
                      fullWidth
                      size="small"
                      name={`lines.${index}.amount`}
                      label="Amount *"
                      decimalScale={2}
                      roundToWholeRupees={false}
                      valueIsNumericString
                      isAllowed={() => true}
                      value={line.amount}
                      disabled={isLoading}
                      onBlur={handleBlur}
                      onValueChange={({ value }, { source }) => {
                        if (source === 'event') setFieldValue(`lines.${index}.amount`, value);
                      }}
                      error={Boolean(shown('amount'))}
                      helperText={shown('amount')}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 8 }}>
                    <TextField
                      fullWidth
                      size="small"
                      name={`lines.${index}.reason`}
                      label="Reason *"
                      value={line.reason}
                      disabled={isLoading}
                      onBlur={handleBlur}
                      onChange={handleChange}
                      error={Boolean(shown('reason'))}
                      helperText={shown('reason')}
                    />
                  </Grid>
                  <Grid size={{ xs: 10, sm: 8 }}>
                    {line.type === 'due' &&
                      componentField(`lines.${index}.earningComponentId`, line.earningComponentId)}
                  </Grid>
                  <Grid size={{ xs: 2, sm: 4 }} sx={{ textAlign: 'right' }}>
                    <IconButton
                      color="error"
                      disabled={isLoading}
                      aria-label={`Remove ${line.name.trim() || `amount ${index + 1}`}`}
                      onClick={() =>
                        setFieldValue(
                          'lines',
                          values.lines.filter(({ key }) => key !== line.key)
                        )
                      }
                    >
                      <Iconify icon="solar:trash-bin-trash-linear" width={20} />
                    </IconButton>
                  </Grid>
                </Grid>
              );
            })}
            <Button
              size="small"
              disabled={isLoading || values.lines.length >= maxLines}
              startIcon={<Iconify icon="mingcute:add-line" />}
              onClick={addLine}
            >
              Add amount
            </Button>
          </Stack>
          {isEmpty ? (
            submitCount > 0 && (
              <Alert severity="error" variant="outlined">
                Add leave days, notice days or another amount.
              </Alert>
            )
          ) : (
            <Typography variant="subtitle2" role="status">
              Estimated {estimate < 0 ? 'recovery' : 'dues'} before tax and deductions ·{' '}
              {formatPayrollCurrency(Math.abs(estimate))}
            </Typography>
          )}
        </Stack>
      </DialogScrollContent>
      <DialogActions sx={{ p: 2, boxShadow: 'var(--shadows-10)' }}>
        <Button
          variant="outlined"
          size="small"
          disabled={isLoading}
          onClick={handleClose}
          startIcon={<Iconify icon={GlobalIcons.cancel} />}
        >
          Cancel
        </Button>
        <LoadingButton
          variant="contained"
          size="small"
          loading={isLoading}
          onClick={() => handleSubmit()}
          startIcon={<Iconify icon={GlobalIcons.approvedIcon} />}
        >
          Add to payroll
        </LoadingButton>
      </DialogActions>
    </CustomDialog>
  );
}
