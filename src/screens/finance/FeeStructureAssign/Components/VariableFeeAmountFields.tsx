import { Stack, TextField } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';

import AssignmentMoneyInput from './AssignmentMoneyInput';

export default function VariableFeeAmountFields({
  name,
  label,
  amount,
  zeroReason,
  disabled,
  required = true,
  showZeroReason = amount === 0,
  error,
  helperText,
  reasonError,
  onAmountChange,
  onReasonChange,
  onBlur,
}: {
  name?: string;
  label: string;
  amount: number | null;
  zeroReason?: string;
  disabled: boolean;
  required?: boolean;
  showZeroReason?: boolean;
  error?: string;
  helperText?: string;
  reasonError?: string;
  onAmountChange: (amount: number | null) => void;
  onReasonChange: (reason: string) => void;
  onBlur?: () => void;
}) {
  return (
    <Stack spacing={1}>
      <ShakingTextField error={Boolean(error)}>
        <AssignmentMoneyInput
          name={name}
          label={label}
          value={amount}
          disabled={disabled}
          required={required}
          fullWidth
          error={Boolean(error)}
          helperText={error || helperText}
          onAmountChange={onAmountChange}
          onBlur={onBlur}
        />
      </ShakingTextField>
      {showZeroReason && (
        <ShakingTextField error={Boolean(reasonError)}>
          <TextField
            label="Reason for zero amount"
            fullWidth
            size="small"
            required
            value={zeroReason ?? ''}
            disabled={disabled}
            error={Boolean(reasonError)}
            helperText={reasonError}
            slotProps={{ htmlInput: { maxLength: 500 } }}
            onBlur={onBlur}
            onChange={(event) => onReasonChange(event.target.value)}
          />
        </ShakingTextField>
      )}
    </Stack>
  );
}
