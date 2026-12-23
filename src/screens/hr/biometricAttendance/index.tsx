'use client';

import type { Dayjs } from 'dayjs';
import type { RootState } from 'src/redux/store';
import type { LabelColor } from 'src/components/label';
import type { AttendanceUploadPreview } from 'src/redux/hr/attendanceApi';

import dayjs from 'dayjs';
import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { DatePicker } from '@mui/x-date-pickers';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { LoadingButton } from 'src/components/loading-button';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { Box, Card, Grid, Stack, Button, Typography } from '@mui/material';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { useDownloadAttendanceTemplateMutation } from 'src/redux/hr/attendanceApi';
import {
  type AttendanceImportItem,
  useGetAttendanceImportsQuery,
  useLockAttendanceImportBatchMutation,
  useUnlockAttendanceImportBatchMutation,
} from 'src/redux/hr/attendanceImportApi';

import { downloadBlob } from './attendance-import-download-utils';
import { AttendanceImportUpload } from './attendance-import-upload';
import { AttendanceImportDetail } from './attendance-import-detail';
import { useAttendanceHistoryColumns } from './use-attendance-history-columns';
import {
  toAttendanceImportPayrollMonth,
  getDefaultAttendanceImportMonth,
} from './attendance-import-month-filter';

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
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canAdd = hasGrantedPermission(
    permissions,
    `${hrPermissions.attendance.biometricAttendance}.Add`
  );
  const canDownloadTemplate = hasGrantedPermission(
    permissions,
    `${hrPermissions.attendance.biometricAttendance}.View`
  );

  const [selectedRows, setSelectedRows] = useState<AttendanceImportItem[]>([]);

  const [lockConfirmRow, setLockConfirmRow] = useState<AttendanceImportItem | null>(null);

  const handleToggleLock = useCallback((row: AttendanceImportItem) => {
    setLockConfirmRow(row);
  }, []);

  const [lockAttendanceImportBatch, { isLoading: isLockingBatch }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useLockAttendanceImportBatchMutation,
    popupConfig: { error: false },
  });
  const [unlockAttendanceImportBatch, { isLoading: isUnlockingBatch }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useUnlockAttendanceImportBatchMutation,
    popupConfig: { error: false },
  });

  const handleConfirmToggleLock = useCallback(async () => {
    if (!canAdd || !lockConfirmRow?.hasFullBatchScope) return;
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
    } catch (error) {
      shikshaMitraToast.error({ message: normalizeHrFailure(error).message });
    }
  }, [canAdd, lockAttendanceImportBatch, lockConfirmRow, unlockAttendanceImportBatch]);

  const [selectedMonth, setSelectedMonth] = useState<Dayjs | null>(() =>
    getDefaultAttendanceImportMonth()
  );

  const [viewImportData, setViewImportData] = useState<AttendanceImportItem | null>(null);
  const detailCloseHandler = React.useRef<(() => void) | null>(null);
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const [downloadAttendanceTemplate, { isLoading: isDownloadingTemplate }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDownloadAttendanceTemplateMutation,
    popupConfig: { error: false },
  });
  const payrollMonthParam = toAttendanceImportPayrollMonth(selectedMonth);
  const [importPage, setImportPage] = useState({ number: 1, size: 20, search: '' });
  useEffect(() => {
    setImportPage((current) => ({ ...current, number: 1 }));
  }, [payrollMonthParam]);
  const exportImports = useHrTableExport('hr-attendance-imports', {
    payrollMonth: payrollMonthParam,
    search: importPage.search,
  });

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

  const handleDownloadTemplate = async () => {
    if (!canDownloadTemplate || isDownloadingTemplate) return;
    try {
      const blob: Blob = await downloadAttendanceTemplate({}).unwrap();
      downloadBlob(blob, 'Employee_import_attendance.xlsx');
    } catch {
      shikshaMitraToast.error({ message: 'Failed to download template. Please try again.' });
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

  const columns = useAttendanceHistoryColumns({
    tableData,
    selectedRows,
    setSelectedRows,
    canAdd,
    handleToggleLock,
    onView: setViewImportData,
  });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {viewImportData ? (
        <CustomBreadcrumbs
          heading="Attendance Import Details"
          description="Review the imported attendance records and check individual entries."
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
          description="Import attendance from Excel. Automatic device sync is unavailable."
          links={[
            { name: 'Attendance Management', href: hrPaths.attendance.dashboard },
            { name: 'Device Integration' },
          ]}
        />
      )}

      {!viewImportData ? (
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
              gap: 1,
              borderRadius: 2,
              bgcolor: 'background.paper',
              boxShadow: 'var(--shadows-3)',
              mb: 1,
              flexWrap: 'wrap',
            }}
          >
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
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {canDownloadTemplate && (
                <LoadingButton
                  loading={isDownloadingTemplate}
                  variant="outlined"
                  size="small"
                  startIcon={<Iconify icon="eva:download-fill" />}
                  onClick={handleDownloadTemplate}
                >
                  Download sample file
                </LoadingButton>
              )}

              {canAdd && (
                <AttendanceImportUpload
                  disabled={isDownloadingTemplate}
                  onImported={handleImported}
                />
              )}
            </Box>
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
            canEdit={canAdd}
            importData={viewImportData}
            registerCloseHandler={(handler) => {
              detailCloseHandler.current = handler;
            }}
            onClose={() => {
              setViewImportData(null);
            }}
          />
        </Card>
      )}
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
