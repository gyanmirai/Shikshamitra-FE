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
  const draftUses =
    (currentData?.draftFeeStructureCount ?? 0) + (currentData?.protectedDraftCount ?? 0);
  const publishedUses = currentData?.publishedFeeStructureCount ?? 0;
  const usages: string[] = [];
  if (draftUses > 0) {
    usages.push(describeCount(draftUses, 'draft fee structure'));
  }
  if (publishedUses > 0) {
    usages.push(describeCount(publishedUses, 'published fee structure'));
  }

  const save = async () => {
    if (!currentData || isFetching || isError || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await request.save({
        expectedPolicyVersion: request.version ?? currentData.currentVersion,
        updateExistingUses: false,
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
      loading={isFetching || (!currentData && !isError)}
      error={isError}
      saving={saving}
      onRetry={refetch}
      onCancel={onCancel}
      onSave={save}
    />
  );
}
