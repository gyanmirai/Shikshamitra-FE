import type { LabelColor } from 'src/components/label';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AttendanceImportItem } from 'src/redux/hr/attendanceImportApi';
import type { ThreeDotsActionContext } from 'src/components/three-dots-actions/types';

import dayjs from 'dayjs';
import { useMemo, useCallback } from 'react';
import { Label } from 'src/components/label';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import CustomTooltip from 'src/components/custom-tooltip';
import ThreeDotsActions from 'src/components/three-dots-actions';
import { Checkbox, MenuItem, MenuList, IconButton, Typography } from '@mui/material';
import {
  AttendanceImportBatchStatus,
  AttendanceImportBatchStatusColors,
  AttendanceImportBatchStatusOptions,
} from 'src/enums/attendance-import-batch-statusType';

import { useImportRowDownloads } from './use-import-row-downloads';

type HistoryOptions = {
  tableData: AttendanceImportItem[];
  selectedRows: AttendanceImportItem[];
  setSelectedRows: React.Dispatch<React.SetStateAction<AttendanceImportItem[]>>;
  canAdd: boolean;
  handleToggleLock: (row: AttendanceImportItem) => void;
  onView: (row: AttendanceImportItem) => void;
};

export function useAttendanceHistoryColumns({
  tableData,
  selectedRows,
  setSelectedRows,
  canAdd,
  handleToggleLock,
  onView,
}: HistoryOptions) {
  const theme = useTheme();
  const { downloadingRows, download } = useImportRowDownloads();
  const actions = useCallback(
    ({ popover: pop, row }: ThreeDotsActionContext & { row: AttendanceImportItem }) => (
      <MenuList>
        <MenuItem
          onClick={() => {
            onView(row);
            pop.onClose();
          }}
        >
          <Iconify icon="mdi:eye-outline" sx={{ height: '16px', width: '16px' }} />
          View Details
        </MenuItem>

        {row.canDownloadFile === true && (
          <MenuItem
            onClick={() => {
              pop.onClose();
              return download(row, 'file');
            }}
            disabled={downloadingRows.has(row.id)}
          >
            <Iconify icon="mdi:download-outline" sx={{ height: '16px', width: '16px' }} />
            Download File
          </MenuItem>
        )}

        {row.hasFullBatchScope === true && row.invalidRows > 0 && (
          <MenuItem
            onClick={() => {
              pop.onClose();
              return download(row, 'error');
            }}
            disabled={downloadingRows.has(row.id)}
            sx={{ color: 'error.main' }}
          >
            <Iconify icon="mdi:file-alert-outline" sx={{ height: '16px', width: '16px' }} />
            Download Error Report
          </MenuItem>
        )}
      </MenuList>
    ),
    [download, downloadingRows, onView]
  );

  return useMemo<IColumn[]>(
    () => [
      {
        id: 'checkBox',
        label: '',
        align: 'center',
        minWidth: '60px',
        isSort: false,
        isFilter: false,
        sticky: true,
        renderColumn() {
          return (
            <Checkbox
              checked={tableData.length > 0 && selectedRows.length === tableData.length}
              indeterminate={selectedRows.length > 0 && selectedRows.length < tableData.length}
              onChange={(e) => {
                if (e.target.checked) {
                  setSelectedRows(tableData);
                } else {
                  setSelectedRows([]);
                }
              }}
            />
          );
        },
        render(_value, data) {
          const row = data as AttendanceImportItem;
          const isChecked = selectedRows.some((r) => r.id === row.id);
          return (
            <Checkbox
              checked={isChecked}
              onChange={(e) => {
                e.stopPropagation();
                if (e.target.checked) {
                  setSelectedRows((prev) => [...prev, row]);
                } else {
                  setSelectedRows((prev) => prev.filter((r) => r.id !== row.id));
                }
              }}
            />
          );
        },
      },
      {
        id: 'fileName',
        label: 'File Name',
        minWidth: '18vw',
        align: 'left',
        sticky: true,
      },
      {
        id: 'importedAt',
        label: 'Imported At',
        minWidth: '10vw',
        align: 'left',
        filterType: 'date',
        render: (value: string) => (
          <Typography variant="body2">{dayjs(value).format('DD-MM-YYYY hh:mm A')}</Typography>
        ),
      },
      {
        id: 'importedByName',
        label: 'Imported By',
        minWidth: '10vw',
        align: 'left',
      },
      {
        id: 'totalRows',
        label: 'Total',
        minWidth: '5vw',
        filterType: 'number',
        render: (value: number) => (
          <Typography variant="body2" fontWeight={600}>
            {value}
          </Typography>
        ),
      },
      {
        id: 'validRows',
        label: 'Valid',
        minWidth: '5vw',
        filterType: 'number',
        render: (value: number) => (
          <Typography variant="body2" color="success.main" fontWeight={600}>
            {value}
          </Typography>
        ),
      },
      {
        id: 'invalidRows',
        label: 'Invalid',
        minWidth: '5vw',
        filterType: 'number',
        render: (value: number) => (
          <Typography
            variant="body2"
            color={value > 0 ? 'error.main' : 'text.disabled'}
            fontWeight={600}
          >
            {value}
          </Typography>
        ),
      },
      {
        id: 'status',
        label: 'Status',
        minWidth: '8vw',
        align: 'center',
        isFilter: true,
        filterType: 'enum',
        sticky: true,
        stickyPosition: 'right' as const,
        enumOptions: AttendanceImportBatchStatusOptions,
        render: (value: number) => (
          <Label color={AttendanceImportBatchStatusColors[value] as LabelColor}>
            {AttendanceImportBatchStatus[value]}
          </Label>
        ),
      },
      {
        id: 'isBatchLocked',
        filterType: 'enum',
        enumOptions: [
          { label: 'Locked', value: true },
          { label: 'Unlocked', value: false },
        ],
        excludeFromExport: true,
        label: 'Lock',
        minWidth: '60px',
        isFilter: false,
        isSort: false,
        sticky: true,
        render: (_value, data) => {
          const row = data as AttendanceImportItem;
          const isLocked = row.isBatchLocked;
          if (!canAdd || row.hasFullBatchScope !== true) {
            return <Typography variant="body2">{isLocked ? 'Locked' : 'Unlocked'}</Typography>;
          }
          const color = isLocked ? theme.palette.grey[500] : theme.vars.palette.success.main;
          return (
            <CustomTooltip title={isLocked ? 'Unlock' : 'Lock'} arrow placement="left">
              <IconButton
                aria-label={`${isLocked ? 'Unlock' : 'Lock'} attendance import`}
                onClick={() => handleToggleLock(row)}
                sx={{
                  p: 0.6,
                  borderRadius: '50%',
                  backgroundColor: color,
                  transition: 'transform 0.2s ease-in-out, background-color 0.2s',
                  cursor: 'pointer',
                  '&:hover': { transform: 'scale(1.1)', backgroundColor: color },
                }}
              >
                <Iconify
                  icon={isLocked ? 'mdi:lock-outline' : 'mdi:lock-open-outline'}
                  sx={{ width: 20, height: 20, color: 'common.white' }}
                />
              </IconButton>
            </CustomTooltip>
          );
        },
      },
      {
        excludeFromExport: true,
        id: 'actions',
        label: 'Actions',
        isSort: false,
        isFilter: false,
        minWidth: '80px',
        align: 'center',
        sticky: true,
        stickyPosition: 'right' as const,
        render: (_value, row) => (
          <ThreeDotsActions
            viewLabel={`View ${String(row.fileName || row.id)}`}
            editLabel={`Edit ${String(row.fileName || row.id)}`}
            deleteLabel={`Delete ${String(row.fileName || row.id)}`}
            moreLabel={`More actions for ${String(row.fileName || row.id)}`}
            actions={(props) => actions({ ...props, row: row as AttendanceImportItem })}
            placement="right-top"
          />
        ),
      },
    ],
    [actions, canAdd, handleToggleLock, selectedRows, setSelectedRows, tableData, theme]
  );
}
