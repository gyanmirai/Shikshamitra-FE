import type {
  TransactionCategoryKind,
  UpdateExistingTransactionCategoryUses,
} from 'src/redux/finance/transactionCategoryVersions';

import { useRef } from 'react';
import { useGetTransactionCategoryVersionImpactQuery } from 'src/redux/finance/transactionCategoryVersions';

import { usageCount } from './FinanceLifecycleImpact';
import { FinanceVersionImpactDialog } from './FinanceVersionImpactDialog';

interface TransactionCategoryVersionDialogProps {
  id: string;
  kind: TransactionCategoryKind;
  name: string;
  saving: boolean;
  onCancel: () => void;
  onSave: (uses?: UpdateExistingTransactionCategoryUses, refresh?: () => void) => Promise<void>;
}

export function TransactionCategoryVersionDialog({
  id,
  kind,
  name,
  saving,
  onCancel,
  onSave,
}: TransactionCategoryVersionDialogProps) {
  const savingRef = useRef(false);
  const impact = useGetTransactionCategoryVersionImpactQuery({ id, kind }, {
    refetchOnMountOrArgChange: true,
  });
  const count = impact.currentData?.updatableTransactionCount ?? 0;
  const token = impact.currentData?.existingUsesToken;

  return (
    <FinanceVersionImpactDialog
      name={name}
      usages={impact.currentData?.usageAreas ?? []}
      canUpdateExisting={count > 0 && !!token}
      loading={impact.isFetching}
      error={impact.isError}
      saving={saving}
      requireReason
      reasonTarget="existing uses"
      impactDetails={[
        'Future use keeps saved transaction labels and category links.',
        count > 0 ? `Updating existing uses shows the revised name on ${usageCount(count, `${kind} transaction`)}.` : '',
        'Recorded amounts, category versions, and accounting stay as saved.',
      ].filter(Boolean).join(' ')}
      unavailableMessage="There are no eligible transactions whose category label you can update."
      onCancel={() => {
        if (!savingRef.current) onCancel();
      }}
      onRetry={impact.refetch}
      onSave={async (updateExisting, reason) => {
        if (savingRef.current || (updateExisting && (!count || !token || !reason))) return;
        savingRef.current = true;
        try {
          await onSave(updateExisting && token && reason ? {
            updateExistingUses: true,
            expectedExistingUseCount: count,
            existingUsesToken: token,
            changeReason: reason,
          } : undefined, impact.refetch);
        } finally {
          savingRef.current = false;
        }
      }}
    />
  );
}
