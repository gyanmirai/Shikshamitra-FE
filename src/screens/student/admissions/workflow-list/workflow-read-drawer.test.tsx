import type { AdmissionWorkflow } from 'src/redux/student/admissions/admission-workflows-api';

import { it, vi, expect, beforeEach } from 'vitest';
import { screen, within, waitFor, fireEvent } from '@testing-library/react';

import { WorkflowReadDrawer } from './workflow-read-drawer';
import { renderDocumentUi } from '../document-verification/document-ui-test-fixture';

const mocks = vi.hoisted(() => ({ workflow: vi.fn(), offerings: vi.fn(), retry: vi.fn() }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/redux/student/admissions/admission-workflows-api', () => ({
  useGetAdmissionWorkflowQuery: mocks.workflow,
}));
vi.mock('src/redux/student/admissions/admission-offerings-api', () => ({
  useGetAdmissionOfferingsQuery: mocks.offerings,
}));

const workflow: AdmissionWorkflow = {
  id: 'workflow-1',
  name: 'Main Admission Workflow',
  code: 'MAIN',
  concurrencyStamp: 'stamp',
  creationTime: '2026-12-01T00:00:00Z',
  status: 1,
  version: 2,
  offeringCount: 1,
  applicationCount: 12,
  stages: [
    {
      id: 'last',
      code: 'DECISION',
      name: 'Admission finalization',
      stageType: 7,
      displayOrder: 2,
      isTerminalStage: true,
      isEntryStage: false,
      isRequired: true,
      allowManualSkip: false,
    },
    {
      id: 'first',
      code: 'FORM',
      name: 'Admission form',
      stageType: 1,
      displayOrder: 1,
      isEntryStage: true,
      isTerminalStage: false,
      isRequired: true,
      allowManualSkip: false,
    },
  ],
  transitions: [
    { id: 'route', fromStageId: 'first', toStageId: 'last', isDefault: true, priority: 0 },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.workflow.mockReturnValue({ currentData: workflow, refetch: mocks.retry });
  mocks.offerings.mockReturnValue({
    currentData: {
      totalCount: 1,
      items: [
        {
          id: 'offering-1',
          workflowDefinitionId: workflow.id,
          name: 'Class 1 admission',
          standardName: 'Class 1',
          boardName: 'CBSE',
          mediumName: 'English',
          isActive: true,
        },
      ],
    },
    refetch: mocks.retry,
  });
});

it('loads and renders the selected saved workflow in stage order, then closes', async () => {
  const onClose = vi.fn();
  renderDocumentUi(
    <WorkflowReadDrawer kind="preview" workflow={workflow} canViewOfferings onClose={onClose} />
  );
  expect(mocks.workflow).toHaveBeenCalledWith(workflow.id, expect.anything());
  expect(mocks.offerings).not.toHaveBeenCalled();
  const stages = within(screen.getByRole('list', { name: 'Journey Stage Sequence' })).getAllByRole(
    'listitem'
  );
  expect(stages[0]).toHaveTextContent('Admission form');
  expect(stages[0]).toHaveTextContent('Entry');
  expect(stages[1]).toHaveTextContent('Admission finalization');
  expect(stages[1]).toHaveTextContent('Final');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

it('loads only linked offerings for the exact version, displays the application total, and closes', async () => {
  const onClose = vi.fn();
  renderDocumentUi(
    <WorkflowReadDrawer kind="usage" workflow={workflow} canViewOfferings onClose={onClose} />
  );
  expect(mocks.offerings).toHaveBeenCalledWith(
    { workflowDefinitionId: workflow.id, skipCount: 0, maxResultCount: 10 },
    expect.objectContaining({ skip: false })
  );
  expect(mocks.workflow).not.toHaveBeenCalled();
  expect(screen.getByText('Class 1 admission')).toBeVisible();
  expect(screen.getByText('Active')).toBeVisible();
  expect(
    within(screen.getByRole('region', { name: 'Applications' })).getByText('12')
  ).toBeVisible();
  expect(screen.queryByRole('button', { name: /View Applications/i })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Close Workflow Usage' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
});

it('does not request offerings without view permission', () => {
  renderDocumentUi(
    <WorkflowReadDrawer
      kind="usage"
      workflow={workflow}
      canViewOfferings={false}
      onClose={vi.fn()}
    />
  );
  expect(mocks.offerings).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ skip: true })
  );
  expect(screen.getByText('You do not have permission to view linked offerings.')).toBeVisible();
  expect(screen.queryByText('Class 1 admission')).not.toBeInTheDocument();
});

it('never displays records from a different workflow version', () => {
  mocks.offerings.mockReturnValue({
    currentData: {
      totalCount: 1,
      items: [{ id: 'other', workflowDefinitionId: 'workflow-2', name: 'Unrelated offering' }],
    },
    refetch: mocks.retry,
  });
  renderDocumentUi(
    <WorkflowReadDrawer kind="usage" workflow={workflow} canViewOfferings onClose={vi.fn()} />
  );
  expect(screen.getByText('Data unavailable.')).toBeVisible();
  expect(screen.queryByText('Unrelated offering')).not.toBeInTheDocument();
});

it('shows an empty journey as a legitimate read-only state', () => {
  mocks.workflow.mockReturnValue({
    currentData: { ...workflow, stages: [], transitions: [] },
    refetch: mocks.retry,
  });
  renderDocumentUi(
    <WorkflowReadDrawer kind="preview" workflow={workflow} canViewOfferings onClose={vi.fn()} />
  );
  expect(screen.getByText('No stages have been configured yet.')).toBeVisible();
});

it('shows an empty usage as a legitimate read-only state', () => {
  mocks.offerings.mockReturnValue({
    currentData: { totalCount: 0, items: [] },
    refetch: mocks.retry,
  });
  renderDocumentUi(
    <WorkflowReadDrawer
      kind="usage"
      workflow={{ ...workflow, offeringCount: 0 }}
      canViewOfferings
      onClose={vi.fn()}
    />
  );
  expect(screen.getByText('No linked offerings.')).toBeVisible();
});
