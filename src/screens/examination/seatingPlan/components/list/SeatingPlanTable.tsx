import Link from 'next/link';
import { Alert, Button } from '@mui/material';
import { useResponsive } from 'src/hooks/use-responsive';
import { academicPaths } from 'src/constants/academic-menu';
import CustomizableTable from 'src/components/customizabaleTable';

import SeatingPlanEmptyState from './SeatingPlanEmptyState';
import SeatingPlanMobileList from './SeatingPlanMobileList';
import { buildSeatingPlanColumns } from './seating-plan-table-columns';

import type { SeatingPlanListRow } from '../../types';

interface Props {
  rows: SeatingPlanListRow[];
  isLoading?: boolean;
  isRefreshing?: boolean;
  isError?: boolean;
  onRetry: () => void;
  canAdd: boolean;
  isFiltered: boolean;
  onClearFilter: () => void;
  onRowClick: (row: SeatingPlanListRow) => void;
  onPrimaryAction: (row: SeatingPlanListRow) => void;
}

export default function SeatingPlanTable({
  rows,
  isLoading,
  isRefreshing,
  isError,
  onRetry,
  canAdd,
  isFiltered,
  onClearFilter,
  onRowClick,
  onPrimaryAction,
}: Props) {
  const isMobile = useResponsive('down', 'md');
  const emptyState = (
    <SeatingPlanEmptyState isFiltered={isFiltered} onClearFilter={onClearFilter} />
  );

  const loadError = isError ? (
    <Alert
      severity="error"
      action={
        <Button size="small" color="inherit" onClick={onRetry}>
          Retry
        </Button>
      }
    >
      Could not load seating plans.
    </Alert>
  ) : undefined;

  if (isMobile) {
    if (loadError) return loadError;

    return (
      <SeatingPlanMobileList
        rows={rows}
        isLoading={isLoading}
        isRefreshing={isRefreshing}
        canAdd={canAdd}
        emptyState={emptyState}
        onPreview={onRowClick}
        onPrimaryAction={onPrimaryAction}
      />
    );
  }

  return (
    <CustomizableTable
      tableId="seating-plan-table"
      tableTitle="Examination seating plans"
      noDataText={
        isFiltered ? 'No seating plans match this status' : 'No exams are ready for seating'
      }
      emptyAction={
        isFiltered ? (
          <Button size="small" variant="outlined" onClick={onClearFilter}>
            Clear status filter
          </Button>
        ) : (
          <Button
            component={Link}
            href={academicPaths.examination.schedule}
            size="small"
            variant="outlined"
          >
            Open examination schedule
          </Button>
        )
      }
      isLoading={isLoading}
      isRefreshing={isRefreshing}
      errorContent={loadError}
      getRowAction={(row) => ({
        label: `Preview seating for ${row.examName}`,
        onClick: () => onRowClick(row as SeatingPlanListRow),
      })}
      columns={buildSeatingPlanColumns(canAdd, onPrimaryAction)}
      data={rows}
      wrapperProps={{
        sx: { height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column' },
      }}
      tableContainerProps={{ sx: { height: '100%' } }}
    />
  );
}
