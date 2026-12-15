import { useId } from 'react';
import { alpha } from '@mui/material/styles';
import { GlobalIcons } from 'src/utils/icons';
import { FormSectionCard } from 'src/components/form-section-card';
import { Stack, Radio, Typography, RadioGroup, FormControlLabel } from '@mui/material';

type Props = {
  version: number;
  includeAdmitted: boolean;
  disabled: boolean;
  onChange: (includeAdmitted: boolean) => void;
};

const title = 'Who should get this update?';

export function AdmissionPublicationAudience({
  version,
  includeAdmitted,
  disabled,
  onChange,
}: Props) {
  const groupId = useId();
  const options = [
    {
      value: 'new',
      label: 'New applicants only',
      description: `New applicants get v${version}. Admitted students keep their current Details.`,
    },
    {
      value: 'all',
      label: 'All students',
      description: `New applicants get v${version}. Admitted students get the updated layout in Details.`,
    },
  ] as const;
  const value = includeAdmitted ? 'all' : 'new';

  return (
    <FormSectionCard title={title} icon={GlobalIcons.family} contentSpacing={1}>
      <RadioGroup
        name={groupId}
        aria-label={title}
        value={value}
        onChange={(_, nextValue) => onChange(nextValue === 'all')}
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
          gap: 1,
        }}
      >
        {options.map((option) => {
          const selected = value === option.value;
          const descriptionId = `${groupId}-${option.value}`;
          return (
            <FormControlLabel
              key={option.value}
              value={option.value}
              disabled={disabled}
              control={
                <Radio
                  size="small"
                  color="success"
                  slotProps={{
                    input: { 'aria-label': option.label, 'aria-describedby': descriptionId },
                  }}
                />
              }
              label={
                <Stack component="span" spacing={0.25} sx={{ py: 0.75 }}>
                  <Typography component="span" variant="subtitle2">
                    {option.label}
                  </Typography>
                  <Typography
                    component="span"
                    variant="body2"
                    color="text.secondary"
                    id={descriptionId}
                  >
                    {option.description}
                  </Typography>
                </Stack>
              }
              sx={(theme) => ({
                m: 0,
                p: 0.75,
                alignItems: 'flex-start',
                border: 1,
                borderRadius: 1.5,
                borderColor: selected ? 'success.main' : 'divider',
                bgcolor: selected ? alpha(theme.palette.success.main, 0.08) : 'background.paper',
                '& .MuiRadio-root.Mui-focusVisible': {
                  outline: '2px solid',
                  outlineColor: 'primary.main',
                  outlineOffset: -2,
                },
              })}
            />
          );
        })}
      </RadioGroup>
    </FormSectionCard>
  );
}
