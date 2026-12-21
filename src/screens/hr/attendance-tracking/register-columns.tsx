import type { IColumn } from 'src/components/customizabaleTable/types';

import React from 'react';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import { Stack, Checkbox, IconButton, Typography } from '@mui/material';

import { selectionState, updateSelection, getEditableDayIds } from './register-selection';
import {
  getDayIdentifier,
  type AttendanceRegisterRow,
  type GroupedAttendanceRegisterRow,
} from './attendance-register-model';

type RegisterColumnOptions = {
  canEditRows: boolean;
  selectableDayRows: AttendanceRegisterRow[];
  selectedIdSet: Set<string>;
  setSelectedIds: React.Dispatch<React.SetStateAction<string[]>>;
  getLoadedDays: (row: GroupedAttendanceRegisterRow) => AttendanceRegisterRow[];
  renderExpandedDays: (
    row: GroupedAttendanceRegisterRow,
    toggleDaySelection: (id: string, checked: boolean) => void
  ) => React.ReactNode;
  openBulk: (rows: AttendanceRegisterRow[]) => void;
};
export function registerColumns({
  canEditRows,
  selectableDayRows,
  selectedIdSet,
  setSelectedIds,
  getLoadedDays,
  renderExpandedDays,
  openBulk,
}: RegisterColumnOptions): IColumn[] {
  const toggleSelection = (ids: string[], checked: boolean) =>
    setSelectedIds((prev) => updateSelection(prev, ids, checked));
  const toggleDaySelection = (id: string, checked: boolean) => toggleSelection([id], checked);
  const allEditableSelected = selectableDayRows.every((row) =>
    selectedIdSet.has(getDayIdentifier(row))
  );
  return [
    {
      id: 'select',
      excludeFromExport: true,
      sticky: true,
      label: (
        <Checkbox
          size="small"
          inputProps={{
            'aria-label': 'Select editable attendance on this page',
          }}
          disabled={!canEditRows || !selectableDayRows.length}
          checked={selectableDayRows.length > 0 && allEditableSelected}
          indeterminate={selectedIdSet.size > 0 && !allEditableSelected}
          onChange={(event) => {
            setSelectedIds(
              event.target.checked ? selectableDayRows.map((row) => getDayIdentifier(row)) : []
            );
          }}
        />
      ),
      width: 36,
      minWidth: 36,
      stickyPosition: 'left',
      isSort: false,
      isFilter: false,
      headerSx: {
        px: 0.5,
      },
      cellSx: {
        px: 0.5,
      },

      render: (_value, row) => {
        const group = row as GroupedAttendanceRegisterRow;
        const ids = getEditableDayIds(group, getLoadedDays(group));
        return (
          <Checkbox
            size="small"
            disabled={!canEditRows || !ids.length}
            inputProps={{ 'aria-label': `Select editable attendance for ${row.employeeName}` }}
            {...selectionState(ids, selectedIdSet)}
            onChange={(event) => toggleSelection(ids, event.target.checked)}
          />
        );
      },
    },
    {
      id: 'employeeName',
      label: 'Staff',
      width: 220,
      minWidth: 220,
      sticky: true,
      align: 'left',
      stickyPosition: 'left',
      filterType: 'string',
      isSort: true,
      isFilter: true,
      render: (value, data) => {
        const row = data as GroupedAttendanceRegisterRow;
        return (
          <Stack spacing={0.35}>
            <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
              {value}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap>
              {[row.employeeCode, row.educationMediumStageName].filter(Boolean).join(' / ')}
            </Typography>
          </Stack>
        );
      },
      children: (row) =>
        renderExpandedDays(row as GroupedAttendanceRegisterRow, toggleDaySelection),
    },
    {
      id: 'present',
      label: 'Attendance',
      align: 'left',
      width: 140,
      minWidth: 140,
      filterType: 'number',
      isSort: true,
      isFilter: true,
      render: (_value, data) => {
        const row = data as GroupedAttendanceRegisterRow;
        return (
          <Stack spacing={0.35}>
            <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
              {row.present} / {row.recordedDays}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Present days
            </Typography>
          </Stack>
        );
      },
    },
    {
      id: 'exceptions',
      label: 'Exceptions',
      align: 'left',
      width: 190,
      minWidth: 190,
      isSort: true,
      isFilter: true,
      filterType: 'string',
      render: (_value, data) => {
        const row = data as GroupedAttendanceRegisterRow;
        return (
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {row.absent > 0 && (
              <Label color="error" variant="soft">
                Absent {row.absent}
              </Label>
            )}
            {row.halfDay > 0 && (
              <Label color="warning" variant="soft">
                Half day {row.halfDay}
              </Label>
            )}
            {row.missingPunch > 0 && (
              <Label color="warning" variant="soft">
                Missing {row.missingPunch}
              </Label>
            )}
            {row.locked > 0 && (
              <Label color="error" variant="soft">
                Locked {row.locked}
              </Label>
            )}
            {!row.hasExceptions && (
              <Label color="success" variant="soft">
                Clear
              </Label>
            )}
          </Stack>
        );
      },
    },
    {
      id: 'employeeGroup',
      label: 'Group',
      width: 130,
      minWidth: 130,
      align: 'left',
      filterType: 'enum',
      enumOptions: [
        { label: 'Teaching', value: 'Teaching' },
        { label: 'Non teaching', value: 'NonTeaching' },
      ],
      render: (value) => (value === 'NonTeaching' ? 'Non teaching' : value),
      isSort: true,
      isFilter: true,
    },
    {
      id: 'department',
      label: 'Department',
      width: 120,
      minWidth: 120,
      align: 'left',
      filterType: 'string',
      isSort: true,
      isFilter: true,
      defaultHidden: true,
    },
    {
      id: 'editability',
      label: 'Editability',
      align: 'left',
      width: 145,
      minWidth: 145,
      isSort: true,
      isFilter: true,
      filterType: 'string',
      render: (_value, data) => {
        const row = data as GroupedAttendanceRegisterRow;
        return (
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            <Label color="info" variant="soft">
              {row.editable} editable
            </Label>
            {row.locked > 0 && (
              <Label color="error" variant="soft">
                {row.locked} locked
              </Label>
            )}
          </Stack>
        );
      },
    },
    {
      excludeFromExport: true,
      id: 'actions',
      label: 'Actions',
      width: 96,
      minWidth: 96,
      align: 'left',
      isSort: false,
      isFilter: false,
      sticky: true,
      stickyPosition: 'right',
      headerSx: {
        right: 0,
        boxShadow: '-4px 0 8px rgba(0,0,0,0.08)',
      },
      cellSx: {
        right: 0,
        bgcolor: 'background.paper',
        boxShadow: '-4px 0 8px rgba(0,0,0,0.08)',
      },
      render: (_value, data) => {
        const row = data as GroupedAttendanceRegisterRow;
        const days = getLoadedDays(row);
        return (
          <CustomTooltip
            title={
              days.length
                ? 'Bulk adjust editable days for this staff member'
                : 'Expand staff to load attendance days'
            }
            arrow
          >
            <span>
              <IconButton
                size="small"
                aria-label={`Adjust attendance for ${row.employeeName || 'staff member'}`}
                disabled={!canEditRows || getEditableDayIds(row, days).length === 0}
                onClick={() => openBulk(days.filter((day) => day.canEdit))}
              >
                <Iconify icon="solar:pen-2-bold" width={18} />
              </IconButton>
            </span>
          </CustomTooltip>
        );
      },
    },
  ];
}
