import type { IColumn } from 'src/components/customizabaleTable/types';
import type {
  PaymentHistoryItem,
  PaymentHistoryReceipt,
} from 'src/redux/feeCollection/feeCollection';

import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { fDate } from 'src/utils/format-time';
import { Box, Typography } from '@mui/material';
import { useRef, useState, useEffect } from 'react';
import { formatNumber } from 'src/utils/formate_number';
import { shikshaMitraToast } from 'src/components/toast';
import { DetailSection } from 'src/components/detail-view';
import { financePermissions } from 'src/constants/finance-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useDownloadReceiptPdfMutation } from 'src/redux/feeCollection/feeCollection';
import { useFinancePermissions } from 'src/screens/finance/hooks/useFinancePermissions';
import { type PaymentMethod, PaymentMethodLabels } from 'src/enums/finance-payment-method';
import {
  FeeCollectionStatusType,
  feeInstallmentStatusLabel,
  FeeCollectionStatusOptions,
  FeeCollectionStatusTypeColors,
} from 'src/enums/fee-collection-type';

export default function PaymentHistory({
  payments,
  compact = false,
}: {
  payments?: PaymentHistoryItem[];
  compact?: boolean;
}) {
  const access = useFinancePermissions(financePermissions.fees.invoicesAndReceipts);
  const [downloadPdf] = useDownloadReceiptPdfMutation();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const downloadLock = useRef(false);
  const historyRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  const paymentCount = payments?.length ?? 0;
  const statusLabel = (value: FeeCollectionStatusType) =>
    compact && value === FeeCollectionStatusType.Reversed
      ? 'Rejected'
      : feeInstallmentStatusLabel(value);

  useEffect(() => {
    if (!compact) return undefined;
    const viewport = historyRef.current?.querySelector('.simplebar-content-wrapper');
    const content = viewport?.querySelector('.simplebar-content');
    if (!viewport || !content) return undefined;

    const measure = () => setOverflows(viewport.scrollHeight > viewport.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    observer.observe(content);
    return () => observer.disconnect();
  }, [compact, paymentCount]);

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
      width: compact ? 165 : 180,
      minWidth: compact ? 150 : 180,
      sticky: true,
      stickyPosition: 'left',
      filterType: 'string',
      isFilter: true,
    },
    {
      id: 'date',
      label: 'Date',
      minWidth: compact ? 115 : 150,
      filterType: 'date',
      isFilter: true,
      render: (value) => (value ? fDate(value, 'DD-MM-YYYY') : '—'),
    },
    {
      id: 'paymentMethodLabel',
      label: 'Payment method',
      minWidth: compact ? 135 : 180,
      filterType: 'string',
      isFilter: true,
    },
    {
      id: 'amount',
      label: 'Amount',
      minWidth: compact ? 104 : 140,
      filterType: 'number',
      isFilter: true,
      align: 'right',
      cellSx: { textAlign: 'right' },
      render: (value: number) => formatNumber(value, 'INR'),
    },
    {
      id: 'status',
      label: 'Status',
      width: compact ? 144 : 160,
      minWidth: compact ? 144 : 160,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      filterType: 'enum',
      enumOptions: compact
        ? FeeCollectionStatusOptions.map((option) =>
            option.value === FeeCollectionStatusType.Reversed
              ? { ...option, label: statusLabel(option.value) }
              : option
          )
        : FeeCollectionStatusOptions,
      isFilter: true,
      render: (value: PaymentHistoryItem['status']) =>
        value == null ? (
          '—'
        ) : (
          <Label
            color={
              compact && value === FeeCollectionStatusType.Reversed
                ? 'error'
                : FeeCollectionStatusTypeColors[value] || 'default'
            }
          >
            {statusLabel(value)}
          </Label>
        ),
    },
  ];

  if (access.canView)
    columns.push({
      id: 'actions',
      label: 'Actions',
      width: 100,
      minWidth: 100,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      isFilter: false,
      isSort: false,
      excludeFromExport: true,
      render: (_, row) => {
        const payment = row as PaymentHistoryItem;
        if (!payment.receipts?.length) return 'Unavailable';
        return (
          <AdaptiveThreeDotsActions
            directActionLimit={2}
            collapseOnOverflow={false}
            moreLabel={`More receipts for ${payment.receiptNumber}`}
            sx={{ justifyContent: 'flex-end' }}
            actions={payment.receipts.map((receipt) => ({
              id: receipt.receiptId,
              label: `Download ${receipt.isProvisional ? 'provisional receipt' : 'receipt'} ${receipt.receiptNumber}`,
              icon: GlobalIcons.download,
              loading: downloadingId === receipt.receiptId,
              disabled: downloadingId !== null,
              tooltip: downloadingId
                ? 'A receipt download is in progress.'
                : `${receipt.hasPdf ? 'Download' : 'Generate and download'} ${receipt.scope.toLowerCase()} receipt ${receipt.receiptNumber}`,
              onClick: () => {
                downloadReceipt(receipt);
              },
            }))}
          />
        );
      },
    });

  return (
    <DetailSection
      helpText={
        compact
          ? 'Original collection amounts, dates, payment methods and status. Rejected payments remain in history. Use Actions to download linked receipts when available.'
          : 'Original collection amounts, dates, methods and current transaction status. Reversed transactions remain in history. Download the linked saved receipt documents from Actions.'
      }
      title="Payment History"
      icon="mdi:history"
      contentSpacing={compact ? 1 : undefined}
      sx={compact ? { p: 1 } : undefined}
    >
      <Box ref={historyRef} sx={{ minWidth: 0 }}>
        <CustomizableTable
          tableId="student-receipt-details"
          tableTitle="Payment History"
          variant="embedded"
          noDataText="No payments recorded."
          isSearch={false}
          isFilter
          isPagination={false}
          showToolbar={false}
          isShowedDense={false}
          wrapperProps={{ sx: { height: 'auto', flex: 'unset' } }}
          tableContainerProps={{
            sx: { height: 'auto', ...(compact && { maxHeight: 248 }) },
          }}
          columns={columns}
          data={(payments ?? []).map((payment) => ({
            ...payment,
            id: payment.paymentId,
            paymentMethodLabel:
              [...new Set(payment.paymentMethods ?? [])]
                .map((method) => PaymentMethodLabels[method as PaymentMethod] ?? 'Unknown method')
                .join(', ') || 'Not recorded',
          }))}
        />
      </Box>
      {compact && paymentCount > 0 && (
        <Typography variant="caption" color="text.secondary">
          {paymentCount} {paymentCount === 1 ? 'payment' : 'payments'}
          {overflows ? ' · Scroll for more payments' : ''}
        </Typography>
      )}
    </DetailSection>
  );
}
