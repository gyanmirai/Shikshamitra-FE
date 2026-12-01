import type { ReactNode } from 'react';
import type { ManagedApplicationAssessment } from 'src/redux/student/admissions/admission-assessment-types';

import { useEffect } from 'react';
import { Stack, Button } from '@mui/material';
import { FormBusyRegion } from 'src/components/form-busy-region';
import { StudentFeedback } from 'src/components/student-feedback';

import { AssessmentAttemptCard } from './assessment-attempt-card';
import { useAssessmentQuickActions } from './use-assessment-quick-actions';

import type { AssessmentAction } from './assessment-action-model';

export function AssessmentAttemptWorkspace({
  assessment,
  emptyContent,
  disabled,
  readOnly,
  onAction,
  onStateChange,
}: {
  assessment: ManagedApplicationAssessment;
  emptyContent: ReactNode;
  disabled: boolean;
  readOnly: boolean;
  onAction: (action: AssessmentAction) => void;
  onStateChange: (state: { dirty: boolean; busy: boolean }) => void;
}) {
  const quick = useAssessmentQuickActions(assessment, disabled || readOnly);
  const { dirty } = quick.formik;
  const { busy } = quick;
  const empty = assessment.attempts.length === 0;
  useEffect(() => {
    onStateChange({ dirty, busy });
  }, [dirty, busy, onStateChange]);
  useEffect(
    () => () => {
      onStateChange({ dirty: false, busy: false });
    },
    [onStateChange]
  );
  return (
    <FormBusyRegion
      busy={busy}
      label="Updating Assessment…"
      fillContent={empty}
      flattenFieldset={empty}
    >
      <Stack spacing={1.5} sx={{ minWidth: 0, ...(empty && { flexGrow: 1 }) }}>
        {quick.error && (
          <StudentFeedback notificationKey="STU-0244" presentation="persistent" severity="error">
            {quick.error}
          </StudentFeedback>
        )}
        {empty
          ? emptyContent
          : [...assessment.attempts]
              .sort((a, b) => b.attemptNumber - a.attemptNumber)
              .map((attempt) => (
                <AssessmentAttemptCard
                  key={attempt.id}
                  assessment={assessment}
                  attempt={attempt}
                  quick={quick}
                  disabled={disabled || busy}
                  readOnly={readOnly}
                  onAction={onAction}
                />
              ))}
        {dirty && (
          <Button
            size="small"
            sx={{ alignSelf: 'flex-start' }}
            disabled={busy}
            onClick={quick.discardResult}
          >
            Discard Result
          </Button>
        )}
      </Stack>
    </FormBusyRegion>
  );
}
