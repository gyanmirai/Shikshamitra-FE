import type { ReactNode } from 'react';

import { Stack, Typography } from '@mui/material';
import { formatNumber } from 'src/utils/formate_number';

export function AdmissionPaymentActionRow({
  children,
  selectedTotal,
  totalLabel = 'Selected fees',
  calculating,
  totalPendingMessage = 'Not calculated',
}: {
  children: ReactNode;
  selectedTotal?: number | null;
  totalLabel?: string;
  calculating?: boolean;
  totalPendingMessage?: string;
}) {
  const showTotal = selectedTotal !== undefined;
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems={{ sm: 'center' }}
      justifyContent={showTotal ? 'space-between' : 'flex-end'}
      spacing={1}
      sx={{ width: 1, minWidth: 0 }}
    >
      {showTotal && (
        <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap" alignItems="baseline">
          <Typography variant="subtitle2">{totalLabel}</Typography>
          <Typography
            variant={selectedTotal == null ? 'body2' : 'subtitle1'}
            color={selectedTotal == null ? 'text.secondary' : 'text.primary'}
            aria-live="polite"
            aria-atomic="true"
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {selectedTotal == null
              ? calculating
                ? 'Calculating…'
                : totalPendingMessage
              : formatNumber(selectedTotal, 'INR')}
          </Typography>
        </Stack>
      )}
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" justifyContent="flex-end">
        {children}
      </Stack>
    </Stack>
  );
}
