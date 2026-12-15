import { it, expect } from 'vitest';

import { workflowArchiveErrorMessage } from './workflow-archive-error';

it('reads the active count from an ABP error envelope', () => {
  expect(
    workflowArchiveErrorMessage({
      data: {
        error: {
          code: 'Admissions.WorkflowInUse',
          message: 'One or more business rules were violated.',
          data: { ActiveOfferingCount: 13 },
        },
      },
    })
  ).toBe(
    '13 active offerings use this workflow. Deactivate them or change their workflow before archiving.'
  );
});

it('uses singular guidance for one active offering', () => {
  expect(workflowArchiveErrorMessage({ data: { data: { activeOfferingCount: 1 } } })).toBe(
    '1 active offering uses this workflow. Deactivate it or change its workflow before archiving.'
  );
});

it('provides actionable guidance without inventing a count for an older server', () => {
  expect(
    workflowArchiveErrorMessage({
      data: {
        errorCode: 'Admissions.WorkflowInUse',
        detail: 'One or more business rules were violated.',
      },
    })
  ).toBe(
    'Active offerings use this workflow. Deactivate them or change their workflow before archiving.'
  );
});
