import type { AdmissionWorkflow } from 'src/redux/student/admissions/admission-workflows-api';

import { vi, it, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { WorkflowSidePanel } from './components/workflow-side-panel';
import { renderDocumentUi } from '../document-verification/document-ui-test-fixture';

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
const workflow = {
  id: 'workflow',
  name: 'Admission journey',
  status: 1,
  version: 1,
} as AdmissionWorkflow;
it('keeps simulation controls outside the read-only footer treatment', () => {
  renderDocumentUi(
    <WorkflowSidePanel
      panel="simulation"
      workflow={workflow}
      stages={[]}
      transitions={[]}
      canCreateVersion={false}
      governanceLoading={false}
      onClose={vi.fn()}
    />
  );
  expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
});
