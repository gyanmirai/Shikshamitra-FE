type InstrumentDetails = Record<string, string | undefined>;

export function reconciliationPaymentEvidence(details?: InstrumentDetails | null) {
  if (!details) return [];

  return [
    { label: 'UPI ID/VPA', value: details.upiId },
    { label: 'Cheque number', value: details.chequeNumber },
    { label: 'Demand draft number', value: details.ddNumber },
    {
      label: 'Transaction ID',
      value: details.upiTransactionId || details.transactionReferenceNumber || details.transactionId,
    },
  ].filter((field) => Boolean(field.value?.trim()));
}
