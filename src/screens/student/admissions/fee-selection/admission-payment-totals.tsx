import type { ReactNode } from 'react';
import type { AdmissionJoiningDatePreview } from 'src/redux/student/admissions/admission-joining-date-api';
import type { AdmissionFeeCollectionSummary } from 'src/redux/student/admissions/admission-fee-collection-types';

import { fCurrency } from 'src/utils/format-number';
import { Box, Stack, Button, Typography } from '@mui/material';

import { AdmissionPaymentDisclosure } from './admission-payment-disclosure';

export function getAdmissionFeeBalance(
  summary: AdmissionFeeCollectionSummary,
  preview: AdmissionJoiningDatePreview | undefined,
  usesDatePreview: boolean,
  variableAmountsReady?: boolean
) {
  const needsVariableAmounts = Boolean(summary.variableFeeHeads?.length) && !variableAmountsReady;
  return {
    needsVariableAmounts,
    value: needsVariableAmounts
      ? null
      : usesDatePreview
        ? preview?.totalAmount
        : summary.outstandingAmount,
    label: usesDatePreview ? 'Estimated fee balance' : 'Fee balance',
  };
}

export function AdmissionPaymentTotals({
  summary,
  preview,
  usesDatePreview,
  canEnterVariableAmounts,
  variableAmountsReady,
  feeStructureExpandable = false,
  showBreakdown = false,
  compactSummary = false,
  calculationDetails,
  onShowVariableAmounts,
}: {
  summary: AdmissionFeeCollectionSummary;
  preview?: AdmissionJoiningDatePreview;
  usesDatePreview: boolean;
  canEnterVariableAmounts: boolean;
  variableAmountsReady?: boolean;
  feeStructureExpandable?: boolean;
  showBreakdown?: boolean;
  compactSummary?: boolean;
  calculationDetails?: ReactNode;
  onShowVariableAmounts?: () => void;
}) {
  const scheduled = usesDatePreview
    ? preview?.scheduledAmount
    : (summary.scheduledFeeAmount ?? summary.proration?.scheduledAmount ?? summary.totalAmount);
  const fullYear = usesDatePreview && preview ? preview.fullYearTotal : summary.fullYearTotal;
  const reduction = usesDatePreview
    ? preview?.reductionAmount
    : summary.proration?.admissionReduction;
  const adjusted = usesDatePreview ? preview?.totalAmount : summary.totalAmount;
  const hasServicePeriodReduction = fullYear != null && scheduled != null && fullYear !== scheduled;
  const {
    needsVariableAmounts,
    value: balance,
    label: balanceLabel,
  } = getAdmissionFeeBalance(summary, preview, usesDatePreview, variableAmountsReady);
  const hasProration = !needsVariableAmounts && reduction != null && reduction > 0;
  const hasRefund = summary.confirmedReceivedAmount != null && (summary.refundedAmount ?? 0) > 0;
  const credits = [
    { label: 'Concessions', value: summary.concessionAmount, deduction: true },
    { label: 'Adjustment credits', value: summary.adjustmentCreditAmount, deduction: true },
  ].filter(({ value }) => (value ?? 0) > 0);
  const amounts: { label: string; value: number | null | undefined; deduction?: boolean }[] = [
    { label: 'Full-year fees', value: needsVariableAmounts ? null : (fullYear ?? scheduled) },
    ...(hasProration && hasServicePeriodReduction
      ? [{ label: 'Scheduled fees for service period', value: scheduled }]
      : []),
    ...(hasProration
      ? [
          {
            label: showBreakdown ? 'Joining-date reduction' : 'Joining date reduction',
            value: reduction,
            deduction: showBreakdown,
          },
          {
            label: showBreakdown ? 'Fees after proration' : 'Fees after adjustment',
            value: adjusted,
          },
        ]
      : hasServicePeriodReduction && !needsVariableAmounts
        ? [{ label: 'Total fees', value: adjusted }]
        : []),
    ...(!usesDatePreview && !needsVariableAmounts ? credits : []),
    ...(hasRefund
      ? [
          { label: 'Confirmed payments received', value: summary.confirmedReceivedAmount },
          { label: 'Refunds paid', value: summary.refundedAmount, deduction: true },
          { label: 'Net payments retained', value: summary.confirmedPaidAmount },
        ]
      : [
          {
            label:
              summary.confirmedReceivedAmount == null && summary.hasPaymentEvidence
                ? 'Net confirmed payments'
                : 'Confirmed payments',
            value: summary.confirmedPaidAmount,
            deduction: showBreakdown && summary.confirmedPaidAmount > 0,
          },
        ]),
    { label: showBreakdown ? balanceLabel : 'Fee balance', value: balance },
  ];

  const detailedTotals = (
    <Box
      component="dl"
      sx={{
        m: 0,
        display: 'grid',
        gridTemplateColumns: showBreakdown
          ? 'minmax(0, 1fr)'
          : 'repeat(auto-fit, minmax(min(100%, 126px), 1fr))',
        gap: showBreakdown ? 0 : 1.5,
      }}
    >
      {amounts.map(({ label, value, deduction }) => (
        <Box
          key={label}
          sx={{
            minWidth: 0,
            ...(showBreakdown && {
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 42%)',
              columnGap: 1.5,
              alignItems: 'baseline',
              px: 1.25,
              py: 1,
              ...(label === balanceLabel
                ? { mt: 1, bgcolor: 'background.neutral', borderRadius: 1 }
                : { borderBottom: 1, borderColor: 'divider' }),
            }),
          }}
        >
          <Typography
            component="dt"
            variant={showBreakdown ? (label === balanceLabel ? 'subtitle1' : 'body2') : 'caption'}
            color={showBreakdown && label === balanceLabel ? 'text.primary' : 'text.secondary'}
          >
            {label}
          </Typography>
          <Typography
            component="dd"
            variant={showBreakdown && label === balanceLabel ? 'h6' : 'subtitle1'}
            sx={{
              m: 0,
              overflowWrap: 'anywhere',
              fontVariantNumeric: 'tabular-nums',
              ...(showBreakdown && { textAlign: 'right' }),
            }}
          >
            {value == null ? (
              <Typography component="span" variant="body2" color="text.secondary">
                {needsVariableAmounts ? 'Amounts needed' : 'Not calculated'}
              </Typography>
            ) : (
              `${deduction ? '−' : ''}${fCurrency(value, { currency: summary.currency })}`
            )}
          </Typography>
        </Box>
      ))}
    </Box>
  );
  const compactAmounts = [
    {
      label: usesDatePreview ? 'Estimated fees' : 'Assigned fees',
      value: needsVariableAmounts ? null : adjusted,
    },
    {
      label:
        hasRefund || (summary.confirmedReceivedAmount == null && summary.hasPaymentEvidence)
          ? 'Net confirmed payments'
          : 'Confirmed payments',
      value: summary.confirmedPaidAmount,
    },
    { label: usesDatePreview ? balanceLabel : 'Balance due', value: balance },
  ];
  const hasCalculationDetails =
    calculationDetails ||
    hasRefund ||
    hasProration ||
    hasServicePeriodReduction ||
    credits.length > 0 ||
    (!needsVariableAmounts && (fullYear ?? scheduled) !== adjusted);

  return (
    <Stack spacing={1}>
      {!showBreakdown && !compactSummary && (
        <Typography variant="body2" color="text.secondary">
          {summary.academicYear.name}
          {usesDatePreview && preview && ' · Joining date preview'}
        </Typography>
      )}
      {compactSummary ? (
        <>
          <Box
            component="dl"
            aria-label="Fee totals"
            sx={{
              m: 0,
              py: 0.75,
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              alignItems: 'stretch',
              '& > div + div': { borderLeft: 1, borderColor: 'divider', pl: 1.5 },
              '& > div': { pr: 1, overflowWrap: 'anywhere' },
            }}
          >
            {compactAmounts.map(({ label, value }) => (
              <Box key={label}>
                <Typography component="dt" variant="caption" color="text.secondary">
                  {label}
                </Typography>
                <Typography
                  component="dd"
                  variant="subtitle1"
                  sx={{ m: 0, fontVariantNumeric: 'tabular-nums' }}
                >
                  {value == null
                    ? needsVariableAmounts
                      ? 'Amounts needed'
                      : 'Not calculated'
                    : fCurrency(value, { currency: summary.currency })}
                </Typography>
              </Box>
            ))}
          </Box>
          {hasCalculationDetails && (
            <AdmissionPaymentDisclosure
              title="Fee Calculation"
              icon="mdi:calculator-variant-outline"
              help="Shows the original fees, reductions, credits, payments and refunds used in the fee summary."
              defaultExpanded={false}
            >
              <Stack spacing={1.5}>
                {detailedTotals}
                {calculationDetails}
              </Stack>
            </AdmissionPaymentDisclosure>
          )}
        </>
      ) : (
        detailedTotals
      )}
      {hasRefund && (
        <Typography variant="body2" color="text.secondary">
          Refunds reduce the amount retained. Paid fees stay settled.
        </Typography>
      )}
      {needsVariableAmounts && canEnterVariableAmounts && onShowVariableAmounts ? (
        <Button
          type="button"
          size="small"
          variant="outlined"
          onClick={onShowVariableAmounts}
          sx={{ alignSelf: 'flex-start' }}
        >
          Enter variable amounts
        </Button>
      ) : (
        needsVariableAmounts && (
          <Typography variant="body2" color="text.secondary">
            {canEnterVariableAmounts
              ? feeStructureExpandable
                ? 'Enter the variable fee amounts in Fee Structure.'
                : 'Enter the variable fee amounts in the fee rows to calculate the total.'
              : 'Finance needs the variable fee amounts before the total can be calculated.'}
          </Typography>
        )
      )}
      {!showBreakdown && !summary.isSettled && (
        <Typography variant="caption" color="text.secondary">
          Charges and late fees are shown separately in the collection form.
        </Typography>
      )}
    </Stack>
  );
}
