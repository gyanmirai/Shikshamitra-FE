import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { FormSectionCard } from 'src/components/form-section-card';

import { SeatingClassroomPreview } from './seating-classroom-preview';
import { useAutomaticSeatingPreview } from '../hooks/use-automatic-seating-preview';

import type { GuidedStepProps } from '../types';

export function AutomaticSeatingPreview({ workspace, workflow }: GuidedStepProps) {
  const { enabled, preview, error, retry } = useAutomaticSeatingPreview(workflow);
  const plan = workflow.selectedPlan;
  if (!enabled || !plan) return null;
  return (
    <FormSectionCard
      icon="mdi:seat"
      title="Automatic Seating Preview"
      contentSpacing={1}
      descriptionTooltip="This proposal follows the selected rooms and rules. Seats are read-only. Review and apply the proposal to save it."
    >
      {error ? (
        <Alert severity="error" action={<Button onClick={retry}>Try again</Button>}>
          {error}
        </Alert>
      ) : (
        <>
          {preview && preview.unallocatedStudentIds.length > 0 && (
            <Alert severity="error">
              {preview.unallocatedStudentIds.length} of {preview.totalStudents} students still{' '}
              {preview.unallocatedStudentIds.length === 1 ? 'needs' : 'need'} a seat.
              {workflow.formik.values.mixDivisions
                ? ' Select more rooms or adjust the allocation rules.'
                : ' Select rooms assigned to their divisions or adjust the exam room assignments.'}
              {!workflow.formik.values.mixDivisions &&
                workflow.formik.values.leaveGap &&
                ' Turning off seat gaps may also make more seats available.'}
            </Alert>
          )}
          <SeatingClassroomPreview
            workspace={workspace}
            plan={plan}
            roomIds={workflow.formik.values.selectedRoomIds}
            preview={preview}
          />
        </>
      )}
    </FormSectionCard>
  );
}
