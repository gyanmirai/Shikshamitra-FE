import { useState } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { useDebounceEffect } from 'src/hooks/use-debounce';
import ShakingTextField from 'src/components/shaking-text-field';
import { FormSectionCard } from 'src/components/form-section-card';
import { usePayrollApproversQuery } from 'src/redux/runPayroll/payroll-approval-api';
import {
  Alert,
  Stack,
  Switch,
  Button,
  TextField,
  Typography,
  Autocomplete,
  FormControlLabel,
} from '@mui/material';

type Approver = { id: string; name: string };

function ApproverPicker({
  label,
  value,
  exclude,
  disabled,
  required,
  onChange,
}: {
  label: string;
  value: Approver | null;
  exclude?: string;
  disabled: boolean;
  required?: boolean;
  onChange: (value: Approver | null) => void;
}) {
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  useDebounceEffect(() => setSearch(input.trim()), 300, [input]);
  const result = usePayrollApproversQuery(search);
  const loading = result.isFetching || input.trim() !== search;
  const options = loading ? [] : (result.currentData ?? []);
  const selected =
    value && !value.name
      ? (options.find((option) => option.id === value.id) ?? { ...value, name: 'Saved approver' })
      : value;
  return (
    <Stack spacing={1} sx={{ flex: 1, minWidth: 0 }}>
      <ShakingTextField>
        <Autocomplete
          options={options}
          loading={loading}
          value={selected}
          disabled={disabled}
          filterOptions={(items) => items}
          getOptionDisabled={(option) => option.id === exclude}
          getOptionKey={(option) => option.id}
          getOptionLabel={(option) => option.name}
          isOptionEqualToValue={(option, item) => option.id === item.id}
          onInputChange={(_, text, reason) => {
            if (reason === 'input' || reason === 'clear') setInput(text);
          }}
          onClose={() => setInput('')}
          onChange={(_, option) => onChange(option)}
          noOptionsText={
            result.isError ? 'Approver search unavailable' : 'No eligible approvers found'
          }
          renderInput={(params) => (
            <TextField {...params} size="small" label={label} required={required} />
          )}
        />
      </ShakingTextField>
      {result.isError && (
        <Alert severity="error" action={<Button onClick={() => result.refetch()}>Retry</Button>}>
          Eligible approvers could not be loaded.
        </Alert>
      )}
    </Stack>
  );
}

export type ApproverSelection = {
  approver: Approver | null;
  alternate: Approver | null;
  allowSelfFinalization: boolean;
};

export function PayrollFinalApprovers({
  value,
  disabled,
  combined,
  onChange,
}: {
  value: ApproverSelection;
  disabled: boolean;
  combined: boolean;
  onChange: (updates: Partial<ApproverSelection>) => void;
}) {
  return (
    <FormSectionCard
      title="Final Approval"
      icon={GlobalIcons.studentProfile}
      descriptionTooltip="Choose a principal or administrator with payroll lock and payslip access. No one can approve their own salary."
    >
      <Stack
        sx={{
          '@container (min-width: 620px)': { flexDirection: 'row' },
          ...(combined && { '@container (min-width: 1160px)': { flexDirection: 'column' } }),
        }}
        spacing={2}
        useFlexGap
      >
        <ApproverPicker
          label="Final approver"
          value={value.approver}
          exclude={value.alternate?.id}
          required
          disabled={disabled}
          onChange={(approver) => onChange({ approver })}
        />
        <ApproverPicker
          label="Alternate approver"
          value={value.alternate}
          exclude={value.approver?.id}
          disabled={disabled}
          onChange={(alternate) => onChange({ alternate })}
        />
      </Stack>
      <Typography variant="body2" color="text.secondary">
        The alternate handles submissions the principal cannot approve, including the principal’s
        own salary.
      </Typography>
      {!combined && (
        <FormControlLabel
          disabled={disabled}
          control={
            <Switch
              checked={value.allowSelfFinalization}
              onChange={(_, checked) => onChange({ allowSelfFinalization: checked })}
            />
          }
          label="Allow authorized submitters to finalize their own payslip corrections for other staff"
        />
      )}
    </FormSectionCard>
  );
}
