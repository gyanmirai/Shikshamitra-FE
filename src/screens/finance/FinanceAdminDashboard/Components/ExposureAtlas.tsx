'use client';

import type { GrantedPermission } from 'src/utils/permissions';
import type { FinanceDashboardClass } from 'src/redux/finance/financeDashboardApi';
import type { IData, IColumn, IParams } from 'src/components/customizabaleTable/types';

import NextLink from 'next/link';
import { useState } from 'react';
import { fNumber } from 'src/utils/format-number';
import CustomSelect from 'src/components/custom-select';
import CustomizableTable from 'src/components/customizabaleTable';
import { Box, Link, Stack, Button, Typography } from '@mui/material';

import { dashboardNumberSx, formatDashboardMoney } from '../finance-dashboard-format';
import {
  permittedFinanceLink,
  financeCollectionsHref,
  collectionsViewPermission,
} from '../finance-dashboard-links';

const tableTitle = 'Class fee balances';
const optionOrder = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
const numericCellSx = { textAlign: 'right', whiteSpace: 'nowrap', ...dashboardNumberSx };
const numericHeaderSx = { '& .customizable-table-header-content': { whiteSpace: 'normal' } };

const amountColumns = [
  { id: 'outstanding', label: 'Outstanding', minWidth: 164 },
  { id: 'overdue', label: 'Overdue', minWidth: 128 },
  { id: 'separateCharges', label: 'Separate charges', minWidth: 146 },
].map((column): IColumn => ({
  ...column,
  align: 'left',
  cellSx: numericCellSx,
  headerSx: numericHeaderSx,
  filterType: 'number',
  valueType: 'money',
  isFilter: true,
  isSort: true,
  render: (value: number | null) => (value == null ? '—' : formatDashboardMoney(value)),
}));

const studentsColumn: IColumn = {
  id: 'studentsWithOverdueFees',
  label: 'Students with overdue fees',
  minWidth: 156,
  align: 'left',
  cellSx: numericCellSx,
  headerSx: numericHeaderSx,
  filterType: 'number',
  filterStep: 1,
  valueType: 'number',
  isFilter: true,
  isSort: true,
  render: (value: number) => fNumber(value),
};

const classColumn: IColumn = {
  id: 'classLabel',
  label: 'Class',
  rowHeader: true,
  minWidth: 152,
  sticky: true,
  stickyPosition: 'left',
  stickyOnMobile: false,
  filterType: 'string',
  filterValue: (_value, row) => row.className,
  isFilter: true,
  isSort: true,
};

const boardKey = (row: FinanceDashboardClass) =>
  row.boardId && row.mediumId ? `${row.boardId}:${row.mediumId}` : '';

export default function ExposureAtlas({
  classes,
  yearLabel,
  asOf,
  permissions,
}: {
  classes: FinanceDashboardClass[];
  yearLabel: string;
  asOf: string;
  permissions: GrantedPermission[] | undefined;
}) {
  const [boardMedium, setBoardMedium] = useState('all');
  const [selectedClass, setSelectedClass] = useState('all');
  const [page, setPage] = useState(0);
  const [sorts, setSorts] = useState<IParams['sorts']>([{ column: 'overdue', direction: 'desc' }]);

  const boardOptions = [
    ...new Map(
      classes
        .filter((row) => row.boardMedium && boardKey(row))
        .map((row) => [boardKey(row), row.boardMedium!])
    ),
  ]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => optionOrder.compare(a.label, b.label));
  const boardOption = boardOptions.find((option) => option.value === boardMedium);
  const activeBoard = boardOption?.value ?? 'all';
  const matching = classes.filter((row) => activeBoard === 'all' || boardKey(row) === activeBoard);
  const names = new Set<string>();
  const duplicates = new Set<string>();
  matching.forEach((row) => {
    if (names.has(row.className)) duplicates.add(row.className);
    names.add(row.className);
  });
  const rows = matching.map((row) => ({
    ...row,
    id: row.classId ?? 'unassigned',
    classLabel:
      duplicates.has(row.className) && row.boardMedium
        ? `${row.className} · ${row.boardMedium}`
        : row.className,
  }));
  const classOption = rows.find((row) => row.id === selectedClass);
  const activeClass = classOption?.id ?? 'all';
  const filteredRows = activeClass === 'all' ? rows : rows.filter((row) => row.id === activeClass);
  const canViewCharges = classes.some((row) => row.separateCharges != null);
  const columns: IColumn[] = [
    {
      ...classColumn,
      render: (value: string, row: IData) => {
        const group = row as FinanceDashboardClass;
        const href =
          group.classId && group.boardId && group.mediumId
            ? permittedFinanceLink(
                permissions,
                collectionsViewPermission,
                financeCollectionsHref(
                  group.studentsWithOverdueFees > 0 ? 'overdue' : 'outstanding',
                  group
                )
              )
            : undefined;
        const sx = { fontWeight: 600, overflowWrap: 'anywhere' };
        return href ? (
          <Link
            component={NextLink}
            href={href}
            color="inherit"
            underline="always"
            variant="inherit"
            aria-label={`View collections for ${value}`}
            sx={{
              ...sx,
              '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
            }}
          >
            {value}
          </Link>
        ) : (
          <Typography component="span" variant="inherit" sx={sx}>
            {value}
          </Typography>
        );
      },
    },
    ...amountColumns.slice(0, 2),
    studentsColumn,
    ...(canViewCharges ? [amountColumns[2]] : []),
  ];

  const changeBoardMedium = (next: string) => {
    setBoardMedium(next);
    if (
      classOption &&
      next !== 'all' &&
      !classes.some((row) => row.classId === classOption.classId && boardKey(row) === next)
    ) {
      setSelectedClass('all');
    }
    setPage(0);
  };

  return (
    <Box component="section" aria-label={tableTitle} sx={{ minWidth: 0 }}>
      <CustomizableTable
        tableId="finance-outstanding-fees-by-class"
        tableTitle={tableTitle}
        toolbarFilters={
          rows.length > 0 && (
            <Stack
              role="group"
              aria-label="Class table scope"
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              useFlexGap
              sx={{ flex: { xs: '1 0 100%', sm: '0 1 auto' }, minWidth: 0, flexWrap: 'wrap' }}
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'minmax(0, 1fr)',
                    sm: boardOptions.length > 1 ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
                  },
                  gap: 1,
                  flex: 1,
                  minWidth: { sm: boardOptions.length > 1 ? 320 : 160 },
                }}
              >
                {boardOptions.length > 1 && (
                  <CustomSelect
                    name="boardMedium"
                    label="Board and medium"
                    value={activeBoard}
                    onChange={(value) => changeBoardMedium(String(value))}
                    options={[{ label: 'All boards and mediums', value: 'all' }, ...boardOptions]}
                    size="small"
                    fullWidth
                  />
                )}
                <CustomSelect
                  name="class"
                  label="Class"
                  value={activeClass}
                  onChange={(value) => {
                    setSelectedClass(String(value));
                    setPage(0);
                  }}
                  options={[
                    { label: 'All classes', value: 'all' },
                    ...rows
                      .map((row) => ({ label: row.classLabel, value: row.id }))
                      .sort((a, b) => optionOrder.compare(a.label, b.label)),
                  ]}
                  size="small"
                  fullWidth
                  isSearch
                  searchPlaceholder="Find a class"
                />
              </Box>
              {boardOptions.length === 1 && (
                <Typography variant="caption" color="text.secondary">
                  {boardOptions[0].label}
                </Typography>
              )}
              {(boardOption || classOption) && (
                <Button
                  type="button"
                  size="small"
                  color="inherit"
                  sx={{ alignSelf: { xs: 'flex-start', sm: 'center' }, flexShrink: 0 }}
                  onClick={() => {
                    setBoardMedium('all');
                    setSelectedClass('all');
                    setPage(0);
                  }}
                >
                  Reset scope
                </Button>
              )}
            </Stack>
          )
        }
        columns={columns}
        data={filteredRows}
        page={page}
        onPaginationChange={setPage}
        onSearchInputChange={() => setPage(0)}
        onFiltersChange={() => setPage(0)}
        sorts={sorts}
        onSortChange={(nextSorts) => {
          setSorts(nextSorts);
          setPage(0);
        }}
        variant="embedded"
        exportScope="all"
        exportDisabled={filteredRows.length === 0}
        exportContext={[
          `Academic year: ${yearLabel}`,
          `Balances as of: ${asOf}`,
          ...(boardOption ? [`Board and medium: ${boardOption.label}`] : []),
          ...(classOption ? [`Class: ${classOption.classLabel}`] : []),
        ]}
        searchableFields={['classLabel', 'boardMedium']}
        searchFieldProps={{
          placeholder: 'Search class, board, or medium…',
          inputProps: { 'aria-label': 'Search class fee balances' },
        }}
        noDataText="No balances to show for this academic year."
        wrapperProps={{ sx: { minWidth: 0 } }}
        tableContainerProps={{ sx: { maxHeight: 420 } }}
      />
    </Box>
  );
}
