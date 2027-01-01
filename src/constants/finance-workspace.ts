// Session initialization needs these paths before the menu and icons load.
export const financeEntryPaths = {
  adjustments: '/finance/adjustments',
  feeCollection: '/finance/fee-collection',
  feeRefund: '/finance/fee-refund',
  concession: '/finance/concession',
  invoiceReceipt: '/finance/invoice-receipt',
  policies: {
    concessionPolicy: '/finance/concession-policy',
    refundPolicy: '/finance/refund-policy',
    collectionPolicy: '/finance/collection-policy',
    prorationPolicy: '/finance/proration-policy',
  },
};

export function isFinancePolicyWorkspace(pathname?: string) {
  const path = pathname?.replace(/\/+$/, '');
  return Object.values(financeEntryPaths.policies).some((policyPath) => policyPath === path);
}
