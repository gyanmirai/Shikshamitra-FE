import { Tab } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { CustomTabs } from 'src/components/custom-tabs';

export type TeacherDiaryStep = 'Teaching' | 'Reflection' | 'Evidence';

const STEPS: TeacherDiaryStep[] = ['Teaching', 'Reflection', 'Evidence'];

type Props = {
  activeStep: TeacherDiaryStep;
  completedSteps: Record<TeacherDiaryStep, boolean>;
  onChange: (step: TeacherDiaryStep) => void;
  disabled?: boolean;
};

export function TeacherDiaryStepNavigation({
  activeStep,
  completedSteps,
  onChange,
  disabled = false,
}: Props) {
  return (
    <CustomTabs
      value={activeStep}
      onChange={(_, step: TeacherDiaryStep) => onChange(step)}
      aria-label="Teacher diary sections"
      guardUnsavedChanges={false}
      variant="scrollable"
      scrollButtons="auto"
      sx={{ borderBottom: 1, borderColor: 'divider' }}
    >
      {STEPS.map((step) => (
        <Tab
          key={step}
          value={step}
          label={step}
          disabled={disabled}
          id={`diary-step-${step}`}
          aria-controls={`diary-panel-${step}`}
          iconPosition="end"
          icon={
            completedSteps[step] ? (
              <Iconify icon={GlobalIcons.approvedIcon} width={16} />
            ) : undefined
          }
        />
      ))}
    </CustomTabs>
  );
}
