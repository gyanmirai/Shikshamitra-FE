import type { ConcessionRequestPreview } from 'src/redux/finance/ConcessionManagement/types';

import { GlobalIcons } from 'src/utils/icons';
import { formatNumber } from 'src/utils/formate_number';
import { Box, Stack, Divider, Typography } from '@mui/material';
import { FormSectionCard } from 'src/components/form-section-card';
import { DetailField } from 'src/screens/finance/components/detail-view';

export default function ConcessionImpactSummary({
  preview,
  concessionName,
  selectedFeeHeadCount,
  policyFixed = false,
  loading = false,
}: {
  preview?: ConcessionRequestPreview | null;
  concessionName?: string;
  selectedFeeHeadCount: number;
  policyFixed?: boolean;
  loading?: boolean;
}) {
  const awaitingSelection = !policyFixed && !loading && !preview && selectedFeeHeadCount === 0;

  return (
    <FormSectionCard
      title="Fee Summary"
      titleTypographyProps={{ variant: 'subtitle1', fontWeight: 600 }}
      icon={GlobalIcons.usage}
      iconContainerSize={28}
      contentSpacing={1}
      sx={{ p: { xs: 1.25, sm: 1.25 }, bgcolor: 'background.paper', minWidth: 0 }}
      descriptionTooltip={`Server-calculated totals for ${selectedFeeHeadCount} ${policyFixed ? 'included' : 'selected'} fee head${selectedFeeHeadCount === 1 ? '' : 's'}${concessionName ? ` under ${concessionName}` : ''}. Net payable is the eligible fee amount after concession.`}
    >
      <Stack spacing={0.75} aria-busy={loading} aria-live="polite" aria-atomic="true">
        {[
          {
            label: policyFixed ? 'Included fees' : 'Selected fees',
            amount: preview?.totalEligibleBase,
          },
          { label: 'Concession', amount: preview?.totalConcessionAmount },
        ].map(({ label, amount }) => (
          <DetailField
            key={label}
            layout="inline"
            label={label}
            value={
              amount == null
                ? '—'
                : `${label === 'Concession' ? '−' : ''}${formatNumber(amount, 'INR')}`
            }
          />
        ))}
        <Divider />
        <DetailField
          layout="inline"
          label="Amount due"
          value={
            preview ? (
              <Typography component="span" variant="subtitle2">
                {formatNumber(preview.netPayable, 'INR')}
              </Typography>
            ) : (
              '—'
            )
          }
        />
        {awaitingSelection && (
          <Typography variant="caption" color="text.secondary">
            Select a fee to see its impact here.
          </Typography>
        )}
        {(loading || (!policyFixed && !awaitingSelection && !preview)) && (
          <Box
            component="span"
            role="status"
            sx={{
              position: 'absolute',
              width: 1,
              height: 1,
              overflow: 'hidden',
              clipPath: 'inset(50%)',
              whiteSpace: 'nowrap',
            }}
          >
            {loading
              ? 'Calculating fee impact…'
              : !preview
                ? 'Select fees and enter concession values.'
                : ''}
          </Box>
        )}
      </Stack>
    </FormSectionCard>
  );
}
