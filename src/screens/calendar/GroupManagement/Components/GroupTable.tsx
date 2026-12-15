import type { IColumn, ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import { useMemo } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Button, Typography } from '@mui/material';
import { sanitizeHtml } from 'src/utils/sanitize-html';
import CustomizableTable from 'src/components/customizabaleTable';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';

import type { IGroup } from './type';

type ServerPagination = Pick<
  ICustomizableTableProps,
  | 'page'
  | 'rowsPerPage'
  | 'totalCount'
  | 'defaultSearchTerm'
  | 'onServerPagination'
  | 'onServerSearch'
>;

interface GroupTableProps {
  data: IGroup[];
  isLoading: boolean;
  isRefreshing: boolean;
  error?: unknown;
  onRetry: () => void;
  serverPagination?: ServerPagination;
  onEdit: (row: IGroup) => void;
  onDelete: (row: IGroup) => void;
  onView: (row: IGroup) => void;
  onAdd?: () => void;
}

export const groupList = [
  {
    id: 'g1',
    name: 'Science Group - 10th Grade',
    description: 'Group for all 10th-grade science stream students and teachers.',
    boards: ['GSEB'],
    mediums: ['English'],
    organizations: ['Sunrise Public School'],
    classes: ['10'],
    divisions: ['A', 'B'],
    users: ['u1', 'u2', 'u3'],
    roles: ['Teacher', 'Student'],
    total: 3,
    employees: ['e1'],
  },
  {
    id: 'g2',
    name: 'Mathematics Group - 9th Grade',
    description: 'Focus group for advanced mathematics learning and assignments.',
    boards: ['CBSE'],
    mediums: ['English'],
    organizations: ['Bright Future Academy'],
    classes: ['9'],
    divisions: ['A'],
    users: ['u4', 'u5', 'u6', 'u7'],
    roles: ['Student', 'Assistant Teacher'],
    total: 4,
    employees: ['e2', 'e3'],
  },
  {
    id: 'g3',
    name: 'Computer Science - 11th Grade',
    description: 'Group for computer science stream students and mentors.',
    boards: ['ICSE'],
    mediums: ['English'],
    organizations: ['TechVision High School'],
    classes: ['11'],
    divisions: ['A', 'B'],
    users: ['u8', 'u9'],
    roles: ['Student', 'Mentor'],
    total: 2,
    employees: ['e4'],
  },
];

const audienceColumns = [
  { id: 'studentCount', label: 'Students', minWidth: 136 },
  { id: 'employeeCount', label: 'Employees', minWidth: 140 },
  { id: 'memberCount', label: 'Total Audience', minWidth: 160 },
] as const;

const GroupTable = ({
  data,
  isLoading,
  isRefreshing,
  error,
  onRetry,
  serverPagination,
  onEdit,
  onDelete,
  onView,
  onAdd,
}: GroupTableProps) => {
  const canUseClientCriteria = !serverPagination;
  const columns = useMemo<IColumn[]>(
    () => [
      {
        id: 'name',
        label: 'Group Name',
        align: 'left',
        minWidth: 172,
        sticky: true,
        stickyPosition: 'left',
        stickyOnMobile: false,
        rowHeader: true,
        isFilter: canUseClientCriteria,
        isSort: canUseClientCriteria,
        filterType: 'string',
        render: (value) => (
          <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
            {value}
          </Typography>
        ),
      },
      {
        id: 'description',
        label: 'Description',
        align: 'left',
        minWidth: 200,
        isFilter: canUseClientCriteria,
        isSort: canUseClientCriteria,
        filterType: 'string',
        render: (_, row) => (
          <Typography
            variant="body2"
            component="div"
            color="text.secondary"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(row.description) || '—' }}
            sx={{
              maxWidth: '56ch',
              overflowWrap: 'anywhere',
              '& p': { m: 0 },
            }}
          />
        ),
      },
      ...audienceColumns.map(
        ({ id, label, minWidth }): IColumn => ({
          id,
          label,
          minWidth,
          align: 'left',
          cellSx: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
          isFilter: canUseClientCriteria,
          isSort: canUseClientCriteria,
          filterType: 'number',
          filterStep: 1,
          filterValue: (value) => value ?? 0,
          sortValue: (_, row) => row[id] ?? 0,
          exportValue: (_, row) => row[id] ?? 0,
          render: (_, row) => row[id] ?? 0,
        })
      ),
      {
        id: 'action',
        label: 'Actions',
        align: 'left',
        width: 144,
        minWidth: 144,
        isSort: false,
        isFilter: false,
        excludeFromExport: true,
        sticky: true,
        stickyPosition: 'right',
        render: (_, row) => {
          const group = row as IGroup;

          return (
            <AdaptiveThreeDotsActions
              actions={[
                {
                  id: 'view',
                  label: 'View',
                  ariaLabel: `View ${group.name}`,
                  icon: GlobalIcons.eye,
                  onClick: () => onView(group),
                },
                {
                  id: 'edit',
                  label: 'Edit',
                  ariaLabel: `Edit ${group.name}`,
                  icon: GlobalIcons.edit,
                  onClick: () => onEdit(group),
                },
                {
                  id: 'delete',
                  label: 'Delete',
                  ariaLabel: `Delete ${group.name}`,
                  icon: GlobalIcons.delete,
                  color: 'error.main',
                  onClick: () => onDelete(group),
                },
              ]}
              directActionLimit={2}
              collapseOnOverflow={false}
              moreLabel={`More actions for ${group.name}`}
              moreTooltip="More actions"
              sx={{ justifyContent: 'flex-end' }}
            />
          );
        },
      },
    ],
    [canUseClientCriteria, onDelete, onEdit, onView]
  );

  return (
    <CustomizableTable
      tableId="group-table"
      tableTitle="Audience groups"
      columns={columns}
      data={data}
      getRowKey={(row) => row.id}
      rowProps={() => ({ 'data-testid': 'calendar-group-row' })}
      wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' } }}
      tableContainerProps={{ sx: { height: 1 } }}
      searchFieldProps={{ inputProps: { 'aria-label': 'Search groups' } }}
      searchableFields={['name', 'description']}
      isLoading={isLoading}
      isRefreshing={isRefreshing}
      error={error}
      onRetry={onRetry}
      serverSidePagination={Boolean(serverPagination)}
      serverSideSearch={Boolean(serverPagination)}
      rowsPerPageOptions={serverPagination ? [10, 25, 50, 100] : undefined}
      exportLabel={serverPagination ? 'Export page' : 'Export'}
      noDataText={onAdd ? 'No groups yet' : 'Select an academic year to view groups'}
      emptyAction={
        onAdd && (
          <Button
            type="button"
            size="small"
            variant="contained"
            color="inherit"
            startIcon={<Iconify icon={GlobalIcons.addIcon} />}
            onClick={onAdd}
          >
            Add group
          </Button>
        )
      }
      {...serverPagination}
    />
  );
};

export default GroupTable;
