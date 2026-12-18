import type { PayslipDocument, PayslipDelivery } from 'src/redux/hr/payslip-api';

import { useRef, useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import { useSendPayslipMutation } from 'src/redux/hr/payslip-api';

import { payslipActionError } from './payslip-action-error';

export const deliveryLabels = {
  QUEUED: 'Queued',
  PROCESSING: 'Sending',
  PROVIDER_ACCEPTED: 'Accepted by email provider',
  FAILED: 'Failed',
  UNCERTAIN: 'Send outcome unknown',
  SUPERSEDED: 'Document replaced',
};

type SendContext = {
  currentDocument?: PayslipDocument;
  canMutateCurrent: boolean;
  deliveries: { currentData?: PayslipDelivery[]; isFetching: boolean; isError: boolean };
};

export function usePayslipSend({ currentDocument, canMutateCurrent, deliveries }: SendContext) {
  const [resendConfirmation, setResendConfirmation] = useState<string | null>(null);
  const [send, sending] = useSendPayslipMutation();
  const unconfirmedSendKeys = useRef(new Map<string, string>());
  const previousAttempts =
    deliveries.currentData?.filter((attempt) => attempt.documentId === currentDocument?.id) ?? [];
  const queued = previousAttempts.some((attempt) =>
    ['QUEUED', 'PROCESSING'].includes(attempt.status)
  );
  const sendBlocked =
    !canMutateCurrent ||
    !currentDocument?.recipientEmail ||
    queued ||
    sending.isLoading ||
    deliveries.isFetching ||
    deliveries.isError;
  const handleSend = async () => {
    if (!currentDocument || sendBlocked) return;
    const pendingKey = unconfirmedSendKeys.current.get(currentDocument.id);
    const acknowledged = previousAttempts.some((attempt) => attempt.idempotencyKey === pendingKey);
    const key = pendingKey && !acknowledged ? pendingKey : crypto.randomUUID();
    unconfirmedSendKeys.current.set(currentDocument.id, key);
    try {
      const result = await send({ documentId: currentDocument.id, idempotencyKey: key }).unwrap();
      if (
        !result?.id ||
        result.documentId !== currentDocument.id ||
        result.idempotencyKey !== key ||
        !Object.hasOwn(deliveryLabels, result.status)
      ) {
        shikshaMitraToast.error({
          message:
            'The server response could not be confirmed. Check delivery history and try again.',
        });
        return;
      }
      if (unconfirmedSendKeys.current.get(currentDocument.id) === key)
        unconfirmedSendKeys.current.delete(currentDocument.id);

      if (result.status === 'PROVIDER_ACCEPTED') {
        shikshaMitraToast.success({
          message: 'This payslip request was already accepted by the email provider.',
        });
      } else if (result.status === 'QUEUED' || result.status === 'PROCESSING') {
        shikshaMitraToast.success({ message: 'Payslip queued for email.' });
      } else {
        const message =
          result.status === 'FAILED'
            ? 'This delivery attempt failed. Review delivery history before resending.'
            : result.status === 'UNCERTAIN'
              ? 'The send outcome is unknown. Confirm receipt before resending.'
              : 'This delivery attempt was replaced. Refresh the payslip before resending.';
        shikshaMitraToast.error({ message });
      }
    } catch (error) {
      shikshaMitraToast.error({
        message: payslipActionError(error, 'Payslip could not be queued.'),
      });
    } finally {
      // History can acknowledge a lost response. A new attempt requires a new confirmation.
      setResendConfirmation(null);
    }
  };
  return {
    sending,
    resendConfirmation,
    setResendConfirmation,
    previousAttempts,
    sendBlocked,
    handleSend,
  };
}
