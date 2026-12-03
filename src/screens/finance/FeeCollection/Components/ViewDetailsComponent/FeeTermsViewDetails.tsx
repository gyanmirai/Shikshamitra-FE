import type { IColumn } from 'src/components/customizabaleTable/types';
import type { FeeHeadSummary, FeeChargeDetail } from 'src/redux/feeCollection/feeCollection';

import { formatNumber } from 'src/utils/formate_number';
import { Label, type LabelColor } from 'src/components/label';
import CustomizableTable from 'src/components/customizabaleTable';
import {
  FeeCollectionStatusType,
  feeInstallmentStatusLabel,
  chargeCollectionStatusLabel,
  FeeCollectionStatusTypeColors,
} from 'src/enums/fee-collection-type';

interface FeeTermsData {
  feeHeads?: FeeHeadSummary[];
  charges?: FeeChargeDetail[];
}

export function FeeTermsTable({
  section,
  feeHeads = [],
  charges = [],
}: FeeTermsData & { section: 'feeHeads' | 'charges' }) {
  const isCharge = section === 'charges';
  const columns: IColumn[] = [
    {
      id: 'name',
      label: isCharge ? 'Charge name' : 'Fee head',
      minWidth: 170,
      width: 200,
      sticky: true,
      stickyPosition: 'left',
      isFilter: true,
      filterType: 'string',
    },
    ...(isCharge
      ? ['total', 'paid', 'pending']
      : ['total', 'concession', 'netFee', 'paid', 'pending']
    ).map((id) => ({
      cellSx: { textAlign: 'right' as const },
      id,
      minWidth: 102,
      isFilter: true,
      filterType: 'number' as const,
      label: (
        {
          total: 'Total',
          concession: 'Concession',
          netFee: 'Net fee',
          paid: 'Paid',
          pending: 'Pending',
        } as Record<string, string>
      )[id],
      align: 'right' as const,
      render: (value: number) => formatNumber(value, 'INR'),
    })),
    {
      id: 'status',
      label: 'Status',
      width: 144,
      minWidth: 144,
      sticky: true,
      stickyPosition: 'right',
      stickyOnMobile: false,
      isFilter: true,
      filterType: 'enum',
      enumOptions: [
        FeeCollectionStatusType.Pending,
        FeeCollectionStatusType.Paid,
        FeeCollectionStatusType.Overdue,
        FeeCollectionStatusType.Reversed,
        FeeCollectionStatusType.Partial,
        FeeCollectionStatusType.InReconciliation,
        FeeCollectionStatusType.Waived,
      ].map((value) => ({
        value,
        label: isCharge ? chargeCollectionStatusLabel(value) : feeInstallmentStatusLabel(value),
      })),
      render: (value) => (
        <Label
          color={
            FeeCollectionStatusTypeColors[
              value as keyof typeof FeeCollectionStatusTypeColors
            ] as LabelColor
          }
        >
          {isCharge ? chargeCollectionStatusLabel(value) : feeInstallmentStatusLabel(value)}
        </Label>
      ),
    },
  ];

  const data = isCharge
    ? charges.map((charge) => ({
        id: charge.chargeId,
        name: charge.name,
        total: charge.amount,
        paid: charge.paidAmount,
        pending: charge.pendingAmount,
        status: charge.status,
      }))
    : feeHeads.map((head) => ({
        id: head.feeHeadId,
        name: head.feeHeadName,
        total: head.amount,
        concession: head.concessionAmount,
        netFee: head.netFee,
        paid: head.paidAmount,
        pending: head.pendingAmount ?? head.amount - head.paidAmount,
        status: head.status,
      }));

  return (
    <CustomizableTable
      tableId={isCharge ? 'fee-detail-charges' : 'fee-detail-heads'}
      tableTitle={isCharge ? 'Additional Charges' : 'Fee Breakdown'}
      variant="embedded"
      columns={columns}
      data={data}
      noDataText={isCharge ? 'No additional charges.' : 'No fee heads assigned.'}
      isSearch={false}
      isFilter
      isPagination={false}
      showToolbar={false}
      isShowedDense={false}
      wrapperProps={{ sx: { height: 'auto', flex: 'unset' } }}
      tableContainerProps={{ sx: { height: 'auto' } }}
    />
  );
}
