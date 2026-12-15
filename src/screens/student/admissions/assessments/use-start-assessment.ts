import type {
  ApplicationAssessment,
  ManagedApplicationAssessment,
} from 'src/redux/student/admissions/admission-assessment-types';

import { useRef, useState, useEffect } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useBookAssessmentAttemptMutation } from 'src/redux/student/admissions/admission-assessments-api';

import { assessmentErrorMessage } from './assessment-utils';
import { hasPendingRequiredAttendance } from './assessment-action-model';

export function useStartAssessment(
  scopeKey: string,
  permissions: { book: boolean; attendance: boolean; results: boolean }
) {
  const [book] = useBookAssessmentAttemptMutation();
  const [startingStageId, setStartingStageId] = useState<string | null>(null);
  const pending = useRef(false);
  const scope = useRef<symbol | null>(null);
  useEffect(() => {
    scope.current = Symbol(scopeKey);
    return () => {
      scope.current = null;
    };
  }, [scopeKey]);

  const start = async (
    assessment: ApplicationAssessment,
    onReady: (action: 'attendance' | 'result', updated: ManagedApplicationAssessment) => void
  ) => {
    const openedScope = scope.current;
    if (
      !openedScope ||
      pending.current ||
      !permissions.book ||
      !assessment.canBook ||
      assessment.policy?.schedulingEnabled !== false
    ) return;

    const { applicationId, stageInstanceId, concurrencyStamp } = assessment;
    pending.current = true;
    setStartingStageId(stageInstanceId);
    try {
      const updated = await book({ applicationId, stageInstanceId, concurrencyStamp }).unwrap();
      if (scope.current !== openedScope || !updated.policy) return;

      const snapshot = { ...updated, policy: updated.policy };
      if (hasPendingRequiredAttendance(updated)) {
        if (permissions.attendance && updated.canRecordAttendance) {
          onReady('attendance', snapshot);
          return;
        }
      } else if (permissions.results && updated.canRecordResult) {
        onReady('result', snapshot);
        return;
      }
      shikshaMitraToast.success({ message: 'Assessment started' });
    } catch (failure) {
      if (scope.current === openedScope) {
        shikshaMitraToast.error({
          message: assessmentErrorMessage(failure, 'Unable to start the assessment. Please try again.'),
        });
      }
    } finally {
      pending.current = false;
      if (scope.current) setStartingStageId(null);
    }
  };

  return { start, startingStageId };
}
