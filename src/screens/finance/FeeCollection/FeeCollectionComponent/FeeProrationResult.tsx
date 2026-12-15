import type { FeeProrationResult as FinanceResult } from 'src/redux/finance/fee-proration-result';

import { fDate } from 'src/utils/format-time';
import { Box, Typography } from '@mui/material';
import { formatNumber } from 'src/utils/formate_number';
import { DetailGrid, DetailField, DetailSection } from 'src/screens/finance/components/detail-view';

/** Shared read-only output for Admission, Onboarding and withdrawal preview. */
export default function FeeProrationResult({
  result,
  title = 'Fee Proration',
  compact = false,
  detailsOnly = false,
}: {
  result?: FinanceResult | null;
  title?: string;
  compact?: boolean;
  detailsOnly?: boolean;
}) {
  if (!result) return null;

  const period = [
    { label: 'Finance policy', value: `${result.policyName} · v${result.policyVersion}` },
    { label: 'Actual joining date', value: fDate(result.joiningDate) },
    {
      label: 'Charge period',
      value: `${fDate(result.chargeStartDate)} – ${fDate(result.chargeEndDate)}`,
    },
  ];
  const withdrawalCredit =
    result.withdrawalCredit > 0 ? (
      <DetailField label="Withdrawal credit" value={formatNumber(result.withdrawalCredit, 'INR')} />
    ) : null;
  const excessPaid =
    result.excessPaidAmount > 0 ? (
      <DetailField
        label="Excess paid"
        value={formatNumber(result.excessPaidAmount, 'INR')}
        secondary="Subject to Finance refund review. No cash refund is created here."
      />
    ) : null;

  if (detailsOnly) {
    return (
      <>
        <Box component="dl" sx={{ m: 0 }}>
          {period.map(({ label, value }) => (
            <Box
              key={label}
              sx={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 44fr) minmax(0, 56fr)',
                columnGap: 1.5,
                alignItems: 'baseline',
                px: 1,
                py: 1,
                '&:not(:last-child)': { borderBottom: 1, borderColor: 'divider' },
              }}
            >
              <Typography component="dt" variant="body2" color="text.secondary">
                {label}
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                {value}
              </Typography>
            </Box>
          ))}
        </Box>
        {withdrawalCredit}
        {excessPaid}
      </>
    );
  }

  const payable = formatNumber(result.payableAmount, 'INR');
  return (
    <DetailSection
      title={title}
      icon="mdi:calendar-range"
      helpText={
        result.explanations.join(' ') ||
        'Calculated by Finance using the saved policy version and registration joining date.'
      }
    >
      <DetailGrid
        desktopColumns={compact ? 2 : undefined}
        desktopMinWidth={compact ? 320 : undefined}
      >
        {period.map(({ label, value }) => (
          <DetailField key={label} label={label} value={value} />
        ))}
        <DetailField label="Scheduled fees" value={formatNumber(result.scheduledAmount, 'INR')} />
        {result.admissionReduction > 0 && (
          <DetailField
            label="Joining date reduction"
            value={formatNumber(result.admissionReduction, 'INR')}
          />
        )}
        {withdrawalCredit}
        <DetailField
          label="Payable fees"
          value={
            compact ? (
              <Typography
                component="strong"
                variant="inherit"
                sx={{ fontWeight: 'fontWeightSemiBold' }}
              >
                {payable}
              </Typography>
            ) : (
              payable
            )
          }
        />
        {excessPaid}
      </DetailGrid>
    </DetailSection>
  );
}
