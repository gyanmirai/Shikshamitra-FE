'use client';

import type { IData, IColumn } from 'src/components/customizabaleTable/types';

import { Label } from 'src/components/label';
import { useMemo, useCallback } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { Box, MenuItem, MenuList } from '@mui/material';
import ThreeDotsActions from 'src/components/three-dots-actions';
import { EmployeeLeaveStatusOptions } from 'src/enums/employee-leave-status';
import type { LeaveSelection, LeaveActionMenu } from './leave-request-row';

import { APPLY_LEAVE_ROW_ACTION_LABELS } from './leave-request.utils';
import { getLeaveStatusColor, getLeaveStatusLabel } from './leave-status.utils';

const compactColumnPadding = { headerSx: { px: 1 }, cellSx: { px: 1 } };
export function useLeaveRequestColumns({
  isSelfMode,
  setEditData,
  openRequest,
  openCancellation,
}: {
  isSelfMode: boolean;
  setEditData: (row: LeaveSelection) => void;
  openRequest: () => void;
  openCancellation: () => void;
}) {
  const actions = useCallback(
    ({ popover }: LeaveActionMenu, row: LeaveSelection) => (
      <MenuList>
        <MenuItem
          onClick={() => {
            setEditData(row);
            openRequest();
            popover.onClose();
          }}
        >
          <Iconify icon="carbon:view-filled" sx={{ height: '16px', width: '16px' }} />
          {APPLY_LEAVE_ROW_ACTION_LABELS[0]}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setEditData(row);
            openCancellation();
            popover.onClose();
          }}
          sx={{ color: 'error.main' }}
        >
          <Iconify icon={GlobalIcons.delete} sx={{ height: '16px', width: '16px' }} />
          {APPLY_LEAVE_ROW_ACTION_LABELS[1]}
        </MenuItem>
      </MenuList>
    ),
    [openRequest, openCancellation, setEditData]
  );
  const columns: IColumn[] = useMemo(
    () => [
      {
        label: 'Name',
        id: 'name',
        sticky: true,
        stickyOnMobile: false,
        minWidth: 180,
        align: 'left',
        render(value, row) {
          return (
            <Box display="flex" alignItems="center" gap={1}>
              {value} ({row.employeeIdentifier})
            </Box>
          );
        },
      },
      {
        ...compactColumnPadding,
        label: 'Paid Type',
        id: 'paidType',
        filterType: 'enum',
        enumOptions: ['Paid', 'Unpaid'].map((value) => ({ label: value, value })),
        align: 'left',
        minWidth: 100,
      },
      ...(!isSelfMode
        ? [
            {
              label: 'Submitted By',
              id: 'submittedBy',
              defaultHidden: true,
              align: 'left' as const,
              minWidth: '12vw',
              render(value: string) {
                return value || '-';
              },
            },
          ]
        : []),
      {
        ...compactColumnPadding,
        label: 'Applied Date',
        id: 'appliedDate',
        filterType: 'date',
        minWidth: '120px',
        align: 'left',
        isDateFilter: true,
        cellSx: { ...compactColumnPadding.cellSx, whiteSpace: 'nowrap' },
      },
      {
        ...compactColumnPadding,
        label: 'Start Date',
        id: 'startDate',
        filterType: 'date',
        minWidth: '120px',
        align: 'left',
        isDateFilter: true,
      },
      {
        ...compactColumnPadding,
        label: 'End Date',
        id: 'endDate',
        filterType: 'date',
        minWidth: '120px',
        align: 'left',
        isDateFilter: true,
      },
      {
        ...compactColumnPadding,
        label: 'Total Days',
        id: 'totalDays',
        minWidth: 132,
        align: 'left',
        filterType: 'number',
      },
      {
        label: 'Organization',
        id: 'organization',
        defaultHidden: true,
        align: 'left',
        minWidth: '14vw',
      },
      {
        label: 'Reason',
        id: 'description',
        align: 'left',
        minWidth: 180,
      },
      {
        label: 'Remarks',
        id: 'remarks',
        defaultHidden: true,
        align: 'left',
        minWidth: '12vw',
        render(value) {
          return value || '-';
        },
      },
      {
        ...compactColumnPadding,
        label: 'Status',
        id: 'status',
        filterType: 'enum',
        align: 'left',
        enumOptions: EmployeeLeaveStatusOptions,
        sticky: true,
        stickyOnMobile: false,
        stickyPosition: 'right' as const,
        minWidth: '100px',
        render(value) {
          return <Label color={getLeaveStatusColor(value)}>{getLeaveStatusLabel(value)}</Label>;
        },
      },
      {
        label: 'Action',
        id: 'action',
        isFilter: false,
        isSort: false,
        sticky: true,
        stickyOnMobile: false,
        stickyPosition: 'right' as const,
        render(_value: unknown, row: IData) {
          if (typeof row.id !== 'string') return null;
          const selected: LeaveSelection = { ...row, id: row.id };
          return (
            <ThreeDotsActions placement="right-top" actions={(prop) => actions(prop, selected)} />
          );
        },
      },
    ],
    [actions, isSelfMode]
  );

  return columns;
}
