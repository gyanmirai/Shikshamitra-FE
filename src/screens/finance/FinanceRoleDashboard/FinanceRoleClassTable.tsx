import type { IColumn, IParams } from 'src/components/customizabaleTable/types';
import type { FinanceDashboardClass } from 'src/redux/finance/financeDashboardApi';

import Link from 'next/link';
import { useState } from 'react';
import { Typography } from '@mui/material';
import { fNumber } from 'src/utils/format-number';
import CustomizableTable from 'src/components/customizabaleTable';
import { FormSectionCard } from 'src/components/form-section-card';

import { formatDashboardMoney } from '../FinanceAdminDashboard/finance-dashboard-format';
import { scopeFromClass, financeRoleCollectionsHref } from './finance-role-dashboard-model';

const numberColumn = (id: string, label: string, render: IColumn['render']): IColumn => ({
  id,
  label,
  render,
  isSort: true,
  align: 'right',
  minWidth: 132,
});
const money = (value: number | null) => (value == null ? '—' : formatDashboardMoney(value));

export default function FinanceRoleClassTable({
  classes,
  canViewCharges,
  canExport,
  canExportCharges,
  context,
  divisionId,
}: {
  classes: FinanceDashboardClass[];
  canViewCharges: boolean;
  canExport: boolean;
  canExportCharges: boolean;
  divisionId?: string;
  context: string[];
}) {
  const [page, setPage] = useState(0);
  const [sorts, setSorts] = useState<IParams['sorts']>([{ column: 'overdue', direction: 'desc' }]);
  const columns: IColumn[] = [
    {
      id: 'className',
      label: 'Class',
      rowHeader: true,
      sticky: true,
      stickyPosition: 'left',
      minWidth: 152,
      isSort: true,
      render: (value, row) => {
        const item = row as FinanceDashboardClass;
        return item.classId && item.boardId && item.mediumId ? (
          <Typography
            component={Link}
            variant="inherit"
            color="inherit"
            href={financeRoleCollectionsHref(item.overdue > 0 ? 'overdue' : 'outstanding', {
              ...scopeFromClass(item),
              divisionId,
            })}
            aria-label={`View fee collections for ${value}, ${item.boardMedium ?? ''}`}
            sx={{ textDecoration: 'underline' }}
          >
            {value}
          </Typography>
        ) : (
          value
        );
      },
    },
    {
      id: 'boardMedium',
      label: 'Board and medium',
      minWidth: 140,
      isSort: true,
      sticky: true,
      stickyPosition: 'left',
      stickyOnMobile: false,
    },
    numberColumn('outstanding', 'Outstanding fees', money),
    numberColumn('overdue', 'Overdue fees', money),
    numberColumn('studentsWithOverdueFees', 'Students with overdue fees', fNumber),
    ...(canViewCharges
      ? [
          {
            ...numberColumn('separateCharges', 'Separate charges', money),
            excludeFromExport: !canExportCharges,
          },
        ]
      : []),
  ];
  const rows = classes.map((row) => ({ ...row, id: row.classId ?? 'unassigned' }));

  return (
    <FormSectionCard
      title="Class fee balances"
      aria-label="Class fee balances"
      icon="mdi:account-group-outline"
      descriptionTooltip="Current fee balances by class within the selected academic scope. Overdue amounts are part of outstanding fees."
      sx={{ minWidth: 0 }}
    >
      <CustomizableTable
        tableId="finance-role-class-balances"
        tableTitle="Class fee balances"
        variant="embedded"
        columns={columns}
        data={rows}
        page={page}
        onPaginationChange={setPage}
        onSearchInputChange={() => setPage(0)}
        sorts={sorts}
        onSortChange={(value) => {
          setSorts(value);
          setPage(0);
        }}
        searchableFields={['className', 'boardMedium']}
        searchFieldProps={{ placeholder: 'Search class, board or medium' }}
        showExport={canExport}
        exportDisabled={rows.length === 0}
        exportScope="all"
        exportContext={context}
        noDataText="No fee balances for this academic scope."
        wrapperProps={{ sx: { minWidth: 0, boxShadow: 'none' } }}
        tableContainerProps={{ sx: { maxHeight: 420 } }}
      />
    </FormSectionCard>
  );
}
