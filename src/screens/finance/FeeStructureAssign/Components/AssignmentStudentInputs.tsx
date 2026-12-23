import type { ReactNode } from 'react';
import type { DateRange } from 'src/components/custom-date-range-picker';
import type {
  AssignmentRequest,
  AssignmentPreview,
  AssignmentCandidate,
  AssignmentServicePeriod,
  AssignmentTransportSource,
} from 'src/redux/finance/studentFeeAssignment';

import dayjs from 'dayjs';
import { Label } from 'src/components/label';
import { fDate } from 'src/utils/format-time';
import { Iconify } from 'src/components/iconify';
import { useId, useState, useEffect } from 'react';
import CustomSelect from 'src/components/custom-select';
import { formatNumber } from 'src/utils/formate_number';
import CustomTooltip from 'src/components/custom-tooltip';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailField } from 'src/screens/finance/components/detail-view';
import { CustomDateRangePicker } from 'src/components/custom-date-range-picker';
import { Stack, Alert, Button, Divider, IconButton, Typography } from '@mui/material';
import { getPayableMonthCount } from 'src/utils/fee-structure-assignment-calculations';
import { amountError } from 'src/screens/finance/settings/FeeStructure/feeStructureModel';
import {
  useAssignmentPreviewMutation,
  useAssignmentTransportSourcesQuery,
} from 'src/redux/finance/studentFeeAssignment';
import {
  FeeStructureEditor,
  FeeHeadSelectionRow,
  FeeHeadSelectionAmount,
} from 'src/components/fee-structure-selection';

import VariableFeeAmountFields from './VariableFeeAmountFields';
import AssignmentFeeHeadSummary from './AssignmentFeeHeadSummary';
import { AssignmentFeeTotals, AssignmentFeeInstallments } from './AssignmentFeeQuote';
import {
  endOfServiceMonth,
  servicePeriodErrors,
  serializeServiceDate,
} from './assignmentServiceDates';

import type { AssignmentFeeQuote } from './AssignmentFeeQuote';
import type { AssignmentYearBounds } from './assignmentServiceDates';

const parseDate = (date?: string) => (date ? dayjs(date.slice(0, 10)) : null);

type AssignmentStudentInputsProps = {
  candidate: AssignmentCandidate;
  request: AssignmentRequest;
  savedAssignment?: AssignmentPreview | null;
  onChange: (value: AssignmentRequest) => void;
  canOverrideDates: boolean;
  disabled: boolean;
  yearBounds?: AssignmentYearBounds;
  validationBounds?: AssignmentYearBounds;
  minimumServiceDate?: string;
  showErrors?: boolean;
  flat?: boolean;
  collapsibleGroups?: boolean;
  compareFeeRates?: boolean;
  optionalServiceAction?: (feeHeadId: string) => ReactNode;
  allowTransportSource?: boolean;
  lockOptionalSelection?: boolean;
  optionalError?: string;
  selectionDisabled?: boolean;
  quote?: AssignmentFeeQuote;
  quotePending?: boolean;
  hideDefaultDates?: boolean;
  showSelectedFees?: boolean;
};

type AssignmentStudentEditorProps = AssignmentStudentInputsProps & { calculateQuote?: boolean };

export default function AssignmentStudentInputs(props: AssignmentStudentEditorProps) {
  const { calculateQuote, allowTransportSource } = props;
  return calculateQuote || allowTransportSource !== false ? (
    <FinanceAssignmentStudentInputs {...props} />
  ) : (
    <AssignmentStudentFields {...props} />
  );
}

function FinanceAssignmentStudentInputs({
  request,
  calculateQuote,
  quote: previousQuote,
  quotePending,
  allowTransportSource = true,
  ...fields
}: AssignmentStudentEditorProps) {
  const [preview] = useAssignmentPreviewMutation();
  const [result, setResult] = useState<{
    request: AssignmentRequest;
    quote?: AssignmentFeeQuote;
  }>();
  useEffect(() => {
    if (!calculateQuote) return undefined;
    let current = true;
    let abort: (() => void) | undefined;
    const timer = setTimeout(() => {
      const operation = preview(request);
      ({ abort } = operation);
      operation.unwrap().then(
        (quote) => {
          if (current) setResult({ request, quote });
        },
        () => {
          if (current) setResult({ request });
        }
      );
    }, 350);
    return () => {
      current = false;
      clearTimeout(timer);
      abort?.();
    };
  }, [calculateQuote, preview, request]);
  const transport = useAssignmentTransportSourcesQuery(
    { studentId: request.studentId, academicYearId: request.academicYearId },
    {
      skip:
        !allowTransportSource ||
        !request.servicePeriods.some((p) => p.source === 'TransportService'),
    }
  );
  return (
    <AssignmentStudentFields
      {...fields}
      request={request}
      quote={calculateQuote && result?.request === request ? result.quote : previousQuote}
      quotePending={calculateQuote ? result?.request !== request : quotePending}
      allowTransportSource={allowTransportSource}
      transport={transport}
    />
  );
}

function AssignmentStudentFields({
  candidate,
  request,
  savedAssignment,
  onChange,
  canOverrideDates,
  disabled,
  yearBounds,
  validationBounds = yearBounds,
  minimumServiceDate,
  showErrors = false,
  flat = false,
  collapsibleGroups,
  compareFeeRates = false,
  optionalServiceAction,
  allowTransportSource = false,
  lockOptionalSelection = false,
  optionalError,
  selectionDisabled = disabled,
  transport,
  quote,
  quotePending,
  hideDefaultDates,
  showSelectedFees = true,
}: AssignmentStudentInputsProps & {
  transport?: {
    data?: AssignmentTransportSource[];
    isLoading: boolean;
    isError: boolean;
    refetch: () => unknown;
  };
}) {
  const joiningDate = parseDate(minimumServiceDate);
  const minDate =
    yearBounds && joiningDate?.isAfter(yearBounds.start, 'day') ? joiningDate : yearBounds?.start;
  const selectionId = useId();
  const editing = Boolean(request.editAssignmentId);
  const saved =
    editing && savedAssignment?.structureId === candidate.id ? savedAssignment : undefined;
  const [touched, setTouched] = useState<string[]>([]);
  const [expandedHeads, setExpandedHeads] = useState<string[]>([]);
  const touch = (key: string) =>
    setTouched((previous) => (previous.includes(key) ? previous : [...previous, key]));
  const updatePeriod = (period: AssignmentServicePeriod) =>
    onChange({
      ...request,
      servicePeriods: [
        ...request.servicePeriods.filter((p) => p.feeHeadId !== period.feeHeadId),
        period,
      ],
    });
  const isIncluded = (head: AssignmentCandidate['heads'][number]) =>
    !head.isOptional || request.selectedOptionalFeeHeadIds.includes(head.feeHeadId);
  const variableFor = (feeHeadId: string) =>
    request.variableFeeHeads?.find((input) => input.feeHeadId === feeHeadId);
  const isMonthlyRate = (head: AssignmentCandidate['heads'][number]) => {
    if (!head.isVariable) return head.amountBasis === 'MonthlyRate';
    return head.supportsMonthlyRate === true || variableFor(head.feeHeadId)?.isMonthlyRate === true;
  };
  const updateVariable = (entry: NonNullable<AssignmentRequest['variableFeeHeads']>[number]) =>
    onChange({
      ...request,
      variableFeeHeads: [
        ...(request.variableFeeHeads ?? []).filter((item) => item.feeHeadId !== entry.feeHeadId),
        entry,
      ],
    });
  const amountFor = (head: AssignmentCandidate['heads'][number]) => {
    if (head.isVariable) return variableFor(head.feeHeadId)?.amount;
    const override = request.feeHeadDetails.find((input) => input.feeHeadId === head.feeHeadId);
    return override ? override.amount : head.configuredAmount;
  };
  return (
    <Stack spacing={editing ? 2 : 1.5}>
      <FeeStructureEditor
        heads={candidate.heads}
        collapsibleGroups={collapsibleGroups}
        comparisonTable={compareFeeRates && !editing}
        optionalError={optionalError}
        renderGroup={
          editing
            ? (optional, rows) => {
                const title = optional ? 'Optional Fee Heads' : 'Required Fee Heads';
                const help = optional
                  ? 'Select the optional fees to include. Clear a checkbox to remove that fee before saving.'
                  : 'These fees are required by the selected structure and remain included.';
                return (
                  <Stack key={title} role="group" aria-label={title} spacing={1}>
                    <FormSectionCard
                      title={title}
                      icon="mdi:format-list-checks"
                      descriptionTooltip={help}
                    >
                      <Stack spacing={1.5} divider={<Divider flexItem />}>
                        {rows}
                      </Stack>
                    </FormSectionCard>
                  </Stack>
                );
              }
            : undefined
        }
        renderRow={(head) => {
          const { feeHeadId, feeHeadName } = head;
          const checkboxId = `${selectionId}-${feeHeadId}`;
          const included = isIncluded(head);
          const canEditAmount = head.isVariable;
          const fixedServiceDates = editing && !head.isOptional;
          const savedHead = fixedServiceDates
            ? saved?.heads.find((item) => item.feeHeadId === feeHeadId)
            : undefined;
          const canEditDates = canOverrideDates && !fixedServiceDates;
          const amount = amountFor(head);
          const quotedHead = quote?.heads?.find((item) => item.feeHeadId === feeHeadId);
          const singleServiceMonth =
            head.isOneTime || (quotedHead?.usesSingleServiceMonth ?? head.usesSingleServiceMonth);
          const amountIssue =
            showErrors || touched.includes(feeHeadId) ? amountError(amount, canEditAmount) : undefined;
          const variable = variableFor(feeHeadId);
          const monthly = isMonthlyRate(head);
          const fixedAmountSuffix = monthly ? ' / month' : head.isOneTime ? ' once' : ' / year';
          const savedTermAmount =
            request.editAssignmentId &&
            head.isVariable &&
            monthly &&
            variable?.amount != null &&
            !variable.isMonthlyRate
              ? variable.amount
              : null;
          const amountLabel = monthly
            ? 'Monthly amount'
            : head.isVariable && !singleServiceMonth
              ? 'Amount for the term'
              : `${feeHeadName} amount`;
          const savedPeriod = request.servicePeriods.find((item) => item.feeHeadId === feeHeadId);
          const admissionPeriod =
            head.servicePeriod?.source === 'Registration'
              ? head.servicePeriod
              : savedPeriod?.source === 'Registration'
                ? savedPeriod
                : undefined;
          const defaultPeriod: AssignmentServicePeriod = admissionPeriod ?? {
            feeHeadId,
            source: request.chargePeriodSource ?? 'AcademicYear',
            ...(request.chargePeriodSource && {
              startDate: request.chargeStartDate,
              endDate: request.chargeEndDate,
            }),
          };
          const draftPeriod = savedPeriod ?? defaultPeriod;
          const quotedPeriod = quotedHead?.servicePeriod;
          const period = quotedPeriod ?? draftPeriod;
          const transportPeriod = period.source === 'TransportService';
          const transportRecord = transportPeriod
            ? transport?.data?.find((record) => record.id === period.sourceReferenceId)
            : undefined;
          const defaultStart =
            parseDate(defaultPeriod.startDate) ??
            (hideDefaultDates ? undefined : yearBounds?.start);
          const sourceEnd =
            parseDate(defaultPeriod.endDate) ?? (hideDefaultDates ? undefined : yearBounds?.end);
          const defaultEnd =
            singleServiceMonth && defaultStart && sourceEnd
              ? endOfServiceMonth(defaultStart, sourceEnd)
              : sourceEnd;
          const savedRange =
            period.source !== 'AcademicYear' && period.source !== 'BoardAcademicYear';
          const start =
            parseDate(period.startDate ?? transportRecord?.startDate) ??
            (savedRange ? null : (defaultStart ?? null));
          const end =
            quotedPeriod || savedPeriod || transportPeriod
              ? (parseDate(period.endDate ?? transportRecord?.endDate) ??
                (savedRange ? null : (defaultEnd ?? null)))
              : (defaultEnd ?? null);
          const dateErrors = servicePeriodErrors(draftPeriod, validationBounds, minimumServiceDate);
          const rangeError =
            dateErrors.start ||
            dateErrors.end ||
            (!yearBounds ? 'Selected academic year dates are unavailable.' : undefined);
          const monthCount =
            start?.isValid() && end?.isValid() && !end.isBefore(start, 'day')
              ? getPayableMonthCount(start.month() + 1, end.month() + 1, start.year(), end.year())
              : null;
          const monthHelper =
            monthCount === null
              ? undefined
              : `${monthCount} ${monthCount === 1 ? 'month' : 'months'} covered`;
          const canUseTransport =
            !fixedServiceDates &&
            allowTransportSource &&
            head.supportsTransportSource &&
            !head.isVariable &&
            !singleServiceMonth;
          const expanded =
            flat || canEditAmount || Boolean(savedPeriod) || expandedHeads.includes(feeHeadId);

          const changeDates = ([nextStart, nextEnd]: DateRange) => {
            if (!canEditDates || disabled) return;
            if (!nextStart || !nextEnd) {
              updatePeriod({ feeHeadId, source: 'ManualOverride' });
              return;
            }
            if (nextStart.isSame(start, 'day') && nextEnd.isSame(end, 'day')) return;
            const isDefault =
              defaultStart &&
              defaultEnd &&
              nextStart.isSame(defaultStart, 'day') &&
              nextEnd.isSame(defaultEnd, 'day');
            updatePeriod(
              isDefault
                ? defaultPeriod
                : {
                    feeHeadId,
                    source: 'ManualOverride',
                    startDate: serializeServiceDate(nextStart),
                    endDate: serializeServiceDate(nextEnd),
                  }
            );
          };

          const chooseServiceMonth = (month: ReturnType<typeof dayjs> | null) => {
            if (!month?.isValid() || !yearBounds || !minDate || !canEditDates || disabled) return;
            if (
              (month.isSame(start, 'month') && !rangeError) ||
              month.isBefore(minDate, 'month') ||
              month.isAfter(yearBounds.end, 'month')
            )
              return;
            const monthStart = month.startOf('month');
            const first = monthStart.isBefore(minDate, 'day') ? minDate : monthStart;
            const last = endOfServiceMonth(first, yearBounds.end);
            if (!last.isBefore(first, 'day')) changeDates([first, last]);
          };

          const selectOptional = (checked: boolean) => {
            onChange({
              ...request,
              selectedOptionalFeeHeadIds: checked
                ? [...request.selectedOptionalFeeHeadIds, feeHeadId]
                : request.selectedOptionalFeeHeadIds.filter((id) => id !== feeHeadId),
              servicePeriods: checked
                ? [...request.servicePeriods, ...(admissionPeriod ? [admissionPeriod] : [])]
                : request.servicePeriods.filter((item) => item.feeHeadId !== feeHeadId),
              feeHeadDetails: checked
                ? request.feeHeadDetails
                : request.feeHeadDetails.filter((item) => item.feeHeadId !== feeHeadId),
              variableFeeHeads: checked
                ? request.variableFeeHeads
                : request.variableFeeHeads?.filter((item) => item.feeHeadId !== feeHeadId),
            });
          };

          const currency = saved?.currency ?? 'INR';
          const serviceFields =
            expanded || fixedServiceDates ? (
              <Stack spacing={1}>
                {fixedServiceDates ? (
                  <DetailField
                    label="Service dates"
                    value={start && end ? `${fDate(start.toDate())} – ${fDate(end.toDate())}` : '—'}
                  />
                ) : singleServiceMonth ? (
                  <DatePicker
                    label="Service month"
                    name={`${request.studentId}-${feeHeadId}-service-month`}
                    value={start}
                    minDate={minDate}
                    maxDate={yearBounds?.end}
                    disabled={disabled}
                    readOnly={!canEditDates || !yearBounds}
                    views={['year', 'month']}
                    openTo="month"
                    format="MMM YYYY"
                    onAccept={chooseServiceMonth}
                    slotProps={{
                      textField: {
                        fullWidth: true,
                        size: 'small',
                        error: Boolean(rangeError),
                        helperText: rangeError ?? 'Charged once.',
                      },
                    }}
                  />
                ) : (
                  <CustomDateRangePicker
                    label="Effective start – end date"
                    name={`${request.studentId}-${feeHeadId}-service-dates`}
                    dateFormat="DD/MM/YYYY"
                    singleInput
                    calendars={2}
                    showShortcuts={false}
                    allowManualInput
                    value={[start, end]}
                    minDate={minDate}
                    maxDate={yearBounds?.end}
                    disabled={disabled || (!yearBounds && !start && !end)}
                    readOnly={!canEditDates || !yearBounds}
                    error={Boolean(rangeError)}
                    helperText={rangeError ?? monthHelper}
                    onChange={changeDates}
                  />
                )}
                {canUseTransport && (
                  <Button
                    size="small"
                    sx={{ alignSelf: 'flex-start' }}
                    disabled={disabled}
                    onClick={() =>
                      updatePeriod(
                        transportPeriod ? defaultPeriod : { feeHeadId, source: 'TransportService' }
                      )
                    }
                  >
                    {transportPeriod ? 'Use default dates' : 'Use transport dates'}
                  </Button>
                )}
                {transportPeriod && canUseTransport && (
                  <>
                    <CustomSelect
                      size="small"
                      name={`${feeHeadId}-transport`}
                      label="Transport record"
                      value={period.sourceReferenceId ?? ''}
                      isLoading={transport?.isLoading}
                      disabled={disabled}
                      options={(transport?.data ?? []).map((record) => ({
                        value: record.id,
                        label: record.label,
                      }))}
                      onChange={(value) =>
                        updatePeriod({
                          feeHeadId,
                          source: 'TransportService',
                          sourceReferenceId: String(value),
                        })
                      }
                    />
                    {transport?.isError && (
                      <Alert
                        severity="error"
                        action={
                          <Button size="small" onClick={() => transport.refetch()}>
                            Retry
                          </Button>
                        }
                      >
                        Transport records could not be loaded.
                      </Alert>
                    )}
                  </>
                )}
              </Stack>
            ) : null;
          const moneyFields = canEditAmount ? (
            <VariableFeeAmountFields
              label={amountLabel}
              name={`${request.studentId}-${feeHeadId}-amount`}
              required={savedTermAmount == null}
              amount={savedTermAmount == null ? (amount ?? null) : null}
              zeroReason={variable?.zeroAmountReason}
              showZeroReason={variable?.amount === 0}
              disabled={disabled}
              error={amountIssue}
              helperText={
                savedTermAmount != null
                  ? `Saved term amount ${formatNumber(savedTermAmount, 'INR')}. Enter a monthly amount to replace it.`
                  : monthly
                    ? 'Charged for each covered month.'
                    : undefined
              }
              onBlur={() => touch(feeHeadId)}
              onAmountChange={(value) =>
                updateVariable({
                  feeHeadId,
                  amount: value,
                  isMonthlyRate: monthly,
                  zeroAmountReason: variable?.zeroAmountReason,
                })
              }
              onReasonChange={(reason) =>
                onChange({
                  ...request,
                  variableFeeHeads: (request.variableFeeHeads ?? []).map((item) =>
                    item.feeHeadId === feeHeadId ? { ...item, zeroAmountReason: reason } : item
                  ),
                })
              }
            />
          ) : null;

          if (editing) {
            const showSavedAmount = savedHead && !canEditAmount;
            return (
              <AssignmentFeeHeadSummary
                key={feeHeadId}
                head={{ ...(savedHead ?? head), included }}
                currency={currency}
                selection={
                  head.isOptional
                    ? {
                        id: checkboxId,
                        disabled: selectionDisabled || lockOptionalSelection,
                        onChange: selectOptional,
                      }
                    : undefined
                }
                serviceDetails={included ? serviceFields : null}
                amountInput={included ? moneyFields : null}
                amountDetails={
                  !included || showSavedAmount || canEditAmount ? undefined : (
                    <DetailField
                      label={monthly ? 'Monthly amount' : 'Configured amount'}
                      value={amount == null ? '—' : formatNumber(amount, currency)}
                    />
                  )
                }
                actions={head.isOptional ? optionalServiceAction?.(feeHeadId) : undefined}
              />
            );
          }

          const selection = head.isOptional
            ? {
                checked: included,
                disabled: selectionDisabled || lockOptionalSelection,
                onChange: selectOptional,
              }
            : undefined;
          const labelAdornment = (
            <>
              {!head.isOptional && (
                <Typography component="span" color="error.main">
                  *
                </Typography>
              )}
              {head.isVariable && <Label>Variable</Label>}
              {head.isOptional && optionalServiceAction?.(feeHeadId)}
              {!flat && included && !expanded && (
                <CustomTooltip title={`Expand ${feeHeadName}`}>
                  <IconButton
                    size="small"
                    disabled={disabled}
                    aria-label={`Expand ${feeHeadName}`}
                    onClick={() => setExpandedHeads((previous) => [...previous, feeHeadId])}
                  >
                    <Iconify icon="mdi:chevron-down" />
                  </IconButton>
                </CustomTooltip>
              )}
            </>
          );
          const formattedAmount =
            amount == null ? undefined : formatNumber(amount, quote?.currency ?? 'INR');

          if (compareFeeRates) {
            const rateSuffix = head.isVariable && !head.isOneTime ? ' / term' : fixedAmountSuffix;
            const standardRate =
              included && !monthly && formattedAmount ? `${formattedAmount}${rateSuffix}` : undefined;
            return (
              <AssignmentFeeInstallments
                key={feeHeadId}
                feeHeadId={feeHeadId}
                quote={included ? quote : undefined}
                renderAmounts={({ monthlyRate, ...assigned }) => (
                  <FeeHeadSelectionRow
                    name={feeHeadName}
                    selection={selection}
                    labelAdornment={labelAdornment}
                    details={
                      included ? (
                        <Stack spacing={1.5}>
                          {serviceFields}
                          {moneyFields}
                        </Stack>
                      ) : undefined
                    }
                    comparison={{
                      ...assigned,
                      standardRate,
                      monthlyRate: included && monthly ? formattedAmount : monthlyRate,
                    }}
                  />
                )}
              />
            );
          }

          return (
            <FeeHeadSelectionRow
              key={feeHeadId}
              name={feeHeadName}
              datesBeforeAmount
              selection={selection}
              labelAdornment={labelAdornment}
              details={included ? serviceFields : null}
              amount={
                included ? (
                  <Stack spacing={0.5} sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
                    {moneyFields ?? (
                      <FeeHeadSelectionAmount>
                        {formattedAmount ? `${formattedAmount}${fixedAmountSuffix}` : '—'}
                      </FeeHeadSelectionAmount>
                    )}
                    <AssignmentFeeInstallments feeHeadId={feeHeadId} quote={quote} />
                  </Stack>
                ) : undefined
              }
            />
          );
        }}
      />
      {!editing && (
        <AssignmentFeeTotals quote={quote} pending={quotePending} showTotal={showSelectedFees} />
      )}
    </Stack>
  );
}
