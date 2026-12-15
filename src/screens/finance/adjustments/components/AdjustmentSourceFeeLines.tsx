import type { IColumn } from 'src/components/customizabaleTable/types';
import type { FeeAdjustmentSourceLineDto } from '../types/adjustmentApi.types';

import { GlobalIcons } from 'src/utils/icons';
import { formatNumber } from 'src/utils/formate_number';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';

const columns: IColumn[] = [
  { id: 'installmentLabel', label: 'Installment', minWidth: 150, isSort: false, isFilter: false },
  { id: 'feeHeadName', label: 'Fee head', minWidth: 140, isSort: false, isFilter: false },
  ...[
    { id: 'paidAmount', label: 'Paid' },
    { id: 'adjustableAmount', label: 'Adjustable' },
    { id: 'requestedAmount', label: 'Requested' },
  ].map(({ id, label }): IColumn => ({
    id,
    label,
    minWidth: 130,
    align: 'right',
    isSort: false,
    isFilter: false,
    render: (value) => (value == null ? '—' : formatNumber(value, 'INR', { fractionDigits: 2 })),
  })),
];

export default function AdjustmentSourceFeeLines({ lines }: { lines: FeeAdjustmentSourceLineDto[] }) {
  return (
    <FormSectionCard
      title="Source Fee Lines"
      collapsible
      icon={GlobalIcons.receiptIcon}
      descriptionTooltip="Fee installments included in the request, with their paid, adjustable and requested amounts."
    >
      <CustomizableTable
        tableId="adjustment-source-lines-table"
        tableTitle="Adjustment source fee lines"
        variant="embedded"
        columns={columns}
        data={lines}
        showToolbar={false}
        isPagination={false}
        isSearch={false}
        isFilter={false}
        isShowedDense={false}
        noDataText="No source fee lines recorded."
      />
    </FormSectionCard>
  );
}
