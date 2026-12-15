/** Cash is received at the counter and has no receiving school bank account. */
export const collectionPaymentDetails = <T>(
  paymentMethod: string,
  details: Record<string, T>
): Record<string, T> =>
  Object.fromEntries(
    Object.entries(details).filter(([key]) => paymentMethod !== 'Cash' || key !== 'bankAccount')
  );

export function collectionPaymentCommandDetails<T>(paymentMethod: string, details: Record<string, T>) {
  const paymentDetails = collectionPaymentDetails(paymentMethod, details);
  if (paymentMethod !== 'UPI' || !('transactionId' in paymentDetails)) return paymentDetails;

  const { transactionId, ...otherDetails } = paymentDetails;
  return { ...otherDetails, upiTransactionId: transactionId };
}
