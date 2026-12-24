import type { AssignmentHead } from 'src/redux/finance/studentFeeAssignment';
import type { AdmissionVariableFeeHead } from 'src/redux/student/admissions/admission-fee-collection-types';

import { Label } from 'src/components/label';
import { amountError } from 'src/screens/finance/settings/FeeStructure/feeStructureModel';
import { FeeStructureEditor, FeeHeadSelectionRow } from 'src/components/fee-structure-selection';
import VariableFeeAmountFields from 'src/screens/finance/FeeStructureAssign/Components/VariableFeeAmountFields';

import { type AmountDraft, useAdmissionPaymentDraft } from './admission-payment-drafts';

const emptyDraft: AmountDraft = { amount: null };

function amountIssue(head: AssignmentHead, draft: AmountDraft) {
  if (draft.amount == null && head.supportsMonthlyRate) return 'Enter a monthly amount.';
  return amountError(draft.amount, true);
}

function reasonIssue(draft: AmountDraft) {
  if (draft.amount !== 0) return undefined;
  const reason = draft.zeroReason?.trim();
  if (!reason) return 'Explain why this fee amount is zero.';
  return reason.length > 500 ? 'Use 500 characters or fewer.' : undefined;
}

export function useAdmissionFeeAmounts(
  heads: AssignmentHead[],
  structureKey: string,
  draftScope?: string
) {
  const orderedHeads = [...heads].sort((left, right) =>
    left.feeHeadId.localeCompare(right.feeHeadId)
  );
  const key = JSON.stringify([
    structureKey,
    orderedHeads.map((head) => [
      head.feeHeadId,
      head.paymentTermVersionId,
      head.supportsMonthlyRate,
    ]),
  ]);
  const [draft, setDraft] = useAdmissionPaymentDraft(draftScope, 'amounts');
  const amounts = draft?.key === key ? draft.amounts : undefined;
  const change = (id: string, update: Partial<AmountDraft>) =>
    setDraft((previous) => {
      const current = previous?.key === key ? previous.amounts : {};
      return { key, amounts: { ...current, [id]: { ...(current[id] ?? emptyDraft), ...update } } };
    });
  const values = orderedHeads.flatMap<AdmissionVariableFeeHead>((head) => {
    const entry = amounts?.[head.feeHeadId] ?? emptyDraft;
    if (entry.amount == null || amountIssue(head, entry) || reasonIssue(entry)) return [];
    return [
      {
        feeHeadId: head.feeHeadId,
        amount: entry.amount,
        ...(head.supportsMonthlyRate && { isMonthlyRate: true }),
        zeroAmountReason: entry.amount === 0 ? entry.zeroReason?.trim() : undefined,
      },
    ];
  });
  return {
    amounts,
    change,
    values,
    ready: values.length === heads.length,
    clear: () => setDraft(undefined),
  };
}

export function AdmissionFeeAmounts({
  heads,
  controller,
  disabled,
}: {
  heads: AssignmentHead[];
  controller: ReturnType<typeof useAdmissionFeeAmounts>;
  disabled: boolean;
}) {
  return (
    <FeeStructureEditor
      heads={heads}
      selectionLocked
      renderRow={(head) => {
        const entry = controller.amounts?.[head.feeHeadId] ?? emptyDraft;
        return (
          <FeeHeadSelectionRow
            key={head.feeHeadId}
            name={head.feeHeadName}
            labelAdornment={<Label>Variable</Label>}
            amount={
              <VariableFeeAmountFields
                label={
                  head.supportsMonthlyRate
                    ? 'Monthly amount'
                    : head.isOneTime
                      ? `${head.feeHeadName} amount`
                      : 'Amount for the term'
                }
                amount={entry.amount}
                zeroReason={entry.zeroReason}
                disabled={disabled}
                error={entry.touched ? amountIssue(head, entry) : undefined}
                reasonError={entry.touched ? reasonIssue(entry) : undefined}
                helperText={
                  head.supportsMonthlyRate ? 'Charged for each covered month.' : undefined
                }
                onBlur={() => controller.change(head.feeHeadId, { touched: true })}
                onAmountChange={(amount) => controller.change(head.feeHeadId, { amount })}
                onReasonChange={(zeroReason) => controller.change(head.feeHeadId, { zeroReason })}
              />
            }
          />
        );
      }}
    />
  );
}
