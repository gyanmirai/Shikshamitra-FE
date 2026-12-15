import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  PaymentHistoryItem,
  PaymentHistoryReceipt,
} from 'src/redux/feeCollection/feeCollection';

import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { fDate } from 'src/utils/format-time';
import { shikshaMitraToast } from 'src/components/toast';
import { financePermissions } from 'src/constants/finance-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useDownloadReceiptPdfMutation } from 'src/redux/feeCollection/feeCollection';
import { useFinancePermissions } from 'src/screens/finance/hooks/useFinancePermissions';
import { type PaymentMethod, PaymentMethodLabels } from 'src/enums/finance-payment-method';
import {
  feeInstallmentStatusLabel,
  FeeCollectionStatusOptions,
  FeeCollectionStatusTypeColors,
} from 'src/enums/fee-collection-type';

import { formatFeeDetailsAmount } from './student-fee-format';

const ReceiptPreviewDialog = dynamic(
  () =>
    import('src/screens/finance/InvoiceAndReceipt/Components/ReceiptManagement/Components/ReceiptPreviewDialog')
);

export function StudentFeePayments({ payments }: { payments?: PaymentHistoryItem[] }) {
  const access = useFinancePermissions(financePermissions.fees.invoicesAndReceipts);
  const [downloadPdf] = useDownloadReceiptPdfMutation();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [previewReceiptId, setPreviewReceiptId] = useState<string | null>(null);
  const downloadLock = useRef(false);

  const downloadReceipt = async (receipt: PaymentHistoryReceipt) => {
    if (!access.canView || downloadLock.current) return;
    downloadLock.current = true;
    setDownloadingId(receipt.receiptId);
    try {
      // Saved document IDs, never collection IDs, identify downloadable receipts.
      const blob = await downloadPdf({ receiptId: receipt.receiptId }).unwrap();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Receipt-${receipt.receiptNumber.replace(/[^a-zA-Z0-9_-]/g, '-')}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      shikshaMitraToast.error({
        message:
          parseApiProblemDetail(error).detail ||
          'Unable to download the receipt. Please try again.',
      });
    } finally {
      downloadLock.current = false;
      setDownloadingId(null);
    }
  };

  const columns: IColumn[] = [
    {
      id: 'receiptNumber',
      label: 'Receipt number',
      width: 145,
      minWidth: 145,
      sticky: true,
      stickyPosition: 'left',
      stickyOnMobile: false,
      filterType: 'string',
      isFilter: true,
    },
    {
      id: 'date',
      label: 'Payment date',
      minWidth: 104,
      filterType: 'date',
      isFilter: true,
      render: (value) => (value ? fDate(value, 'DD-MM-YYYY') : '—'),
    },
    {
      id: 'amount',
      label: 'Amount',
      minWidth: 104,
      filterType: 'number',
      isFilter: true,
      cellSx: { textAlign: 'right' },
      render: (value: number) => formatFeeDetailsAmount(value) ?? '—',
    },
    {
      id: 'paymentMethodLabel',
      label: 'Payment method',
      minWidth: 128,
      filterType: 'string',
      isFilter: true,
    },
    {
      id: 'status',
      label: 'Status',
      width: 112,
      minWidth: 112,

      filterType: 'enum',
      enumOptions: FeeCollectionStatusOptions,
      isFilter: true,
      render: (value: PaymentHistoryItem['status']) =>
        value == null ? (
          '—'
        ) : (
          <Label color={FeeCollectionStatusTypeColors[value] || 'default'}>
            {feeInstallmentStatusLabel(value)}
          </Label>
        ),
    },
  ];

  if (access.canView)
    columns.push({
      id: 'actions',
      label: 'Actions',
      sticky: true,
      width: 168,
      minWidth: 168,

      isFilter: false,
      isSort: false,
      excludeFromExport: true,
      render: (_, row) => {
        const payment = row as PaymentHistoryItem;
        const saved = payment.receipts?.filter((receipt) => receipt.hasPdf);
        if (!saved?.length) return 'Unavailable';
        return (
          <AdaptiveThreeDotsActions
            directActionLimit={3}
            collapseOnOverflow={false}
            moreLabel={`More receipts for ${payment.receiptNumber}`}
            sx={{ justifyContent: 'flex-end' }}
            actions={saved.flatMap((receipt) => [
              {
                id: `${receipt.receiptId}-preview`,
                label: `Preview ${receipt.isProvisional ? 'provisional receipt' : 'receipt'} ${receipt.receiptNumber}`,
                icon: GlobalIcons.eye,
                onClick: () => setPreviewReceiptId(receipt.receiptId),
              },
              {
                id: receipt.receiptId,
                label: `Download receipt ${receipt.receiptNumber}`,
                icon: GlobalIcons.download,
                loading: downloadingId === receipt.receiptId,
                disabled: downloadingId !== null,
                tooltip: downloadingId
                  ? 'A receipt download is in progress.'
                  : `Download ${receipt.scope.toLowerCase()} receipt ${receipt.receiptNumber}`,
                onClick: () => {
                  downloadReceipt(receipt);
                },
              },
            ])}
          />
        );
      },
    });

  return (
    <>
      <CustomizableTable
        tableId="student-profile-receipt-details"
        tableTitle="Payment History"
        variant="embedded"
        noDataText="No payments recorded."
        isSearch={false}
        isFilter={false}
        isPagination
        rowsPerPage={10}
        rowsPerPageOptions={[10, 25, 50]}
        showToolbar={false}
        isShowedDense={false}
        wrapperProps={{ sx: { flex: 1, minHeight: { xs: 216, lg: 0 } } }}
        tableContainerProps={{ sx: { height: 1 } }}
        columns={columns}
        data={(payments ?? []).map((payment) => ({
          ...payment,
          paymentMethodLabel:
            [...new Set(payment.paymentMethods ?? [])]
              .map((method) => PaymentMethodLabels[method as PaymentMethod] ?? 'Unknown method')
              .join(', ') || 'Not recorded',
        }))}
      />
      {access.canView && previewReceiptId && (
        <ReceiptPreviewDialog
          receiptId={previewReceiptId}
          onClose={() => setPreviewReceiptId(null)}
          onSelectReceipt={setPreviewReceiptId}
        />
      )}
    </>
  );
}
