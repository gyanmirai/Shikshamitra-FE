import type { CashDepositReceipt } from 'src/redux/finance/cashDepositTypes';

import { formatNumber } from 'src/utils/formate_number';
import CustomizableTable from 'src/components/customizabaleTable';

export default function CashDepositReceiptsTable({
  receipts,
  tableId,
}: {
  receipts: CashDepositReceipt[];
  tableId: string;
}) {
  return (
    <CustomizableTable
      tableId={tableId}
      tableTitle="Receipts in this deposit"
      variant="embedded"
      columns={[
        { id: 'reference', label: 'Receipt reference' },
        { id: 'payer', label: 'Payer' },
        {
          id: 'amount',
          label: 'Deposited amount',
          align: 'right',
          render: (value: number) => formatNumber(value, 'INR'),
        },
      ]}
      data={receipts}
      isPagination={receipts.length > 10}
      isSearch={false}
      isFilter={false}
      showExport={false}
      showFullScreen={false}
    />
  );
}
