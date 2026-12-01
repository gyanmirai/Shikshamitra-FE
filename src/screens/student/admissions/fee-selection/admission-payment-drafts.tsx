'use client';

import type { RootState } from 'src/redux/store';
import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type { AssignmentRequest } from 'src/redux/finance/studentFeeAssignment';

import { useSelector } from 'react-redux';
import { useState, useContext, useCallback, createContext } from 'react';

export type AmountDraft = { amount: number | null; zeroReason?: string; touched?: boolean };

type PaymentDraft = {
  assignment?: { key: string; request: AssignmentRequest | null };
  amounts?: { key: string; amounts: Record<string, AmountDraft> };
  confirmedAssignment?: { savedAt: string; request: AssignmentRequest };
};
type Drafts = Record<string, PaymentDraft>;
const DraftsContext = createContext<[Drafts, Dispatch<SetStateAction<Drafts>>] | null>(null);

function PaymentDraftScope({ children }: { children: ReactNode }) {
  const drafts = useState<Drafts>({});
  return <DraftsContext.Provider value={drafts}>{children}</DraftsContext.Provider>;
}

export function AdmissionPaymentDraftProvider({ children }: { children: ReactNode }) {
  const owner = useSelector((state: RootState) => {
    const { user, sessionContext } = state.auth;
    return user?.sub ? JSON.stringify([sessionContext?.tenantId ?? user.tenantid, user.sub]) : null;
  });
  return owner ? <PaymentDraftScope key={owner}>{children}</PaymentDraftScope> : children;
}

export function useAdmissionPaymentDraft<Field extends keyof PaymentDraft>(
  scope: string | undefined,
  field: Field
): [PaymentDraft[Field], Dispatch<SetStateAction<PaymentDraft[Field]>>] {
  const context = useContext(DraftsContext);
  const [local, setLocal] = useState<PaymentDraft[Field]>();
  const setDrafts = context?.[1];
  const setValue = useCallback<Dispatch<SetStateAction<PaymentDraft[Field]>>>(
    (action) => {
      if (!scope || !setDrafts) {
        setLocal(action);
        return;
      }
      setDrafts((previous) => {
        const current = previous[scope];
        const value = typeof action === 'function' ? action(current?.[field]) : action;
        return value === current?.[field]
          ? previous
          : { ...previous, [scope]: { ...current, [field]: value } };
      });
    },
    [field, scope, setDrafts]
  );
  return [scope && context ? context[0][scope]?.[field] : local, setValue];
}
