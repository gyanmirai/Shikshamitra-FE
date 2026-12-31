import { styled } from '@mui/material/styles';
import { stepConnectorClasses } from '@mui/material/StepConnector';
import { Step, Stepper, StepLabel, StepConnector } from '@mui/material';

/* ── Stepper ────────────────────────────────────────────────────────── */
const WizardConnector = styled(StepConnector)(({ theme }) => ({
  [`&.${stepConnectorClasses.alternativeLabel}`]: {
    top: 12,
    left: 'calc(-50% + 14px)',
    right: 'calc(50% + 14px)',
  },
  [`&.${stepConnectorClasses.active}`]: {
    [`& .${stepConnectorClasses.line}`]: { borderColor: theme.palette.primary.main },
  },
  [`&.${stepConnectorClasses.completed}`]: {
    [`& .${stepConnectorClasses.line}`]: { borderColor: theme.palette.primary.main },
  },
  [`& .${stepConnectorClasses.line}`]: {
    borderColor: theme.palette.divider,
    borderTopWidth: 2,
    borderRadius: 1,
  },
}));

export function WizardStepper({
  steps,
  activeStep,
  completedSteps,
  maxReachedStep,
  onStepClick,
}: {
  steps: string[];
  activeStep: number;
  completedSteps: boolean[];
  maxReachedStep: number;
  onStepClick: (step: number) => void;
}) {
  return (
    <Stepper activeStep={activeStep} alternativeLabel connector={<WizardConnector />}>
      {steps.map((label, index) => {
        const reachable = index <= maxReachedStep;
        return (
          <Step
            key={label}
            completed={completedSteps[index]}
            sx={{ cursor: reachable ? 'pointer' : 'no-drop' }}
            onClick={() => reachable && onStepClick(index)}
          >
            <StepLabel
              sx={{
                '& .MuiStepLabel-label': {
                  fontSize: '0.75rem',
                  mt: '4px !important',
                  '&.Mui-active': { fontWeight: 700, color: 'primary.main' },
                },
              }}
            >
              {label}
            </StepLabel>
          </Step>
        );
      })}
    </Stepper>
  );
}
