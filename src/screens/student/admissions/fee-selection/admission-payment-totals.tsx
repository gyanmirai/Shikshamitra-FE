import type { AdmissionJoiningDatePreview } from 'src/redux/student/admissions/admission-joining-date-api';
import type { AdmissionFeeCollectionSummary } from 'src/redux/student/admissions/admission-fee-collection-types';

import { fCurrency } from 'src/utils/format-number';
import { Box, Stack, Typography } from '@mui/material';

export function AdmissionPaymentTotals({
  summary,
  preview,
  usesDatePreview,
  canEnterVariableAmounts,
}: {
  summary: AdmissionFeeCollectionSummary;
  preview?: AdmissionJoiningDatePreview;
  usesDatePreview: boolean;
  canEnterVariableAmounts: boolean;
}) {
  const fullYear = usesDatePreview
    ? preview?.scheduledAmount
    : (summary.proration?.scheduledAmount ?? summary.totalAmount);
  const reduction = usesDatePreview
    ? preview?.reductionAmount
    : summary.proration?.admissionReduction;
  const adjusted = usesDatePreview ? preview?.totalAmount : summary.totalAmount;
  const balance = usesDatePreview ? preview?.totalAmount : summary.outstandingAmount;
  const needsVariableAmounts = Boolean(summary.variableFeeHeads?.length);
  const amounts = [
    { label: 'Full-year fees', value: needsVariableAmounts ? null : fullYear },
    ...(!needsVariableAmounts && reduction && reduction > 0
      ? [
          { label: 'Joining date reduction', value: reduction },
          { label: 'Fees after adjustment', value: adjusted },
        ]
      : []),
    { label: 'Confirmed payments', value: summary.confirmedPaidAmount },
    { label: 'Fee balance', value: needsVariableAmounts ? null : balance },
  ];

  return (
    <Stack spacing={1}>
      <Typography variant="body2" color="text.secondary">
        {summary.academicYear.name}
        {usesDatePreview && preview && ' · Joining date preview'}
      </Typography>
      <Box
        component="dl"
        sx={{
          m: 0,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 126px), 1fr))',
          gap: 1.5,
        }}
      >
        {amounts.map(({ label, value }) => (
          <Box key={label} sx={{ minWidth: 0 }}>
            <Typography component="dt" variant="caption" color="text.secondary">
              {label}
            </Typography>
            <Typography component="dd" variant="subtitle1" sx={{ m: 0, overflowWrap: 'anywhere' }}>
              {value == null ? (
                <Typography component="span" variant="body2" color="text.secondary">
                  {needsVariableAmounts ? 'Amounts needed' : 'Not calculated'}
                </Typography>
              ) : (
                fCurrency(value, { currency: summary.currency })
              )}
            </Typography>
          </Box>
        ))}
      </Box>
      {needsVariableAmounts && (
        <Typography variant="body2" color="text.secondary">
          {canEnterVariableAmounts
            ? 'Select Collect Fees to enter the variable fee amounts and see the total.'
            : 'Finance needs the variable fee amounts before the total can be calculated.'}
        </Typography>
      )}
      {!summary.isSettled && (
        <Typography variant="caption" color="text.secondary">
          Charges and late fees are shown separately in the collection form.
        </Typography>
      )}
    </Stack>
  );
}
