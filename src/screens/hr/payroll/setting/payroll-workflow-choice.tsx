import type { PayrollWorkflowMode } from 'src/redux/runPayroll/payroll-approval-api';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Radio, Stack, RadioGroup, Typography, FormControlLabel } from '@mui/material';

const choices = {
  Legacy: {
    title: 'Direct Finalization',
    description: 'HR reviews and finalizes payroll without a separate approval.',
  },
  SectionReview: {
    title: 'Section Review',
    description:
      'Section heads review payroll. HR can override an outstanding or returned review with a reason.',
  },
  Active: {
    title: 'Principal Approval',
    description: 'HR sends payroll to the principal for approval and finalization.',
  },
  Combined: {
    title: 'Section Review + Principal Approval',
    description:
      'All required sections must review payroll before it goes automatically to the principal. HR cannot override reviews.',
  },
} satisfies Record<PayrollWorkflowMode, { title: string; description: string }>;

export function needsSections(mode: PayrollWorkflowMode) {
  return mode === 'SectionReview' || mode === 'Combined';
}

export function needsPrincipal(mode: PayrollWorkflowMode) {
  return mode === 'Active' || mode === 'Combined';
}

export function PayrollWorkflowChoice({
  value,
  saved,
  paused,
  disabled,
  selfFinalize,
  onChange,
}: {
  value: PayrollWorkflowMode;
  saved: PayrollWorkflowMode;
  paused: boolean;
  disabled: boolean;
  selfFinalize: boolean;
  onChange: (mode: PayrollWorkflowMode) => void;
}) {
  const steps = [
    'HR prepares payroll',
    ...(needsSections(value) ? ['Section heads review'] : []),
    needsPrincipal(value)
      ? selfFinalize
        ? 'Principal or authorized submitter finalizes'
        : 'Principal approves and finalizes'
      : 'HR finalizes',
    'Payslips issued',
  ];
  return (
    <FormSectionCard title="Approval Process" icon={GlobalIcons.prerequisites}>
      <RadioGroup
        aria-label="Approval process"
        value={value}
        onChange={(_, mode) => onChange(mode as PayrollWorkflowMode)}
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
          gap: 1.5,
        }}
      >
        {Object.entries(choices).map(([mode, choice]) => (
          <FormControlLabel
            key={mode}
            value={mode}
            disabled={disabled || paused}
            control={<Radio size="small" />}
            disableTypography
            label={
              <Box component="span" sx={{ py: 1.5, pr: 1.5, minWidth: 0 }}>
                <Stack
                  component="span"
                  direction="row"
                  alignItems="center"
                  flexWrap="wrap"
                  useFlexGap
                  spacing={1}
                >
                  <Typography component="span" variant="subtitle2">
                    {choice.title}
                  </Typography>
                  {saved === mode && (
                    <Label color={paused ? 'warning' : 'success'}>
                      {paused ? 'Paused' : 'Current'}
                    </Label>
                  )}
                </Stack>
                <Typography component="span" variant="body2" color="text.secondary">
                  {choice.description}
                </Typography>
              </Box>
            }
            sx={{
              m: 0,
              minWidth: 0,
              alignItems: 'flex-start',
              border: 1,
              borderColor: value === mode ? 'primary.main' : 'divider',
              borderRadius: 1.5,
              bgcolor: value === mode ? 'action.selected' : 'background.paper',
              '& .MuiRadio-root': { mt: 0.5 },
              '&:focus-within': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: 2,
              },
            }}
          />
        ))}
      </RadioGroup>
      <Box aria-live="polite" aria-atomic>
        <Typography variant="subtitle2" component="h3">
          Workflow preview
        </Typography>
        <Stack
          component="ol"
          aria-label="Workflow preview"
          direction={{ xs: 'column', sm: 'row' }}
          sx={{ p: 0, m: 0, mt: 1, listStyle: 'none', maxWidth: 920 }}
          spacing={1}
          useFlexGap
        >
          {steps.map((step, index) => (
            <Stack
              key={step}
              component="li"
              direction="row"
              alignItems="center"
              spacing={1}
              sx={{ minWidth: 0 }}
            >
              <Label color="primary">{index + 1}</Label>
              <Typography variant="body2" sx={{ minWidth: 0 }}>
                {step}
              </Typography>
              {index < steps.length - 1 && (
                <Iconify
                  icon={GlobalIcons.arrowRight}
                  aria-hidden
                  sx={{
                    flexShrink: 0,
                    color: 'text.disabled',
                    display: { xs: 'none', sm: 'block' },
                  }}
                />
              )}
            </Stack>
          ))}
        </Stack>
      </Box>
    </FormSectionCard>
  );
}
