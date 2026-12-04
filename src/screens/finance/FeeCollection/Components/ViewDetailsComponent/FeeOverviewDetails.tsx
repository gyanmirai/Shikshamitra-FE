import { Box, Stack, Typography } from '@mui/material';
import { formatNumber } from 'src/utils/formate_number';
import { DetailField } from 'src/screens/finance/components/detail-view';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';

type FeeOverviewProps = {
  total: number;
  paid: number;
  pending: number;
  overdue: number;
  concession: number;
  netFee?: number;
  grossPaid?: number;
  refunded?: number;
  overpayment?: number;
  adjustment?: number;
};

export default function FeeOverview({
  total,
  paid,
  pending,
  overdue,
  concession,
  netFee,
  grossPaid = 0,
  refunded = 0,
  overpayment = 0,
  adjustment = 0,
}: FeeOverviewProps) {
  const helpText =
    'Net fee is principal after concessions and adjustment credits. Paid fee excludes refunds and excess payments. Pending includes future and overdue installments. Additional charges are listed separately.';

  const amounts = [
    { label: 'Total fee', value: total },
    { label: 'Concession', value: concession },
    { label: 'Net fee', value: netFee },
    { label: 'Paid', value: paid, tone: 'success' },
    { label: 'Pending', value: pending },
    { label: 'Overdue', value: overdue, tone: overdue > 0 ? 'warning' : undefined },
  ];

  return (
    <Stack
      component="section"
      aria-label="Fee Overview"
      spacing={1}
      sx={{ minWidth: 0, containerType: 'inline-size' }}
    >
      <Stack direction="row" alignItems="flex-start" spacing={0.5}>
        <Box
          sx={{
            display: 'grid',
            flex: 1,
            minWidth: 0,
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: 1,
            '@container (min-width: 344px)': {
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            },
            '@container (min-width: 565px)': {
              gridTemplateColumns: 'repeat(6, minmax(0, 1fr))',
            },
          }}
        >
          {amounts.map(({ label, value, tone }) => (
            <DetailField
              key={label}
              label={label}
              value={
                value == null ? null : (
                  <Typography
                    variant="subtitle1"
                    component="span"
                    sx={(theme) => ({
                      fontVariantNumeric: 'tabular-nums',
                      ...(tone && {
                        color: `${tone}.dark`,
                        ...theme.applyStyles('dark', { color: `${tone}.light` }),
                      }),
                    })}
                  >
                    {formatNumber(value, 'INR')}
                  </Typography>
                )
              }
            />
          ))}
        </Box>
        <InfoTooltipIcon title={helpText} label="Fee Overview information" />
      </Stack>
      {(adjustment > 0 || refunded > 0 || overpayment > 0) && (
        <Stack
          direction="row"
          useFlexGap
          flexWrap="wrap"
          columnGap={1.5}
          rowGap={0.5}
          sx={{ pt: 0.75, borderTop: 1, borderColor: 'divider' }}
        >
          {adjustment > 0 && (
            <Typography variant="caption" color="text.secondary">
              Adjustment credits {formatNumber(adjustment, 'INR')}
            </Typography>
          )}
          {refunded > 0 && (
            <Typography variant="caption" color="text.secondary">
              Recorded payments {formatNumber(grossPaid, 'INR')} · Refunded{' '}
              {formatNumber(refunded, 'INR')}
            </Typography>
          )}
          {overpayment > 0 && (
            <Typography variant="caption" color="text.secondary">
              <Box
                component="strong"
                sx={(theme) => ({
                  color: 'warning.dark',
                  mr: 0.75,
                  ...theme.applyStyles('dark', { color: 'warning.light' }),
                })}
              >
                Excess paid {formatNumber(overpayment, 'INR')}
              </Box>
              Held separately from paid fees.
            </Typography>
          )}
        </Stack>
      )}
    </Stack>
  );
}
