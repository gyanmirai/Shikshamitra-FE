import type { IColumn } from 'src/components/customizabaleTable/types';
import type { StudentFeeDetailsDto } from 'src/redux/feeCollection/feeCollection';

import { Stack } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Scrollbar } from 'src/components/scrollbar';
import { Label, type LabelColor } from 'src/components/label';
import CustomizableTable from 'src/components/customizabaleTable';
import { DetailGrid, DetailField, DetailSection } from 'src/components/detail-view';
import {
  feeInstallmentStatusLabel,
  FeeCollectionStatusOptions,
  chargeCollectionStatusLabel,
  FeeCollectionStatusTypeColors,
} from 'src/enums/fee-collection-type';

import { formatFeeDetailsAmount } from './student-fee-format';

function amountColumn(id: string, label: string): IColumn {
  return {
    id,
    label,
    minWidth: 96,
    cellSx: { textAlign: 'right' },
    isFilter: true,
    filterType: 'number',
    render: (value: number | undefined) => formatFeeDetailsAmount(value) ?? '—',
  };
}

function columns(isCharge: boolean): IColumn[] {
  return [
    {
      id: 'name',
      label: isCharge ? 'Charge name' : 'Fee head',
      minWidth: 160,
      sticky: true,
      stickyPosition: 'left',
      stickyOnMobile: false,
      isFilter: true,
      filterType: 'string',
    },
    amountColumn('total', 'Total'),
    ...(!isCharge ? [amountColumn('concession', 'Concession')] : []),
    amountColumn('paid', 'Paid'),
    ...(isCharge ? [amountColumn('waived', 'Waived')] : []),
    amountColumn('pending', 'Outstanding'),
    {
      id: 'status',
      label: 'Status',
      minWidth: 112,
      isFilter: true,
      filterType: 'enum',
      enumOptions: FeeCollectionStatusOptions,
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
}

const feeHeadColumns = columns(false);
const chargeColumns = columns(true);
const tableOptions = {
  variant: 'embedded',
  isSearch: false,
  isFilter: false,
  isPagination: false,
  showToolbar: false,
  isShowedDense: false,
} as const;

export function StudentFeeBreakdown({ feeHeads, charges, concessions }: StudentFeeDetailsDto) {
  const hasSupportingSections = !!charges?.length || !!concessions?.length;
  const feeHeadsTable = (
    <CustomizableTable
      {...tableOptions}
      tableId="student-profile-fee-heads"
      tableTitle="Fee heads"
      columns={feeHeadColumns}
      data={feeHeads.map((head) => ({
        name: head.feeHeadName,
        total: head.amount,
        concession: head.concessionAmount,
        paid: head.paidAmount,
        pending: head.pendingAmount,
        status: head.status,
      }))}
      noDataText="No fee heads for this academic year."
      wrapperProps={{
        sx: { flex: 1, minHeight: { xs: 216, lg: hasSupportingSections ? 260 : 0 } },
      }}
      tableContainerProps={{ sx: { height: 1 } }}
    />
  );

  if (!hasSupportingSections) return feeHeadsTable;

  return (
    <Scrollbar fillContent>
      <Stack spacing={2} sx={{ flex: 1, minWidth: 0 }}>
        {feeHeadsTable}
        {!!charges?.length && (
          <DetailSection
            title="Charges & late fees"
            icon={GlobalIcons.receiptIcon}
            helpText="Additional charges and late fees with their recorded payments, waived amounts and outstanding balances."
          >
            <CustomizableTable
              {...tableOptions}
              tableId="student-profile-fee-charges"
              tableTitle="Charges & late fees"
              columns={chargeColumns}
              data={charges.map((charge) => ({
                name: charge.name,
                total: charge.amount,
                paid: charge.paidAmount,
                waived: charge.waivedAmount,
                pending: charge.pendingAmount,
                status: charge.status,
              }))}
              wrapperProps={{ sx: { flex: 'unset' } }}
              tableContainerProps={{ sx: { height: 'auto' } }}
            />
          </DetailSection>
        )}
        {!!concessions?.length && (
          <DetailSection title="Concessions" icon={GlobalIcons.admissionDetails}>
            <DetailGrid>
              {concessions.map((item) => (
                <DetailField
                  key={item.concessionRequestConcessionTypeId}
                  labelAppearance="standard"
                  label={item.concessionTypeName}
                  value={formatFeeDetailsAmount(item.amount)}
                />
              ))}
            </DetailGrid>
          </DetailSection>
        )}
      </Stack>
    </Scrollbar>
  );
}
