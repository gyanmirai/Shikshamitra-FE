import type {
  FinancePolicyFamily,
  PolicyVersionChoice,
} from 'src/redux/finance/policyVersionImpact';

import { useRef, useState } from 'react';
import { useGetPolicyVersionImpactQuery } from 'src/redux/finance/policyVersionImpact';

import { FinanceVersionImpactDialog } from '../../settings/components/FinanceVersionImpactDialog';

export interface PolicyVersionReviewRequest {
  family: FinancePolicyFamily;
  id: string;
  name: string;
  version?: number;
  active: boolean;
  save: (choice: PolicyVersionChoice) => Promise<void>;
}

interface Props {
  request: PolicyVersionReviewRequest;
  onCancel: () => void;
}

function describeCount(count: number, label: string) {
  return `${count} ${label}${count === 1 ? '' : 's'}`;
}

export function PolicyVersionReview({ request, onCancel }: Props) {
  const { currentData, isFetching, isError, refetch } = useGetPolicyVersionImpactQuery(
    { family: request.family, id: request.id },
    { refetchOnMountOrArgChange: true }
  );
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const concession = request.family === 'concession';
  const draftUses = currentData?.draftFeeStructureCount ?? 0;
  const publishedToRevise = currentData?.eligiblePublishedFeeStructureCount ?? 0;
  const otherPublished = (currentData?.publishedFeeStructureCount ?? 0) - publishedToRevise;
  const canUpdateExisting = request.active && Boolean(currentData?.canUpdateExistingUses);
  const requireReason = canUpdateExisting && publishedToRevise > 0;
  let unavailableMessage: string | undefined;
  if (draftUses + publishedToRevise > 0) {
    if (!currentData?.canUpdateExistingUses) {
      unavailableMessage =
        'Updating existing uses requires permission to add or edit fee structures.';
    } else if (!request.active) {
      unavailableMessage = 'Set the new policy version to Active to update existing uses.';
    }
  }
  const usages: string[] = [];
  if (draftUses > 0) {
    usages.push(describeCount(draftUses, 'editable draft fee structure'));
  }
  if (publishedToRevise > 0) {
    usages.push(
      canUpdateExisting
        ? `${describeCount(publishedToRevise, 'published fee structure')} to revise`
        : describeCount(publishedToRevise, 'eligible published fee structure')
    );
  }
  if (otherPublished > 0) {
    usages.push(
      describeCount(
        otherPublished,
        concession ? 'historical published fee structure' : 'other published fee structure'
      )
    );
  }
  if (currentData?.protectedDraftCount) {
    usages.push(
      describeCount(
        currentData.protectedDraftCount,
        concession ? 'historical draft fee structure' : 'other draft fee structure'
      )
    );
  }

  const save = async (updateExistingUses: boolean, reason?: string) => {
    if (!currentData || isFetching || isError || savingRef.current) return;
    const existingUsesChangeReason = reason?.trim();
    if (updateExistingUses && (!canUpdateExisting || (requireReason && !existingUsesChangeReason)))
      return;
    savingRef.current = true;
    setSaving(true);
    try {
      await request.save({
        expectedPolicyVersion: request.version ?? currentData.currentVersion,
        updateExistingUses,
        ...(updateExistingUses
          ? {
              expectedDraftUseCount: currentData.draftFeeStructureCount,
              expectedPublishedUseCount: publishedToRevise,
              ...(existingUsesChangeReason ? { existingUsesChangeReason } : {}),
            }
          : {}),
      });
    } finally {
      onCancel();
    }
  };

  return (
    <FinanceVersionImpactDialog
      name={request.name}
      usages={usages}
      emptyUsageMessage="No fee structure uses were found in your scope."
      unavailableMessage={unavailableMessage}
      impactDetails={
        concession
          ? 'Future concession requests use the active policy version. Existing requests retain their stored versions.'
          : undefined
      }
      loading={isFetching || (!currentData && !isError)}
      error={isError}
      saving={saving}
      canUpdateExisting={canUpdateExisting}
      requireReason={requireReason}
      onRetry={refetch}
      onCancel={onCancel}
      onSave={save}
    />
  );
}
