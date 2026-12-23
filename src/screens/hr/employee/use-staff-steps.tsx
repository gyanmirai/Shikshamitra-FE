import { Box, TextField } from '@mui/material';
import { useResponsive } from 'src/hooks/use-responsive';

import { steps } from './employee-form-steps';

interface StaffStepOptions {
  activeStep: number;
  completedSteps: number[];
  editing: boolean;
  createOnly: boolean;
  busy: boolean;
  onNavigate: (step: number) => void;
}

// Keep the same navigation rules when the desktop step labels no longer fit.
export function useStaffSteps({
  activeStep,
  completedSteps,
  editing,
  createOnly,
  busy,
  onNavigate,
}: StaffStepOptions) {
  const compact = useResponsive('down', 'lg');
  const visible = createOnly ? steps.slice(0, 1) : steps;
  const isStepClickable = (step: number) =>
    !busy &&
    step >= 0 &&
    step < visible.length &&
    (editing || step === activeStep || completedSteps.includes(step));
  const onStepClick = (step: number) => {
    if (step !== activeStep && isStepClickable(step)) onNavigate(step);
  };

  const renderProgress = ({ busy: submitting }: { busy: boolean }) => (
    <Box sx={{ px: 2, pt: 1, pb: 0.5 }}>
      <TextField
        select
        fullWidth
        label={`Step ${activeStep + 1} of ${visible.length}`}
        value={activeStep}
        disabled={busy || submitting}
        onChange={(event) => onStepClick(Number(event.target.value))}
        slotProps={{ select: { native: true } }}
        sx={{ '& select': { minHeight: 44, py: 0, boxSizing: 'border-box' } }}
      >
        {visible.map((label, index) => (
          <option key={label} value={index} disabled={!isStepClickable(index)}>
            {label}
          </option>
        ))}
      </TextField>
    </Box>
  );

  return {
    steps: visible,
    isStepClickable,
    onStepClick,
    renderProgress: compact && visible.length > 1 ? renderProgress : undefined,
  };
}
