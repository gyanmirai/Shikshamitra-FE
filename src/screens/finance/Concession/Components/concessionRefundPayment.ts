import type {
  ConcessionRefundImpact,
  ConcessionRefundPayment,
  ConcessionRefundReference,
} from 'src/redux/finance/ConcessionManagement/types';

import { financePaymentNameSchema, isFinancePaymentNameField } from 'src/utils/finance-name';
import { concessionRequestErrorMessage } from 'src/utils/concession-request-error';
import { isApiProblemCodeMessage } from 'src/utils/api-problem-details';

import { getAllowedRefundMethodOptions } from '../../feeRefund/NewRefundForm/refundPayoutMethods';
import {
  isRefundRequestField,
  refundPaymentMethodsConfig,
} from '../../feeRefund/NewRefundForm/refundPaymentDetailsConfig';

export type ConcessionRefundPaymentDraft = Pick<
  ConcessionRefundPayment,
  'method' | 'paymentDetails' | 'expenseCategoryId'
>;

export const emptyConcessionRefundPayment: ConcessionRefundPaymentDraft = {
  method: '',
  paymentDetails: {},
};

export const requiresConcessionRefundPayment = (impact?: ConcessionRefundImpact | null) =>
  Boolean(impact?.autoCreateRefund && (impact.refundRequestAmount ?? 0) > 0);

export function getConcessionRefundBlockerMessage(blocker?: string | null) {
  const message = blocker?.trim();
  if (!message || !isApiProblemCodeMessage(message)) return message;
  return (
    concessionRequestErrorMessage(message) ||
    'The refund could not be prepared. Reopen the approval preview and review the fee receipts and refunds.'
  );
}

export const getConcessionRefundMethodOptions = (impact: ConcessionRefundImpact) =>
  getAllowedRefundMethodOptions(impact.allowedRefundMethods).filter(
    ({ value }) => value !== 'Cash' || impact.canCompleteCashRefund
  );

export const getConcessionRecipientFields = (method: string) =>
  (refundPaymentMethodsConfig[method] ?? []).filter((field) => isRefundRequestField(field.name));

export function isValidConcessionRecipient(
  field: ReturnType<typeof getConcessionRecipientFields>[number],
  value: string
) {
  const trimmed = value.trim();
  if (isFinancePaymentNameField(field.name))
    return financePaymentNameSchema(field).isValidSync(trimmed);

  return (
    (!field.required || Boolean(trimmed)) &&
    (!field.maxLength || trimmed.length <= field.maxLength) &&
    (!field.pattern || new RegExp(field.pattern).test(trimmed))
  );
}

export function getConcessionRefundPaymentCommand(
  impact: ConcessionRefundImpact | null | undefined,
  draft: ConcessionRefundPaymentDraft
): ConcessionRefundPayment | undefined {
  if (
    !impact ||
    !requiresConcessionRefundPayment(impact) ||
    impact.refundBlocker ||
    !impact.refundPreviewFingerprint ||
    !getConcessionRefundMethodOptions(impact).some(({ value }) => value === draft.method)
  )
    return undefined;

  const fields = getConcessionRecipientFields(draft.method);
  if (
    !fields.every((field) =>
      isValidConcessionRecipient(field, draft.paymentDetails[field.name] ?? '')
    )
  )
    return undefined;

  const cash = draft.method === 'Cash';
  if (cash && (impact.canFundCashRefund === false || !draft.expenseCategoryId))
    return undefined;

  return {
    method: draft.method,
    previewFingerprint: impact.refundPreviewFingerprint,
    paymentDetails: Object.fromEntries(
      fields.map(({ name }) => [name, (draft.paymentDetails[name] ?? '').trim()])
    ),
    // The explicit "Approve and pay cash" action confirms the handover on submission.
    ...(cash && { expenseCategoryId: draft.expenseCategoryId, cashHandoverConfirmed: true }),
  };
}

export const unknownConcessionApprovalMessage =
  'The approval result could not be confirmed. Retry this approval to check the saved result before making another payment.';

export const requiresFreshConcessionApproval = (errorCode?: string | null) =>
  errorCode === 'Finance:Concession:010020' ||
  errorCode === 'Finance:Concession:010030' ||
  errorCode === 'Finance:Concession:010034' ||
  errorCode === 'Finance:Concession:010038' ||
  errorCode === 'Finance:Concession:030003';

export function isConcessionApprovalOutcomeUnknown(error: unknown) {
  if (!error || typeof error !== 'object' || !('status' in error)) return false;
  const { status } = error;
  return (
    (typeof status === 'number' && status >= 500) ||
    status === 'FETCH_ERROR' ||
    status === 'TIMEOUT_ERROR' ||
    status === 'PARSING_ERROR'
  );
}

export function concessionApprovalSuccessMessage(refunds?: readonly ConcessionRefundReference[]) {
  if (!refunds?.length) return 'Concession approved successfully.';
  if (refunds.every(({ status }) => status === 'Processed' || status === 'Completed'))
    return refunds.every(({ method }) => method === 'Cash')
      ? 'Concession approved and cash paid. View the payout in Completed refunds or Cash Management expenses.'
      : 'Concession approved. View the payout in Completed refunds.';
  if (refunds.every(({ status }) => status === 'Approved'))
    return 'Concession approved. Record the payout in Approved refunds.';
  return 'Concession approved. View the linked requests in Refunds.';
}
