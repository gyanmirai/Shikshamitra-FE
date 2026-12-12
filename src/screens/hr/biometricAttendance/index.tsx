'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { LabelColor } from 'src/components/label';
import type { IColumn } from 'src/components/customizabaleTable/types';
import type { AttendanceUploadPreview } from 'src/redux/hr/attendanceApi';

import dayjs from 'dayjs';
import { LoadingButton } from '@mui/lab';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { useTheme } from '@mui/material/styles';
import { hrPaths } from 'src/constants/hr-menus';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { useDownloadAttendanceTemplateMutation } from 'src/redux/hr/attendanceApi';
import {
  Box,
  Card,
  Grid,
  Stack,
  Button,
  Checkbox,
  MenuItem,
  MenuList,
  IconButton,
  Typography,
} from '@mui/material';
import {
  AttendanceImportBatchStatus,
  AttendanceImportBatchStatusColors,
  AttendanceImportBatchStatusOptions,
} from 'src/enums/attendance-import-batch-statusType';
import {
  type AttendanceImportItem,
  useGetAttendanceImportsQuery,
  useLockAttendanceImportBatchMutation,
  useUnlockAttendanceImportBatchMutation,
  useDownloadAttendanceImportFileMutation,
  useDownloadAttendanceImportErrorReportMutation,
} from 'src/redux/hr/attendanceImportApi';

import { AttendanceImportUpload } from './attendance-import-upload';
import { AttendanceImportDetail } from './attendance-import-detail';
import {
  toAttendanceImportPayrollMonth,
  getDefaultAttendanceImportMonth,
} from './attendance-import-month-filter';
import {
  downloadAttendanceImportBlob,
  buildAttendanceImportDownloadFileName,
  buildAttendanceImportErrorReportFileName,
} from './attendance-import-download-utils';

const DEVICE_INTEGRATION_MODES = [
  {
    title: 'Excel / CSV Import',
    status: 'Available',
    color: 'success' as LabelColor,
    icon: 'mdi:file-excel-outline',
    description: 'Use the standard import template to upload staff attendance punches.',
  },
  {
    title: 'Biometric Device Sync',
    status: 'Coming soon',
    color: 'warning' as LabelColor,
    icon: 'mdi:fingerprint',
    description: 'Device-company connector will be added after vendor requirements are finalized.',
  },
  {
    title: 'RFID / Device API Sync',
    status: 'Coming soon',
    color: 'warning' as LabelColor,
    icon: 'mdi:card-account-details-outline',
    description: 'API-based sync remains a placeholder until the device contract is known.',
  },
  {
    title: 'Vendor-specific Connector',
    status: 'Requirement pending',
    color: 'default' as LabelColor,
    icon: 'mdi:puzzle-outline',
    description: 'No vendor fields are required now; this will be configured when selected.',
  },
];

const AttendanceImportHistoryScreen = () => {
  const theme = useTheme();

  // Selected rows for bulk actions
  const [selectedRows, setSelectedRows] = useState<AttendanceImportItem[]>([]);

  const [lockConfirmRow, setLockConfirmRow] = useState<AttendanceImportItem | null>(null);

  const handleToggleLock = useCallback((row: AttendanceImportItem) => {
    setLockConfirmRow(row);
  }, []);

  const [lockAttendanceImportBatch, { isLoading: isLockingBatch }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useLockAttendanceImportBatchMutation,
  });
  const [unlockAttendanceImportBatch, { isLoading: isUnlockingBatch }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUnlockAttendanceImportBatchMutation,
  });

  const handleConfirmToggleLock = useCallback(async () => {
    if (!lockConfirmRow) return;
    try {
      if (lockConfirmRow.isBatchLocked) {
        await unlockAttendanceImportBatch({ batchId: lockConfirmRow.id }).unwrap();
      } else {
        await lockAttendanceImportBatch({ batchId: lockConfirmRow.id }).unwrap();
      }
      shikshaMitraToast.success({
        message: lockConfirmRow.isBatchLocked
          ? 'Automated marking unlocked successfully.'
          : 'Automated marking locked successfully.',
      });
      setLockConfirmRow(null);
    } catch (error: any) {
      console.error('Failed to toggle automated marking lock:', error);
      shikshaMitraToast.error({
        message:
          error?.data?.error?.message || error?.data?.message || 'Failed to update lock state.',
      });
    }
  }, [lockAttendanceImportBatch, lockConfirmRow, unlockAttendanceImportBatch]);

  // Month picker — null means "no filter"
  const [selectedMonth, setSelectedMonth] = useState<Dayjs | null>(() =>
    getDefaultAttendanceImportMonth()
  );

  // The import ID to show in the detail dialog
  const [viewImportData, setViewImportData] = useState<AttendanceImportItem | null>(null);
  const viewImportDialog = useBoolean();
  const detailCloseHandler = React.useRef<(() => void) | null>(null);
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const reprocessDialog = useBoolean();
  const isDownLoadingTemplate = useBoolean();
  const [downloadAttendanceTemplate] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDownloadAttendanceTemplateMutation,
  });
  const [downloadAttendanceImportFile] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDownloadAttendanceImportFileMutation,
  });
  const [downloadAttendanceImportErrorReport] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDownloadAttendanceImportErrorReportMutation,
  });
  const [downloadingRows, setDownloadingRows] = useState<Record<string, 'file' | 'error'>>({});
  // Build payrollMonth param: "YYYY-MM" from the dayjs picker value
  const payrollMonthParam = toAttendanceImportPayrollMonth(selectedMonth);
  const [importPage, setImportPage] = useState({ number: 1, size: 20, search: '' });
  useEffect(() => {
    setImportPage((current) => ({ ...current, number: 1 }));
  }, [payrollMonthParam]);
  const exportImports = useHrTableExport('hr-attendance-imports', {
    payrollMonth: payrollMonthParam,
    search: importPage.search,
  });

  // ── API call 1: fetch list ─────────────────────────────────────────────────
  const {
    data: listData,
    isLoading: listLoading,
    isFetching: listFetching,
    refetch: refetchAttendanceImports,
    error: tableError,
    tableProps: operationalTableProps,
  } = useHrTableQuery(
    {
      table: 'hr-attendance-imports',
      query: { payrollMonth: payrollMonthParam, search: importPage.search },
      page: importPage.number - 1,
      size: importPage.size,
      resetPage: () => setImportPage((current) => ({ ...current, number: 1 })),
    },
    useQueryAndMutation({
      type: 'query',
      currentQueryAndMutation: useGetAttendanceImportsQuery,
      params: {
        payrollMonth: payrollMonthParam,
        maxResultCount: importPage.size,
        skipCount: (importPage.number - 1) * importPage.size,
        search: importPage.search,
      },
    })
  );

  // ── Counts per status for tab labels ──────────────────────────────────────

  const handleDownloadImportFile = useCallback(
    async (row: AttendanceImportItem) => {
      if (downloadingRows[row.id]) return;

      setDownloadingRows((current) => ({ ...current, [row.id]: 'file' }));
      try {
        await downloadAttendanceImportBlob({
          row,
          download: async (downloadRow) =>
            downloadAttendanceImportFile({ importId: downloadRow.id }).unwrap(),
          getFileName: buildAttendanceImportDownloadFileName,
          onError: () =>
            shikshaMitraToast.error({
              message: 'Failed to download attendance import file. Please try again.',
            }),
        });
      } finally {
        setDownloadingRows((current) => {
          const next = { ...current };
          delete next[row.id];
          return next;
        });
      }
    },
    [downloadAttendanceImportFile, downloadingRows]
  );

  const handleDownloadErrorReport = useCallback(
    async (row: AttendanceImportItem) => {
      if (downloadingRows[row.id]) return;

      setDownloadingRows((current) => ({ ...current, [row.id]: 'error' }));
      try {
        await downloadAttendanceImportBlob({
          row,
          download: async (downloadRow) =>
            downloadAttendanceImportErrorReport({ importId: downloadRow.id }).unwrap(),
          getFileName: buildAttendanceImportErrorReportFileName,
          onError: () =>
            shikshaMitraToast.error({
              message: 'Failed to download attendance error report. Please try again.',
            }),
        });
      } finally {
        setDownloadingRows((current) => {
          const next = { ...current };
          delete next[row.id];
          return next;
        });
      }
    },
    [downloadAttendanceImportErrorReport, downloadingRows]
  );

  // ── Popover actions ───────────────────────────────────────────────────────
  const actions = useCallback(
    ({ popover: pop, row }: any) => (
      <>
        {' '}
        <MenuList>
          <MenuItem
            onClick={() => {
              viewImportDialog.onTrue();
              setViewImportData(row as AttendanceImportItem);
              pop.onClose();
            }}
          >
            <Iconify icon="mdi:eye-outline" sx={{ height: '16px', width: '16px' }} />
            View Details
          </MenuItem>

          <MenuItem
            onClick={() => {
              pop.onClose();
              handleDownloadImportFile(row as AttendanceImportItem);
            }}
            disabled={!!downloadingRows[(row as AttendanceImportItem).id]}
          >
            <Iconify icon="mdi:download-outline" sx={{ height: '16px', width: '16px' }} />
            Download File
          </MenuItem>

          {Number((row as AttendanceImportItem).status) === AttendanceImportBatchStatus.Preview && (
            <MenuItem
              onClick={() => {
                viewImportDialog.onTrue();
                setViewImportData(row as AttendanceImportItem);
                pop.onClose();
              }}
              sx={{ color: 'info.main' }}
            >
              <Iconify icon="mdi:table-check" sx={{ height: '16px', width: '16px' }} />
              Review & Confirm Import
            </MenuItem>
          )}

          {(row as AttendanceImportItem).invalidRows > 0 && (
            <MenuItem
              onClick={() => {
                pop.onClose();
                handleDownloadErrorReport(row as AttendanceImportItem);
              }}
              disabled={!!downloadingRows[(row as AttendanceImportItem).id]}
              sx={{ color: 'error.main' }}
            >
              <Iconify icon="mdi:file-alert-outline" sx={{ height: '16px', width: '16px' }} />
              Download Error Report
            </MenuItem>
          )}

          {Number((row as AttendanceImportItem).status) === AttendanceImportBatchStatus.Preview && (
            <MenuItem
              onClick={() => {
                reprocessDialog.onTrue();
                pop.onClose();
              }}
              sx={{ color: 'warning.main' }}
            >
              <Iconify icon="mdi:refresh" sx={{ height: '16px', width: '16px' }} />
              Reprocess File
            </MenuItem>
          )}
        </MenuList>
      </>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [downloadingRows, handleDownloadErrorReport, handleDownloadImportFile, reprocessDialog.onTrue]
  );

  const handleDownloadTemplate = async () => {
    try {
      isDownLoadingTemplate.onTrue();
      const blob: any = await downloadAttendanceTemplate({}).unwrap();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'Employee_import_attendance.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error: any) {
      console.error('Failed to download attendance template:', error);
      shikshaMitraToast.error({
        message: 'Failed to download template. Please try again.',
      });
    } finally {
      isDownLoadingTemplate.onFalse();
    }
  };

  const handleImported = ({ payrollMonth }: AttendanceUploadPreview) => {
    if (payrollMonth && payrollMonthParam && payrollMonth !== payrollMonthParam) {
      setSelectedMonth(dayjs(`${payrollMonth}-01`));
    } else {
      refetchAttendanceImports?.();
    }
  };

  const tableData = useMemo(() => listData?.items || [], [listData?.items]);

  const columns: IColumn[] = useMemo(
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
        render(_value: any, row: any) {
          const isChecked = selectedRows.some((r) => r.id === row.id);
          return (
            <Checkbox
              checked={isChecked}
              onChange={(e) => {
                e.stopPropagation();
                if (e.target.checked) {
                  setSelectedRows((prev) => [...prev, row as AttendanceImportItem]);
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
        render: (_value: any, row: any) => {
          const isLocked = row.isBatchLocked;
          const color = isLocked ? theme.palette.grey[500] : theme.vars.palette.success.main;
          return (
            <CustomTooltip title={isLocked ? 'Unlock' : 'Lock'} arrow placement="left">
              <IconButton
                aria-label={`${isLocked ? 'Unlock' : 'Lock'} attendance import`}
                onClick={() => handleToggleLock(row as AttendanceImportItem)}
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
        render: (_value: string, row: any) => (
          <ThreeDotsActions
            viewLabel={`View ${String(row.fileName || row.id)}`}
            editLabel={`Edit ${String(row.fileName || row.id)}`}
            deleteLabel={`Delete ${String(row.fileName || row.id)}`}
            moreLabel={`More actions for ${String(row.fileName || row.id)}`}
            actions={(props) => actions({ ...props, row })}
            placement="right-top"
          />
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [actions, handleToggleLock, selectedRows, tableData, theme]
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Breadcrumbs */}
      {viewImportDialog.value ? (
        <CustomBreadcrumbs
          heading="Attendance Import Details"
          description="Review imported attendance batches and keep device sync placeholders visible until vendor requirements are finalized."
          links={[
            { name: 'Attendance Management', href: hrPaths.attendance.dashboard },
            { name: 'Device Integration', onClick: () => detailCloseHandler.current?.() },
            { name: 'Attendance Import Details' },
          ]}
          isBack
          onBack={() => detailCloseHandler.current?.()}
        />
      ) : (
        <CustomBreadcrumbs
          heading="Device Integration"
          description="Excel import is available now. Biometric, RFID, and vendor-specific sync will be enabled after device requirements are confirmed."
          links={[
            { name: 'Attendance Management', href: hrPaths.attendance.dashboard },
            { name: 'Device Integration' },
          ]}
        />
      )}

      {/* Toolbar: Month Picker + Tabs */}
      {!viewImportDialog.value ? (
        <>
          <Grid container spacing={1.5} sx={{ mb: 1 }}>
            {DEVICE_INTEGRATION_MODES.map((mode) => (
              <Grid key={mode.title} size={{ xs: 12, sm: 6, lg: 3 }}>
                <Card sx={{ height: '100%', p: 2 }}>
                  <Stack spacing={1.25}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      spacing={1}
                      alignItems="center"
                    >
                      <Box
                        sx={{
                          width: 34,
                          height: 34,
                          borderRadius: 1,
                          display: 'grid',
                          placeItems: 'center',
                          bgcolor: 'background.neutral',
                        }}
                      >
                        <Iconify icon={mode.icon} width={20} />
                      </Box>
                      <Label color={mode.color}>{mode.status}</Label>
                    </Stack>
                    <Typography variant="subtitle2">{mode.title}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {mode.description}
                    </Typography>
                  </Stack>
                </Card>
              </Grid>
            ))}
          </Grid>
          <Box
            display="flex"
            justifyContent="space-between"
            alignItems="center"
            sx={{
              p: 1,
              gap: 2,
              borderRadius: '12px',
              bgcolor: 'background.paper',
              boxShadow: 'var(--shadows-3)',
              mb: 1,
              flexWrap: 'wrap',
            }}
          >
            {/* Month picker on left */}
            {/* <Box sx={{ display: 'flex', justifyContent: 'space-between' }}> */}
            <DatePicker
              label="Month"
              views={['year', 'month']}
              openTo="month"
              value={selectedMonth}
              onChange={setSelectedMonth}
              minDate={dayjs(currentYear?.startDate)}
              maxDate={dayjs(currentYear?.endDate)}
              format="MMM YYYY"
              slotProps={{ textField: { size: 'small' } }}
            />
            {/* Buttons */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <LoadingButton
                loading={isDownLoadingTemplate.value}
                variant="outlined"
                size="small"
                startIcon={<Iconify icon="eva:download-fill" />}
                onClick={handleDownloadTemplate}
                sx={{ px: '32px' }}
              >
                Download Sample File
              </LoadingButton>

              <AttendanceImportUpload
                disabled={isDownLoadingTemplate.value}
                onImported={handleImported}
              />
            </Box>
            {/* </Box> */}
          </Box>

          <CustomizableTable
            showColumns
            showExport
            showFullScreen
            exportScope="all"
            tableId="biometric-attendance-history-table"
            tableTitle="Attendance imports"
            onExport={exportImports}
            error={tableError}
            onRetry={refetchAttendanceImports}
            serverSidePagination
            serverSideSearch
            page={importPage.number - 1}
            rowsPerPage={importPage.size}
            totalCount={listData?.totalCount || 0}
            onServerPagination={(number, size) =>
              setImportPage((current) => ({ ...current, number, size }))
            }
            onServerSearch={(search) =>
              setImportPage((current) => ({ ...current, number: 1, search }))
            }
            showCheckbox={selectedRows.length > 0}
            columns={columns}
            data={listData?.items || []}
            isLoading={listLoading || listFetching}
            noDataText="No biometric attendance found."
            {...operationalTableProps}
          />
        </>
      ) : (
        <Card sx={{ height: '100%', boxShadow: 'var(--shadows-4)' }}>
          <AttendanceImportDetail
            key={viewImportData?.id}
            importData={viewImportData}
            registerCloseHandler={(handler) => {
              detailCloseHandler.current = handler;
            }}
            onClose={() => {
              viewImportDialog.onFalse();
              setViewImportData(null);
            }}
          />
        </Card>
      )}
      {/* Lock/Unlock Confirm Dialog */}
      <ConfirmDialog
        open={!!lockConfirmRow}
        onClose={() => setLockConfirmRow(null)}
        title={
          lockConfirmRow?.isBatchLocked ? 'Unlock Automated Marking?' : 'Lock Automated Marking?'
        }
        content={
          lockConfirmRow?.isBatchLocked
            ? 'Are you sure you want to unlock this automated marking import for payroll?'
            : 'Are you sure you want to lock this automated marking import for payroll? This will prevent further edits.'
        }
        action={
          <Button
            variant="contained"
            color={lockConfirmRow?.isBatchLocked ? 'warning' : 'primary'}
            size="small"
            disabled={isLockingBatch || isUnlockingBatch}
            onClick={handleConfirmToggleLock}
          >
            Yes, {lockConfirmRow?.isBatchLocked ? 'Unlock' : 'Lock'}
          </Button>
        }
      />
    </Box>
  );
};

export default AttendanceImportHistoryScreen;
