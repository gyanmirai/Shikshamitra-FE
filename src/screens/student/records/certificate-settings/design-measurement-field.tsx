import type { KeyboardEvent } from 'react';

import { useState } from 'react';
import { TextField } from '@mui/material';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled: boolean;
  onChange: (value: number) => void;
};

export default function DesignMeasurementField({
  label,
  value,
  min,
  max,
  disabled,
  onChange,
}: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [rejected, setRejected] = useState(false);
  const range = `${min}–${max}`;

  function commit() {
    if (draft === null) return;
    const next = Number(draft);
    const valid = /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(draft) && next >= min && next <= max;
    setDraft(null);
    setRejected(!valid);
    if (valid && next !== value) onChange(next);
  }

  return (
    <TextField
      label={label}
      type="number"
      size="small"
      value={draft ?? Number(value.toFixed(2))}
      disabled={disabled}
      error={rejected}
      helperText={rejected ? `Previous value kept. Enter ${range} with up to 2 decimals.` : range}
      onChange={(event) => {
        setDraft(event.target.value);
        setRejected(false);
      }}
      onBlur={() => commit()}
      slotProps={{
        htmlInput: {
          min,
          max,
          step: 0.01,
          onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit();
            }
          },
        },
      }}
    />
  );
}
