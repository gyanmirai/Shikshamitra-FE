import { it, vi, expect, describe } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { renderWithProviders as render } from 'src/test/test-utils';

import { PolicyVersionReview } from './PolicyVersionReview';

const preview = vi.hoisted(() => vi.fn());

vi.mock('src/redux/finance/policyVersionImpact', () => ({
  useGetPolicyVersionImpactQuery: preview,
}));

describe('policy version review', () => {
  it('requires a reason and submits both counts when published uses will be revised', () => {
    const save = vi.fn().mockResolvedValue(undefined);
    preview.mockReturnValue({
      currentData: {
        currentVersion: 4,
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
        request={{
          family: 'collection',
          id: 'policy-1',
          name: 'Term collection',
          version: 4,
          active: true,
          save,
        }}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText('2 editable draft fee structures')).toBeVisible();
    expect(screen.getByText('3 published fee structures to revise')).toBeVisible();
    expect(screen.getByText('1 other published fee structure')).toBeVisible();
    const update = screen.getByRole('button', { name: 'Create version and update existing uses' });
    fireEvent.click(update);
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByText('Enter a reason to update published uses.')).toBeVisible();
    fireEvent.change(screen.getByRole('textbox', { name: /reason/i }), {
      target: { value: ' Update active class fee structures ' },
    });
    fireEvent.click(update);
    expect(save).toHaveBeenCalledWith({
      expectedPolicyVersion: 4,
      updateExistingUses: true,
      expectedDraftUseCount: 2,
      expectedPublishedUseCount: 3,
      existingUsesChangeReason: 'Update active class fee structures',
    });
  });

  it('can adopt a new version when all eligible uses are published', () => {
    const save = vi.fn().mockResolvedValue(undefined);
    preview.mockReturnValue({
      currentData: {
        currentVersion: 2,
        draftFeeStructureCount: 0,
        publishedFeeStructureCount: 1,
        eligiblePublishedFeeStructureCount: 1,
        protectedDraftCount: 0,
        canUpdateExistingUses: true,
      },
      refetch: vi.fn(),
    });
    render(
      <PolicyVersionReview
        request={{ family: 'proration', id: 'policy-3', name: 'Standard', active: true, save }}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText('1 published fee structure to revise')).toBeVisible();
    fireEvent.change(screen.getByRole('textbox', { name: /reason/i }), {
      target: { value: 'Apply from the next assignment' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Create version and update existing uses' })
    );
    expect(save).toHaveBeenCalledWith({
      expectedPolicyVersion: 2,
      updateExistingUses: true,
      expectedDraftUseCount: 0,
      expectedPublishedUseCount: 1,
      existingUsesChangeReason: 'Apply from the next assignment',
    });
  });

  it.each(['collection', 'refund', 'proration'] as const)(
    'offers both saves for %s when the only eligible use is a draft',
    (family) => {
      const save = vi.fn().mockResolvedValue(undefined);
      preview.mockReturnValue({
        currentData: {
          currentVersion: 3,
          draftFeeStructureCount: 1,
          publishedFeeStructureCount: 0,
          eligiblePublishedFeeStructureCount: 0,
          protectedDraftCount: 0,
          canUpdateExistingUses: true,
        },
        refetch: vi.fn(),
      });
      render(
        <PolicyVersionReview
          request={{ family, id: 'policy-with-draft', name: 'Draft use', active: true, save }}
          onCancel={vi.fn()}
        />
      );

      expect(screen.getByRole('button', { name: 'Create version for future use' })).toBeEnabled();
      expect(screen.queryByRole('textbox', { name: /reason/i })).not.toBeInTheDocument();
      const update = screen.getByRole('button', {
        name: 'Create version and update existing uses',
      });
      expect(update).toBeEnabled();
      fireEvent.click(update);
      expect(save).toHaveBeenCalledWith({
        expectedPolicyVersion: 3,
        updateExistingUses: true,
        expectedDraftUseCount: 1,
        expectedPublishedUseCount: 0,
      });
    }
  );

  it('keeps future saving available when the server denies adoption for a referenced policy', () => {
    const save = vi.fn().mockResolvedValue(undefined);
    preview.mockReturnValue({
      currentData: {
        currentVersion: 4,
        draftFeeStructureCount: 1,
        publishedFeeStructureCount: 1,
        eligiblePublishedFeeStructureCount: 1,
        protectedDraftCount: 0,
        canUpdateExistingUses: false,
      },
      refetch: vi.fn(),
    });
    render(
      <PolicyVersionReview
        request={{ family: 'refund', id: 'restricted', name: 'Restricted', active: true, save }}
        onCancel={vi.fn()}
      />
    );

    expect(
      screen.getByRole('button', { name: 'Create version and update existing uses' })
    ).toBeDisabled();
    expect(screen.getByText('1 eligible published fee structure')).toBeVisible();
    expect(
      screen.getByText('Updating existing uses requires permission to add or edit fee structures.')
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Create version for future use' }));
    expect(save).toHaveBeenCalledWith({ expectedPolicyVersion: 4, updateExistingUses: false });
  });

  it('keeps the future-use choice available when concession has only historical attachments', () => {
    const save = vi.fn().mockResolvedValue(undefined);
    preview.mockReturnValue({
      currentData: {
        currentVersion: 7,
        draftFeeStructureCount: 0,
        publishedFeeStructureCount: 1,
        eligiblePublishedFeeStructureCount: 0,
        protectedDraftCount: 0,
        canUpdateExistingUses: false,
      },
      refetch: vi.fn(),
    });
    render(
      <PolicyVersionReview
        request={{
          family: 'concession',
          id: 'policy-2',
          name: 'Sibling discount',
          active: true,
          save,
        }}
        onCancel={vi.fn()}
      />
    );

    expect(screen.getByText('1 historical published fee structure')).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Create version and update existing uses' })
    ).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Create version for future use' }));
    expect(save).toHaveBeenCalledWith({ expectedPolicyVersion: 7, updateExistingUses: false });
  });
});
