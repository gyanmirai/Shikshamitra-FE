import type { PayrollWorkflowMode } from 'src/redux/runPayroll/payroll-approval-api';

import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { FormSectionCard } from 'src/components/form-section-card';
import {
  Box,
  Radio,
  Stack,
  Skeleton,
  RadioGroup,
  Typography,
  FormControlLabel,
} from '@mui/material';

const choices = {
  Legacy: {
    title: 'Direct Finalization',
    description: 'HR reviews and finalizes payroll without a separate approval.',
  },
  SectionReview: {
    title: 'Section Review',
    description: 'Section heads review payroll. HR finalizes and must explain any override.',
  },
  Active: {
    title: 'Principal Approval',
    description: 'HR sends payroll to the principal for approval and finalization.',
  },
  Combined: {
    title: 'Section Review + Principal Approval',
    description:
      'The principal receives payroll automatically after all required reviews. HR cannot override them.',
  },
} satisfies Record<PayrollWorkflowMode, { title: string; description: string }>;

export function needsSections(mode: PayrollWorkflowMode) {
  return mode === 'SectionReview' || mode === 'Combined';
}

export function needsPrincipal(mode: PayrollWorkflowMode) {
  return mode === 'Active' || mode === 'Combined';
}

const choiceGrid = {
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  '@container (min-width: 620px)': { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
  '@container (min-width: 1160px)': { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' },
  gap: 1.5,
};

export function PayrollWorkflowLoading() {
  return (
    <Stack
      role="status"
      aria-busy="true"
      aria-label="Loading approval workflow"
      spacing={2}
      sx={{ containerType: 'inline-size', p: { xs: 1.5, sm: 2 }, overflowY: 'auto' }}
    >
      <Typography variant="body2">Checking saved settings…</Typography>
      <Box sx={choiceGrid}>
        {Object.values(choices).map(({ title }) => (
          <Box key={title} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
            <Typography variant="subtitle2">{title}</Typography>
            <Skeleton width="95%" />
            <Skeleton width="65%" />
          </Box>
        ))}
      </Box>
    </Stack>
  );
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
    <FormSectionCard
      title="Approval Process"
      icon={GlobalIcons.prerequisites}
      descriptionTooltip="Choose who reviews and finalizes payroll for your school. The current workflow stays in effect until you save a change."
    >
      <RadioGroup
        aria-label="Approval process"
        value={value}
        onChange={(_, mode) => onChange(mode as PayrollWorkflowMode)}
        sx={choiceGrid}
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
                <Stack component="span" direction="row" alignItems="center" useFlexGap spacing={1}>
                  <Typography
                    component="span"
                    variant="subtitle2"
                    sx={{ overflowWrap: 'anywhere' }}
                  >
                    {choice.title}
                  </Typography>
                  {saved === mode && (
                    <Label sx={{ flexShrink: 0 }} color={paused ? 'warning' : 'success'}>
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
              bgcolor:
                value === mode
                  ? (theme) => varAlpha(theme.vars.palette.primary.mainChannel, 0.08)
                  : 'background.paper',
              '& .MuiRadio-root': { mt: 0.5 },
              '&:has(.Mui-focusVisible)': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: 2,
              },
            }}
          />
        ))}
      </RadioGroup>
      <Box aria-live="polite" aria-atomic sx={{ borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
        <Typography variant="subtitle2" component="h3">
          Workflow preview
        </Typography>
        <Stack
          component="ol"
          aria-label="Workflow preview"
          sx={{
            p: 0,
            m: 0,
            mt: 1,
            listStyle: 'none',
            '@container (min-width: 720px)': { flexDirection: 'row' },
          }}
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
              sx={{
                minWidth: 0,
                '@container (min-width: 720px)': { '&:not(:last-child)': { flexGrow: 1 } },
              }}
            >
              <Label color="primary">{index + 1}</Label>
              <Typography variant="body2" sx={{ minWidth: 0 }}>
                {step}
              </Typography>
              {index < steps.length - 1 && (
                <Box
                  aria-hidden
                  sx={{
                    display: 'none',
                    alignItems: 'center',
                    flex: 1,
                    color: 'text.disabled',
                    '@container (min-width: 720px)': { display: 'flex' },
                    '&::before': {
                      content: '""',
                      borderBottom: 1,
                      borderColor: 'divider',
                      flexGrow: 1,
                    },
                  }}
                >
                  <Iconify icon={GlobalIcons.arrowRight} width={18} />
                </Box>
              )}
            </Stack>
          ))}
        </Stack>
      </Box>
    </FormSectionCard>
  );
}
