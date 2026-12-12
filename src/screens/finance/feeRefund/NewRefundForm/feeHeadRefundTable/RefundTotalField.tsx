'use client';

import { useId, useState } from 'react';

import { Box, Button } from '@mui/material';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import NumericFormatCustom from 'src/components/custom-numeric-format';

interface RefundTotalFieldProps {
  feeHeadName?: string;
  onDistribute: (amount: string) => string | undefined;
}

export default function RefundTotalField({ feeHeadName, onDistribute }: RefundTotalFieldProps) {
  const id = useId();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string>();
  const label = feeHeadName ? 'Total refund amount' : 'Total refund amount across fee heads';
  const action = feeHeadName ? 'Distribute total' : 'Distribute across fee heads';

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' },
        alignItems: { xs: 'stretch', sm: 'flex-start' },
        gap: 1,
        minWidth: 0,
        width: { xs: 1, sm: 'fit-content' },
      }}
    >
      <NumericFormatCustom
        id={id}
        name={id}
        label={label}
        size="small"
        fullWidth
        value={amount}
        valueIsNumericString
        roundToWholeRupees={false}
        decimalScale={2}
        isAllowed={({ floatValue }) =>
          floatValue === undefined || Number.isSafeInteger(Math.round(floatValue * 100))
        }
        onValueChange={(value, source) => {
          if (source.source === 'event') {
            setAmount(value.value);
            setError(undefined);
          }
        }}
        error={Boolean(error)}
        helperText={error}
        slotProps={{
          htmlInput: {
            'aria-label': feeHeadName ? `${label} for ${feeHeadName}` : undefined,
            inputMode: 'decimal',
          },
          formHelperText: { role: error ? 'alert' : undefined },
        }}
        sx={{ width: { xs: 1, sm: feeHeadName ? 200 : 265 } }}
      />
      <Button
        type="button"
        size="small"
        variant="outlined"
        color="inherit"
        startIcon={<Iconify icon={GlobalIcons.distributeAmount} />}
        aria-label={feeHeadName ? `${action} for ${feeHeadName}` : undefined}
        disabled={!amount}
        onClick={() => setError(onDistribute(amount))}
        sx={{ flexShrink: 0, mt: { sm: 0.5 } }}
      >
        {action}
      </Button>
    </Box>
  );
}
