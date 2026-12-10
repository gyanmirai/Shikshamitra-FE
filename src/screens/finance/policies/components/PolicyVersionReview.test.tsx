import { screen } from '@testing-library/react';
import { it, vi, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { renderWithProviders as render } from 'src/test/test-utils';

import { PolicyVersionReview } from './PolicyVersionReview';

const preview = vi.hoisted(() => vi.fn());

vi.mock('src/redux/finance/policyVersionImpact', () => ({
  useGetPolicyVersionImpactQuery: preview,
}));

describe('policy version review', () => {
  it.each(['collection', 'concession', 'refund', 'proration'] as const)(
    'only creates a version for future use when an existing %s policy is referenced',
    async (family) => {
      const user = userEvent.setup();
      const save = vi.fn().mockResolvedValue(undefined);
      preview.mockReturnValue({
        currentData: {
          currentVersion: 5,
          draftFeeStructureCount: 2,
          publishedFeeStructureCount: 4,
          eligiblePublishedFeeStructureCount: 3,
          protectedDraftCount: 1,
          canUpdateExistingUses: true,
        },
        refetch: vi.fn(),
      });
      render(
        <PolicyVersionReview
          request={{ family, id: 'policy-1', name: 'School policy', version: 4, save }}
          onCancel={vi.fn()}
        />
      );

      expect(
        screen.queryByRole('button', { name: 'Create version and update existing uses' })
      ).not.toBeInTheDocument();
      expect(screen.queryByRole('textbox', { name: /reason/i })).not.toBeInTheDocument();
      expect(screen.getByText('3 draft fee structures')).toBeVisible();
      expect(screen.getByText('4 published fee structures')).toBeVisible();

      await user.click(screen.getByRole('button', { name: 'Create version for future use' }));
      expect(save).toHaveBeenCalledExactlyOnceWith({
        expectedPolicyVersion: 4,
        updateExistingUses: false,
      });
    }
  );

  it('uses the version returned by the preview when the editor has no version', async () => {
    const user = userEvent.setup();
    const save = vi.fn().mockResolvedValue(undefined);
    preview.mockReturnValue({
      currentData: {
        currentVersion: 7,
        draftFeeStructureCount: 0,
        publishedFeeStructureCount: 0,
        eligiblePublishedFeeStructureCount: 0,
        protectedDraftCount: 0,
        canUpdateExistingUses: false,
      },
      refetch: vi.fn(),
    });
    render(
      <PolicyVersionReview
        request={{ family: 'refund', id: 'policy-2', name: 'Refund policy', save }}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText('No fee structure uses were found in your scope.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Create version for future use' }));
    expect(save).toHaveBeenCalledExactlyOnceWith({
      expectedPolicyVersion: 7,
      updateExistingUses: false,
    });
  });
});
