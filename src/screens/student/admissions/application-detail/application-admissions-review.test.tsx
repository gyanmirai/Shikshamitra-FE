import type {
  AdmissionApplication,
  AdmissionApplicationStage,
  AdmissionApplicationWorkflow,
} from 'src/redux/student/admissions/admission-applications-api';

import { it, vi, expect } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import { canCompleteStageFromProgress } from './application-progress-model';
import { ApplicationAdmissionsReview } from './application-admissions-review';

const mocks = vi.hoisted(() => ({ save: vi.fn(), error: vi.fn(), success: vi.fn() }));
vi.mock('src/redux/student/admissions/admission-applications-api', () => ({
  useApproveAdmissionApplicationMutation: () => [mocks.save, { isLoading: false }],
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { error: mocks.error, success: mocks.success },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));

it('saves the Stage 4 recommendation, then enables Continue from the saved workflow', async () => {
  const stage: AdmissionApplicationStage = {
    id: 'review',
    definitionStageId: 'review-definition',
    code: 'REVIEW',
    name: 'Admissions Review',
    stageType: 7,
    displayOrder: 4,
    status: 1,
    allowManualSkip: false,
    isAdmissionsReview: true,
  };
  const workflow: AdmissionApplicationWorkflow = {
    workflowDefinitionId: 'workflow',
    currentStageInstanceId: stage.id,
    status: 0,
    startedAt: '2026-01-01',
    stages: [stage],
    availableTransitions: [],
    history: [],
  };
  const application = {
    id: 'application',
    concurrencyStamp: 'initial',
    status: 1,
  } as AdmissionApplication;
  const onContinue = vi.fn();
  mocks.save.mockReturnValue({ unwrap: async () => undefined });
  const props = {
    application,
    workflow,
    stage,
    canManage: true,
    disabled: false,
    canContinue: false,
    advancing: false,
    onContinue,
  };
  const view = render(<ApplicationAdmissionsReview {...props} />);
  expect(canCompleteStageFromProgress(stage, application.status, true)).toBe(false);
  fireEvent.change(screen.getByRole('textbox', { name: 'Review note (optional)' }), {
    target: { value: '  Documents reviewed.  ' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save Recommendation' }));
  await waitFor(() => expect(mocks.success).toHaveBeenCalledOnce());
  expect(mocks.save).toHaveBeenCalledWith({
    id: application.id,
    input: { concurrencyStamp: 'initial', reason: 'Documents reviewed.' },
  });
  expect(mocks.error).not.toHaveBeenCalled();
  expect(onContinue).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Finalize Admission' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();

  const savedStage = {
    ...stage,
    reviewRecommendation: {
      note: 'Documents reviewed.',
      recordedBy: 'reviewer',
      recordedAt: '2026-01-01T10:00:00Z',
    },
  };
  const canContinue = canCompleteStageFromProgress(savedStage, application.status, true);
  expect(canContinue).toBe(true);
  view.rerender(
    <ApplicationAdmissionsReview {...props} stage={savedStage} canContinue={canContinue} />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(onContinue).toHaveBeenCalledOnce();
});
