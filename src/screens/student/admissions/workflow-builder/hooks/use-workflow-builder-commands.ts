'use client';

import type {
  AdmissionWorkflow,
  AdmissionWorkflowValidationResult,
} from 'src/redux/student/admissions/admission-workflows-api';

import { useRef, useState } from 'react';
import { isEqual } from 'src/utils/helper';
import { shikshaMitraToast } from 'src/components/toast';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  useLazyGetAdmissionWorkflowQuery,
  useUpdateAdmissionWorkflowMutation,
  usePublishAdmissionWorkflowMutation,
  useValidateAdmissionWorkflowMutation,
  useValidateAdmissionWorkflowPreviewMutation,
} from 'src/redux/student/admissions/admission-workflows-api';

import { getWorkflowFinalStageError } from '../workflow-final-stage';
import { getSequentialWorkflowRepair } from '../workflow-stage-graph';
import { getWorkflowDetailsJourney } from '../workflow-details-journey';
import { DUPLICATE_WORKFLOW_NAME_CODE } from '../../workflow-name-error';
import { normalizeAdmissionWorkflowStages } from '../../workflow-builder-utils';

import type { WorkflowDetails } from '../../admission-workflow-dialog';
import type { useWorkflowBuilderDraft } from './use-workflow-builder-draft';

type Draft = ReturnType<typeof useWorkflowBuilderDraft>;
type Journey = Pick<Draft, 'stages' | 'transitions'>;

export function useWorkflowBuilderCommands(
  workflowId: string,
  workflow: AdmissionWorkflow | undefined,
  draft: Draft
) {
  const [updateWorkflow, updateState] = useUpdateAdmissionWorkflowMutation();
  const [validateWorkflow, validateState] = useValidateAdmissionWorkflowMutation();
  const [validatePreview, validatePreviewState] = useValidateAdmissionWorkflowPreviewMutation();
  const [publishWorkflow, publishState] = usePublishAdmissionWorkflowMutation();
  const [loadWorkflow] = useLazyGetAdmissionWorkflowQuery();
  const publishingRef = useRef(false);
  const [publishing, setPublishing] = useState(false);
  const previewRequestRef = useRef<{ abort: () => void } | null>(null);
  const previewVersionRef = useRef(0);
  const currentDetails = useRef<(WorkflowDetails & { workflowId: string }) | null>(null);
  const getCurrentDetails = (): WorkflowDetails | null => {
    if (!workflow) return null;
    return currentDetails.current?.workflowId === workflow.id ? currentDetails.current : workflow;
  };

  const showError = (error: unknown, fallback: string) => {
    shikshaMitraToast.error({ message: parseApiProblemDetail(error).detail || fallback });
  };
  const requestPreview = (journey: Journey) =>
    validatePreview({
      id: workflowId,
      body: {
        defaultInquiryFormDefinitionId: draft.defaultInquiryFormDefinitionId,
        stages: normalizeAdmissionWorkflowStages(journey.stages),
        transitions: journey.transitions,
      },
    });
  const getJourneyValidation = async (journey: Journey) => {
    if (
      draft.validation &&
      isEqual(journey.stages, draft.stages) &&
      isEqual(journey.transitions, draft.transitions)
    ) {
      return draft.validation;
    }
    return requestPreview(journey).unwrap();
  };
  const saveCurrentGraph = async (
    details = getCurrentDetails(),
    journey = { stages: draft.stages, transitions: draft.transitions },
    validation?: AdmissionWorkflowValidationResult
  ) => {
    if (!workflow || !details) throw new Error('Workflow is not loaded.');
    const finalStageError = getWorkflowFinalStageError(journey.stages, journey.transitions);
    if (finalStageError) throw new Error(finalStageError);
    if (getSequentialWorkflowRepair(journey)) {
      throw new Error('Fix the stage connections before saving or publishing.');
    }
    const checked = validation ?? (await getJourneyValidation(journey));
    if (!checked.isValid) {
      draft.setValidation(checked);
      throw new Error('Complete the journey validation requirements before saving or publishing.');
    }
    const result = await updateWorkflow({
      id: workflow.id,
      body: {
        name: details.name,
        code: details.code,
        description: details.description,
        defaultInquiryFormDefinitionId: draft.defaultInquiryFormDefinitionId,
        concurrencyStamp: draft.loadedStamp || workflow.concurrencyStamp,
        stages: normalizeAdmissionWorkflowStages(journey.stages),
        transitions: journey.transitions,
      },
    }).unwrap();
    currentDetails.current = {
      workflowId: workflow.id,
      name: result.name,
      code: result.code,
      description: result.description,
    };
    draft.setLoadedStamp(result.concurrencyStamp);
    draft.setStages(result.stages);
    draft.setTransitions(result.transitions);
    draft.setDefaultInquiryFormDefinitionId(result.defaultInquiryFormDefinitionId ?? null);
    // Keep issues visible when saving the same graph. A changed graph needs a fresh preview.
    if (
      !isEqual(result.stages, draft.stages) ||
      !isEqual(result.transitions, draft.transitions) ||
      (result.defaultInquiryFormDefinitionId ?? null) !== draft.defaultInquiryFormDefinitionId
    ) {
      draft.setValidation(null);
    }
    draft.setDirty(false);
    return result;
  };
  const saveDraft = async () => {
    if (!workflow) return null;
    try {
      const result = await saveCurrentGraph();
      shikshaMitraToast.success({ message: 'Workflow draft saved' });
      return result;
    } catch (error) {
      showError(error, 'Unable to save the workflow draft.');
      return null;
    }
  };
  const saveDetails = async (details: WorkflowDetails) => {
    try {
      if (!workflow) throw new Error('Workflow is not loaded.');
      const journey = getWorkflowDetailsJourney(details, draft.stages, draft.transitions);
      // Continue into the builder even if validation is unavailable. Persist only a validated graph.
      const validation = getWorkflowFinalStageError(journey.stages, journey.transitions) ||
        getSequentialWorkflowRepair(journey)
        ? null
        : await getJourneyValidation(journey).catch(() => null);
      if (!validation?.isValid) {
        const previous = getCurrentDetails();
        currentDetails.current = {
          workflowId: workflow.id,
          name: details.name,
          code: details.code,
          description: details.description,
        };
        if (
          details.name !== previous?.name ||
          details.code !== previous?.code ||
          details.description !== previous?.description ||
          !isEqual(journey.stages, draft.stages) ||
          !isEqual(journey.transitions, draft.transitions)
        ) {
          draft.setStages(journey.stages);
          draft.setTransitions(journey.transitions);
          draft.markDirty();
        }
        if (validation) draft.setValidation(validation);
        return details;
      }
      const result = await saveCurrentGraph(details, journey, validation);
      shikshaMitraToast.success({ message: 'Workflow details and journey saved' });
      return result;
    } catch (error) {
      if (parseApiProblemDetail(error).errorCode !== DUPLICATE_WORKFLOW_NAME_CODE) {
        showError(error, 'Unable to save the workflow details.');
      }
      throw error;
    }
  };
  const validateSavedWorkflow = async (notifySuccess = true) => {
    const normalizedStages = normalizeAdmissionWorkflowStages(draft.stages);
    const requiresFormStageUpgrade = normalizedStages.some(
      (stage, index) => stage !== draft.stages[index]
    );
    try {
      const finalStageError = getWorkflowFinalStageError(normalizedStages, draft.transitions);
      if (finalStageError) throw new Error(finalStageError);
      if (workflow && [0, 3].includes(workflow.status) && getSequentialWorkflowRepair({ stages: normalizedStages, transitions: draft.transitions })) {
        throw new Error('Fix the stage connections before saving or publishing.');
      }
      if (draft.dirty || requiresFormStageUpgrade) await saveCurrentGraph();
      const result = await validateWorkflow(workflowId).unwrap();
      draft.setValidation(result);
      if (result.issues.length > 0 && (!result.isValid || notifySuccess)) {
        shikshaMitraToast.warning({
          message: `${result.isValid ? 'Review workflow warnings:' : 'Fix before publishing:'}\n${result.issues.map((issue) => issue.message).join('\n')}`,
          alertProps: { sx: { '& .MuiAlert-message': { whiteSpace: 'pre-line' } } },
        });
      } else if (result.isValid && notifySuccess) {
        shikshaMitraToast.success({ message: 'Workflow is valid and ready to publish' });
      }
      return result;
    } catch (error) {
      showError(error, 'Unable to validate the workflow.');
      return null;
    }
  };
  const cancelDraftPreview = () => {
    previewVersionRef.current += 1;
    previewRequestRef.current?.abort();
    previewRequestRef.current = null;
  };
  const validateDraftPreview = async () => {
    cancelDraftPreview();
    const requestVersion = previewVersionRef.current;
    const request = requestPreview(draft);
    previewRequestRef.current = request;
    try {
      const result = await request.unwrap();
      if (requestVersion !== previewVersionRef.current) return null;
      draft.setValidation(result);
      return result;
    } catch (error) {
      if (requestVersion === previewVersionRef.current) {
        showError(error, 'Unable to check the current workflow draft.');
      }
      return null;
    } finally {
      if (requestVersion === previewVersionRef.current) previewRequestRef.current = null;
    }
  };
  const publish = async () => {
    if (publishingRef.current || !workflow || workflow.version > 1) return null;
    cancelDraftPreview();
    publishingRef.current = true;
    setPublishing(true);
    try {
      const result = await validateSavedWorkflow(false);
      if (!result?.isValid) {
        return null;
      }
      // Validation may update the server stamp. Publish only the freshly loaded version.
      const current = await loadWorkflow(workflowId, false).unwrap();
      draft.setLoadedStamp(current.concurrencyStamp);
      const published = await publishWorkflow({
        id: workflow.id,
        concurrencyStamp: current.concurrencyStamp,
      }).unwrap();
      if (result.issues.length > 0) {
        shikshaMitraToast.warning({
          message: `Workflow published with warnings:\n${result.issues.map((issue) => issue.message).join('\n')}`,
          alertProps: { sx: { '& .MuiAlert-message': { whiteSpace: 'pre-line' } } },
        });
      } else {
        shikshaMitraToast.success({ message: 'Workflow published' });
      }
      draft.setSidePanel(null);
      draft.setDirty(false);
      return published;
    } catch (error) {
      showError(error, 'Unable to publish the workflow.');
      return null;
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  };

  return {
    saveDraft,
    saveDetails,
    getCurrentDetails,
    validateSavedWorkflow,
    validateDraftPreview,
    cancelDraftPreview,
    validatePreviewState,
    publish,
    updateState,
    validateState,
    publishState: { ...publishState, isLoading: publishing || publishState.isLoading },
  };
}
