import type { AppDispatch } from 'src/redux/store';
import type { AdmissionWorkflow } from 'src/redux/student/admissions/admission-workflows-api';

import { api } from 'src/redux/service';
import { useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import { studentAdmissionsCrmType } from 'src/redux/tagTypes';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  useLazyGetAdmissionWorkflowQuery,
  useUpdateAdmissionWorkflowMutation,
  usePublishAdmissionWorkflowMutation,
  useValidateAdmissionWorkflowMutation,
} from 'src/redux/student/admissions/admission-workflows-api';

import { isAdmissionWorkflowPublishable } from '../workflow-access';
import { normalizeAdmissionWorkflowStages } from '../workflow-builder-utils';

const unchangedVersionCode = 'Admissions.WorkflowVersionUnchanged';
const reviewWorkflowMessage = 'Review the stages and routes before publishing this workflow.';

const unchangedVersionMessage = ({ status }: AdmissionWorkflow) =>
  [0, 3].includes(status)
    ? 'This draft is the same as the published workflow. Make and save a change before publishing.'
    : 'This workflow is the same as the published version. Open it to review the current version.';

/** Publishes saved journeys through the builder's normalization, validation and fresh-stamp sequence. */
export function useWorkflowListPublish(canPublish: boolean) {
  const dispatch = useDispatch<AppDispatch>();
  const active = useRef(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [loadWorkflow] = useLazyGetAdmissionWorkflowQuery();
  const [updateWorkflow] = useUpdateAdmissionWorkflowMutation();
  const [validateWorkflow] = useValidateAdmissionWorkflowMutation();
  const [publishWorkflow] = usePublishAdmissionWorkflowMutation();

  const publish = async (
    row: AdmissionWorkflow,
    keepForRetry: (workflow: AdmissionWorkflow) => void,
    onBlocked: (workflow: AdmissionWorkflow, message: string) => void
  ) => {
    if (!canPublish || row.version > 1 || active.current || !isAdmissionWorkflowPublishable(row.status)) return false;
    active.current = true;
    setPublishingId(row.id);
    const loadLatest = async () => {
      const request = loadWorkflow(row.id, false);
      try {
        return await request.unwrap();
      } finally {
        request.unsubscribe();
      }
    };
    let validatedWorkflow: AdmissionWorkflow | undefined;
    try {
      const latest = await loadLatest();
      if (
        latest.concurrencyStamp !== row.concurrencyStamp ||
        !isAdmissionWorkflowPublishable(latest.status)
      ) {
        dispatch(
          api.util.invalidateTags([
            { type: studentAdmissionsCrmType.admissionWorkflow, id: 'LIST' },
          ])
        );
        shikshaMitraToast.warning({
          message:
            'This workflow changed after the list was loaded. Review the latest version before publishing.',
        });
        return false;
      }
      // Only editable drafts may receive the builder's compatibility upgrade.
      // Approved and scheduled graphs remain immutable through validation/publication.
      const stages = [0, 3].includes(latest.status)
        ? normalizeAdmissionWorkflowStages(latest.stages)
        : latest.stages;
      if (stages.some((stage, index) => stage !== latest.stages[index])) {
        await updateWorkflow({
          id: latest.id,
          body: {
            name: latest.name,
            code: latest.code,
            description: latest.description,
            defaultInquiryFormDefinitionId: latest.defaultInquiryFormDefinitionId,
            concurrencyStamp: latest.concurrencyStamp,
            stages,
            transitions: latest.transitions,
          },
        }).unwrap();
      }
      const validation = await validateWorkflow(row.id).unwrap();
      if (!validation.isValid) {
        const messages = validation.issues
          .filter((issue) => issue.severity === 0)
          .map((issue) =>
            issue.code === unchangedVersionCode ? unchangedVersionMessage(latest) : issue.message
          );
        onBlocked(latest, [...new Set(messages)].join(' ') || reviewWorkflowMessage);
        return false;
      }
      // Validation updates the stamp. The server still enforces status and concurrent writes.
      const current = await loadLatest();
      if (!isAdmissionWorkflowPublishable(current.status)) {
        dispatch(
          api.util.invalidateTags([
            { type: studentAdmissionsCrmType.admissionWorkflow, id: 'LIST' },
          ])
        );
        shikshaMitraToast.warning({
          message: 'This workflow is no longer available to publish. Review the latest version.',
        });
        return false;
      }
      validatedWorkflow = current;
      await publishWorkflow({
        id: current.id,
        concurrencyStamp: current.concurrencyStamp,
      }).unwrap();
      if (validation.issues.length) {
        shikshaMitraToast.warning({
          message: `Workflow published with warnings:\n${validation.issues.map((issue) => issue.message).join('\n')}`,
          alertProps: { sx: { '& .MuiAlert-message': { whiteSpace: 'pre-line' } } },
        });
      } else {
        shikshaMitraToast.success({ message: 'Workflow published' });
      }
      return true;
    } catch (error) {
      const problem = parseApiProblemDetail(error);
      const blockedWorkflow = validatedWorkflow ?? row;
      if (problem.errorCode === unchangedVersionCode) {
        onBlocked(blockedWorkflow, unchangedVersionMessage(blockedWorkflow));
        return false;
      }
      if (
        problem.errorCode === 'Admissions.WorkflowInvalidFinalStage' ||
        problem.errorCode === 'Admissions.WorkflowInvalidTransition'
      ) {
        onBlocked(blockedWorkflow, reviewWorkflowMessage);
        return false;
      }
      // Retrying still checks for newer edits, but should start from the stamp our validation produced.
      if (validatedWorkflow) keepForRetry(validatedWorkflow);
      shikshaMitraToast.error({
        message: problem.detail || 'Unable to publish the workflow.',
      });
      return false;
    } finally {
      active.current = false;
      setPublishingId(null);
    }
  };

  return { publish, publishingId };
}
