import type {
  TransactionCategoryKind,
  UpdateExistingTransactionCategoryUses,
} from 'src/redux/finance/transactionCategoryVersions';

import { useRef } from 'react';
import { useGetTransactionCategoryVersionImpactQuery } from 'src/redux/finance/transactionCategoryVersions';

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
