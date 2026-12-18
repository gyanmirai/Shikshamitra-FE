import { Box, Typography } from '@mui/material';
import CustomStepper from 'src/components/custom-stepper';

import type { SalaryReadiness } from './salary-editor-readiness';

type Props = {
  guidedSetup: boolean;
  onboarding: boolean;
  setupStep: number;
  hasVersion: boolean;
  onboardingReady: boolean;
  busy: boolean;
  readiness: SalaryReadiness;
  focusSection: (section: 'salary' | 'statutory' | 'preview', selector?: string) => void;
  onAmountTouched: () => void;
  focusPreview: () => void;
};

export function SalarySetupProgress({
  guidedSetup,
  onboarding,
  setupStep,
  hasVersion,
  onboardingReady,
  busy,
  readiness,
  focusSection,
  onAmountTouched,
  focusPreview,
}: Props) {
  const { salaryDetailsReady, reviewStatutory, amountInvalid, amountTooHigh, previewReady } =
    readiness;
  if (guidedSetup)
    return (
      <Box component="nav" aria-label="Salary setup stages" sx={{ minWidth: 0, p: 2 }}>
        <CustomStepper
          ariaLabel="Salary setup progress"
          steps={['Salary Details', 'Statutory Setup', 'Review & Save']}
          activeStep={setupStep}
          disabled={busy}
          stepStates={[
            salaryDetailsReady ? 'completed' : 'pending',
            salaryDetailsReady && !reviewStatutory ? 'completed' : 'pending',
            previewReady ? 'completed' : 'pending',
          ]}
          onStepClick={(index) => {
            if (index > 0 && !salaryDetailsReady) {
              onAmountTouched();
              focusSection(
                'salary',
                amountInvalid || amountTooHigh ? '[name="monthlyAmount"]' : undefined
              );
              return;
            }
            if (index === 2 && reviewStatutory) {
              focusSection('statutory');
              return;
            }
            focusSection(index === 0 ? 'salary' : index === 1 ? 'statutory' : 'preview');
          }}
        />
      </Box>
    );
  if (!onboarding) return null;
  return (
    <Box component="nav" aria-label="Salary setup sections" sx={{ minWidth: 0 }}>
      <CustomStepper
        orientation="vertical"
        ariaLabel="Salary setup progress"
        steps={['Template and amount', 'Statutory deductions', 'Salary preview']}
        activeStep={!salaryDetailsReady ? 0 : reviewStatutory ? 1 : 2}
        stepStates={[
          salaryDetailsReady ? 'completed' : 'active',
          onboardingReady ? 'completed' : 'pending',
          onboardingReady ? 'completed' : 'pending',
        ]}
        stepCaptions={[
          <Typography variant="caption" key="amount" color="text.secondary">
            {!hasVersion
              ? 'Choose an active template.'
              : amountInvalid
                ? readiness.amountPrecisionError || 'Enter a monthly amount greater than zero.'
                : amountTooHigh
                  ? 'Enter a monthly amount up to 100,000,000.'
                  : 'Template and amount selected.'}
          </Typography>,
          <Typography variant="caption" key="statutory" color="text.secondary">
            {reviewStatutory
              ? 'Complete PF and ESIC details before previewing.'
              : 'Review PF and ESIC declarations; preview checks eligibility.'}
          </Typography>,
          <Typography variant="caption" key="preview" color="text.secondary">
            {onboardingReady
              ? 'Ready for final review. Finalize saves staff and salary together.'
              : 'Preview salary after setup. Changes require a fresh preview.'}
          </Typography>,
        ]}
        disabled={busy}
        onStepClick={(index) => {
          if (index < 2) focusSection(index === 0 ? 'salary' : 'statutory');
          else {
            focusPreview();
          }
        }}
      />
    </Box>
  );
}
