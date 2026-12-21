'use client';

import dayjs from 'dayjs';
import { LoadingButton } from '@mui/lab';
import { varAlpha } from 'src/theme/styles';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { TimePicker, renderTimeViewClock } from '@mui/x-date-pickers';
import { normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';
import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { AttendanceImportBatchStatus } from 'src/enums/attendance-import-batch-statusType';
import { InfoItem } from 'src/screens/academic/homework-assignment-management/homeworkCreation/component/viewHomeworkDetails';
import {
  Person,
  Numbers,
  FilePresent,
  ErrorOutline,
  CalendarMonth,
  CheckCircleOutline,
} from '@mui/icons-material';
import {
  Box,
  Grid,
  Paper,
  Stack,
  Button,
  Collapse,
  Skeleton,
  TextField,
  IconButton,
  Typography,
  CardContent,
} from '@mui/material';
import {
  type AttendanceImportItem,
  useGetAttendanceImportByIdQuery,
  useGetAttendanceImportRowsQuery,
  useSaveAttendanceImportRowsMutation,
} from 'src/redux/hr/attendanceImportApi';

import { useAttendanceImportRowDraft } from './use-attendance-import-row-draft';
import {
  importPunchClock,
  IMPORT_ROW_STATUS,
  toEditableImportRow,
  type ImportRowStatusType,
  buildAttendanceImportRowsSaveEntries,
} from './attendance-import-row-save-utils';

const segmentBtnBase = {
  border: 0,
  padding: 0,
  font: 'inherit',
  '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
  flex: 1,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: '4px',
  transition: 'all 0.2s',
};


// eslint-disable-next-line @typescript-eslint/consistent-type-imports
const PREVIEW_COLUMNS: import('src/components/customizabaleTable/types').IColumn[] = [
  {
    id: 'employeeName',
    label: 'Staff Name',
    minWidth: '12vw',
    align: 'left',
    sticky: true,
    render(value, row) {
      return (
        <Box display="flex" alignItems="center" gap={1}>
          {value} ({row.employeeCode})
        </Box>
      );
    },
  },
  {
    id: 'attendanceDate',
    filterType: 'date',
    label: 'Date',
    minWidth: '8vw',
    align: 'left',
  },
  { id: 'timeIn', label: 'In Time', minWidth: '7vw', align: 'left', render: (v) => v || '—' },
  { id: 'timeOut', label: 'Out Time', minWidth: '7vw', align: 'left', render: (v) => v || '—' },
  {
    id: 'errors',
    label: 'Errors',
    minWidth: '10vw',
    align: 'left',
    render: (value: string[]) =>
      value?.length > 0 ? (
        <CustomTooltip title={value.join(' • ')}>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Iconify icon="material-symbols:error-outline" color="error.main" width={16} />
            <Typography variant="caption" color="error.main">
              {value.length} error{value.length > 1 ? 's' : ''}
            </Typography>
          </Stack>
        </CustomTooltip>
      ) : (
        <Typography variant="caption" color="success.main">
          —
        </Typography>
      ),
  },
  {
    id: 'warnings',
    label: 'Warnings',
    minWidth: '10vw',
    align: 'left',
    render: (value: string[]) =>
      value?.length > 0 ? (
        <CustomTooltip title={value.join(' • ')}>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Iconify icon="material-symbols:warning-outline" color="warning.main" width={16} />
            <Typography variant="caption" color="warning.main">
              {value.length} warning{value.length > 1 ? 's' : ''}
            </Typography>
          </Stack>
        </CustomTooltip>
      ) : (
        <Typography variant="caption" color="text.disabled">
          —
        </Typography>
      ),
  },
  {
    id: 'status',
    label: 'Status',
    minWidth: '6vw',
    sticky: true,
    stickyPosition: 'right' as const,
    align: 'left',
    render: (value: string) => {
      const colorMap: Record<string, 'primary' | 'error' | 'warning' | 'info' | 'default'> = {
        Present: 'primary',
        Absent: 'error',
        Pending: 'warning',
        HalfDay: 'info',
      };
      return <Label color={colorMap[value] || 'default'}>{value || '—'}</Label>;
    },
  },
];

const ImportDetailSkeleton = () => (
  <Box>
    <Paper
      variant="outlined"
      sx={{
        borderRadius: 2,
        mb: 2,
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          p: 1.5,
          borderBottom: '1px dashed',
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Box>
          <Skeleton variant="text" width={140} height={28} />
          <Skeleton variant="text" width={220} height={20} />
        </Box>
      </Box>

      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
        <Grid container spacing={3}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Grid key={i} size={{ xs: 12, sm: 6, md: 3 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Skeleton variant="circular" width={40} height={40} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" width="60%" height={16} />
                  <Skeleton variant="text" width="80%" height={22} />
                </Box>
              </Stack>
            </Grid>
          ))}
        </Grid>
      </CardContent>
    </Paper>

    <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
      <Skeleton variant="text" width={140} height={28} />
      <Skeleton variant="rounded" width={90} height={32} />
    </Stack>

    <Stack direction="row" spacing={2} mb={1}>
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} variant="text" width={80} height={18} />
      ))}
    </Stack>

    <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gap: 1,
          px: 2,
          py: 1.2,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.neutral',
        }}
      >
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} variant="text" width="70%" height={18} />
        ))}
      </Box>
      {Array.from({ length: 6 }).map((_row, i) => (
        <Box
          key={i}
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, 1fr)',
            gap: 1,
            px: 2,
            py: 1.2,
            borderBottom: '1px solid',
            borderColor: 'divider',
            '&:last-child': { borderBottom: 'none' },
          }}
        >
          {Array.from({ length: 7 }).map((_col, j) => (
            <Skeleton key={j} variant="text" width={j === 0 ? '90%' : '60%'} height={20} />
          ))}
        </Box>
      ))}
    </Paper>
  </Box>
);

export const AttendanceImportDetail = ({
  canEdit,
  importData,
  onClose,
  registerCloseHandler,
}: {
  canEdit: boolean;
  importData: AttendanceImportItem | null;
  onClose: () => void;
  registerCloseHandler?: (handler: (() => void) | null) => void;
}) => {
  const draft = useAttendanceImportRowDraft();
  const {
    rows: rowsData2,
    editingCell,
    setEditingCell,
    updateRow,
    commitTimeEdit,
    receiveRows,
  } = draft;
  const [discardTarget, setDiscardTarget] = useState<'stay' | 'close' | null>(null);
  const [rowsPage, setRowsPage] = useState(1);
  const [rowsPageSize, setRowsPageSize] = useState(20);
  const exportRows = useHrTableExport('hr-attendance-import-rows', { importId: importData?.id });
  const summaryOpen = useBoolean(false);

  const requestClose = useCallback(() => {
    if (draft.isSaving) {
      shikshaMitraToast.error({
        message: 'Wait for the attendance save to finish before leaving.',
      });
    } else if (draft.queryLocked) {
      setDiscardTarget('close');
    } else {
      onClose();
    }
  }, [draft.isSaving, draft.queryLocked, onClose]);
  useEffect(() => {
    registerCloseHandler?.(requestClose);
    return () => registerCloseHandler?.(null);
  }, [registerCloseHandler, requestClose]);

  const [saveAttendanceImportRows] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSaveAttendanceImportRowsMutation,
    popupConfig: { error: false },
  });

  const { data: detail, isLoading: detailLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAttendanceImportByIdQuery,
    params: { id: importData?.id },
    options: { skip: !importData?.id },
  });

  const status = Number(detail?.status ?? importData?.status);
  const isPayrollLocked =
    Boolean(detail?.isBatchLocked ?? importData?.isBatchLocked) ||
    status === AttendanceImportBatchStatus['Payroll Locked'];
  const isReadOnly =
    !canEdit || isPayrollLocked || status !== AttendanceImportBatchStatus.Confirmed;

  const {
    data: rowsData,
    isLoading: rowsLoading,
    isFetching: rowsFetching,
    error: rowsError,
    refetch: refetchImportRows,
    tableProps: operationalTableProps,
  } = useHrTableQuery(
    {
      table: 'hr-attendance-import-rows',
      genericSearch: true,
      query: { importId: importData?.id },
      page: rowsPage - 1,
      size: rowsPageSize,
      resetPage: () => setRowsPage(1),
      skip: !importData?.id,
      locked: draft.queryLocked,
    },
    useQueryAndMutation({
      type: 'query',
      currentQueryAndMutation: useGetAttendanceImportRowsQuery,
      params: {
        id: importData?.id,
        skipCount: (rowsPage - 1) * rowsPageSize,
        maxResultCount: rowsPageSize,
      },
      options: { skip: !importData?.id },
    })
  );

  // Incoming/background requests must not replace a draft or its open editor.
  React.useEffect(() => {
    if (!rowsError && rowsData?.items) {
      receiveRows(
        rowsData.items.map(toEditableImportRow),
        rowsData.totalCount || 0
      );
    }
  }, [rowsData, rowsError, receiveRows]);

  const handleSubmitAttendance = async () => {
    if (isReadOnly || draft.isSaving || rowsLoading || rowsFetching) return;
    const rowsForSubmit = draft.prepareRows(true);
    if (rowsForSubmit.some((row) => row.isStatusOnly &&
      ((row.timeIn || '') !== (row.savedTimeIn || '') || (row.timeOut || '') !== (row.savedTimeOut || '')))) {
      shikshaMitraToast.error({ message: 'A row switched to status-only attendance. Discard the draft punch changes before saving.' });
      return;
    }

    const nonPendingRows = rowsForSubmit.filter(
      (r) => r.attendanceStatus !== IMPORT_ROW_STATUS.Pending
    );
    const submitReadyRows = nonPendingRows.filter((r) => Boolean(r.employeeId) && r.canEditAttendance !== false);
    const entries = buildAttendanceImportRowsSaveEntries(submitReadyRows);
    if (!importData?.id) {
      shikshaMitraToast.error({
        message: 'Attendance import is not loaded yet. Please try again.',
      });
      return;
    }

    if (submitReadyRows.length === 0) {
      shikshaMitraToast.error({
        message: 'No valid rows available to submit. Resolve staff mapping issues first.',
      });
      return;
    }

    if (!draft.beginSave()) return;
    try {
      await saveAttendanceImportRows({
        importId: importData.id,
        entries,
      }).unwrap();
      draft.markSaved(submitReadyRows);
      let refreshed;
      try {
        refreshed = await refetchImportRows?.();
      } catch {
        // Keep the acknowledged write if the refresh fails.
      }
      if (refreshed?.isError || refreshed?.error || !refreshed?.data?.items) {
        shikshaMitraToast.warning({
          message: 'Attendance was saved, but the latest rows could not be loaded. Refresh before making more changes.',
        });
        return;
      }
      draft.receiveSavedRows(
        refreshed.data.items.map(toEditableImportRow),
        refreshed.data.totalCount || 0
      );
      const unresolvedCount = nonPendingRows.length - submitReadyRows.length;
      shikshaMitraToast.success({
        message:
          unresolvedCount > 0
            ? `Attendance saved for ${submitReadyRows.length} staff members. Skipped ${unresolvedCount} unresolved row(s).`
            : `Attendance saved successfully for ${submitReadyRows.length} staff members.`,
      });
    } catch (error) {
      if (parseApiProblemDetail(error).errorCode === 'HR:Attendance:ImportEditorRefreshRequired') {
        try {
          const refreshed = await refetchImportRows?.();
          if (!refreshed?.data?.items) throw new Error('Attendance rows could not be refreshed.');
          draft.refreshDraft(refreshed.data.items.map(toEditableImportRow), refreshed.data.totalCount || 0);
          shikshaMitraToast.warning({ message: 'Attendance was refreshed. Review the retained edits before saving.' });
        } catch {
          shikshaMitraToast.error({ message: 'Attendance could not be refreshed. Your edits are still open.' });
        }
        return;
      }
      shikshaMitraToast.error({ message: normalizeHrFailure(error).message });
    } finally {
      draft.endSave();
    }
  };

  const attendanceColumn = useMemo(
    () => ({
      id: 'attendanceStatus',
      label: 'Attendance',
      filterType: 'enum' as const,
      enumOptions: [
        { value: 'Present', label: 'Present' },
        { value: 'Absent', label: 'Absent' },
        { value: 'HalfDay', label: 'Half day' },
        { value: 'Pending', label: 'Pending' },
      ],
      sticky: true,
      minWidth: '180px',
      align: 'left' as const,
      isSort: false,
      isFilter: false,
      render: (value: ImportRowStatusType, row: any) => {
        const isRowEditable = !isReadOnly && !draft.isSaving && !!row.employeeId && row.canEditAttendance !== false;
        return (
          <Box
            sx={{
              display: 'flex',
              width: '172px',
              height: '30px',
              bgcolor: (t: any) => t.vars.palette.background.neutral,
              borderRadius: '6px',
              p: 0.25,
              gap: 0.25,
            }}
          >
            <CustomTooltip title="Present" arrow placement="top">
              <Box
                component="button"
                type="button"
                disabled={!isRowEditable}
                aria-label={`Mark Present for ${row.employeeName || row.employeeCode || row.id}`}
                aria-pressed={value === IMPORT_ROW_STATUS.Present}
                onClick={() => {
                  if (!isRowEditable) return;
                  updateRow(row.id, { attendanceStatus: IMPORT_ROW_STATUS.Present });
                }}
                sx={{
                  ...segmentBtnBase,
                  cursor: isRowEditable ? 'pointer' : 'not-allowed',
                  opacity: isRowEditable ? 1 : 0.45,
                  bgcolor:
                    value === IMPORT_ROW_STATUS.Present
                      ? (t: any) => t.vars.palette.success.main
                      : 'transparent',
                  color:
                    value === IMPORT_ROW_STATUS.Present
                      ? (t: any) => t.vars.palette.success.contrastText
                      : (t: any) => t.vars.palette.text.secondary,
                  '&:hover': {
                    bgcolor: (t: any) =>
                      value === IMPORT_ROW_STATUS.Present
                        ? t.vars.palette.success.dark
                        : varAlpha(t.vars.palette.success.mainChannel, 0.08),
                  },
                }}
              >
                <Iconify icon="eva:checkmark-fill" width={16} />
              </Box>
            </CustomTooltip>

            <CustomTooltip title="Half Day" arrow placement="top">
              <Box
                component="button"
                type="button"
                disabled={!isRowEditable}
                aria-label={`Mark HalfDay for ${row.employeeName || row.employeeCode || row.id}`}
                aria-pressed={value === IMPORT_ROW_STATUS.HalfDay}
                onClick={() => {
                  if (!isRowEditable) return;
                  updateRow(row.id, { attendanceStatus: IMPORT_ROW_STATUS.HalfDay });
                }}
                sx={{
                  ...segmentBtnBase,
                  cursor: isRowEditable ? 'pointer' : 'not-allowed',
                  opacity: isRowEditable ? 1 : 0.45,
                  bgcolor:
                    value === IMPORT_ROW_STATUS.HalfDay
                      ? (t: any) => t.vars.palette.info.main
                      : 'transparent',
                  color:
                    value === IMPORT_ROW_STATUS.HalfDay
                      ? (t: any) => t.vars.palette.info.contrastText
                      : (t: any) => t.vars.palette.text.secondary,
                  '&:hover': {
                    bgcolor: (t: any) =>
                      value === IMPORT_ROW_STATUS.HalfDay
                        ? t.vars.palette.info.dark
                        : varAlpha(t.vars.palette.info.mainChannel, 0.08),
                  },
                }}
              >
                <Iconify icon="mdi:fraction-one-half" width={16} />
              </Box>
            </CustomTooltip>

            <CustomTooltip title="Pending" arrow placement="top">
              <Box
                component="button"
                type="button"
                disabled={!isRowEditable}
                aria-label={`Mark Pending for ${row.employeeName || row.employeeCode || row.id}`}
                aria-pressed={value === IMPORT_ROW_STATUS.Pending}
                onClick={() => {
                  if (!isRowEditable) return;
                  updateRow(row.id, { attendanceStatus: IMPORT_ROW_STATUS.Pending });
                }}
                sx={{
                  ...segmentBtnBase,
                  cursor: isRowEditable ? 'pointer' : 'not-allowed',
                  opacity: isRowEditable ? 1 : 0.45,
                  bgcolor:
                    value === IMPORT_ROW_STATUS.Pending
                      ? (t: any) => t.vars.palette.warning.main
                      : 'transparent',
                  color:
                    value === IMPORT_ROW_STATUS.Pending
                      ? (t: any) => t.vars.palette.warning.contrastText
                      : (t: any) => t.vars.palette.text.secondary,
                  '&:hover': {
                    bgcolor: (t: any) =>
                      value === IMPORT_ROW_STATUS.Pending
                        ? t.vars.palette.warning.dark
                        : varAlpha(t.vars.palette.warning.mainChannel, 0.08),
                  },
                }}
              >
                <Iconify icon="eva:minus-fill" width={16} />
              </Box>
            </CustomTooltip>

            <CustomTooltip title="Absent" arrow placement="top">
              <Box
                component="button"
                type="button"
                disabled={!isRowEditable}
                aria-label={`Mark Absent for ${row.employeeName || row.employeeCode || row.id}`}
                aria-pressed={value === IMPORT_ROW_STATUS.Absent}
                onClick={() => {
                  if (!isRowEditable) return;
                  updateRow(row.id, { attendanceStatus: IMPORT_ROW_STATUS.Absent });
                }}
                sx={{
                  ...segmentBtnBase,
                  cursor: isRowEditable ? 'pointer' : 'not-allowed',
                  opacity: isRowEditable ? 1 : 0.45,
                  bgcolor:
                    value === IMPORT_ROW_STATUS.Absent
                      ? (t: any) => t.vars.palette.error.main
                      : 'transparent',
                  color:
                    value === IMPORT_ROW_STATUS.Absent
                      ? (t: any) => t.vars.palette.error.contrastText
                      : (t: any) => t.vars.palette.text.secondary,
                  '&:hover': {
                    bgcolor: (t: any) =>
                      value === IMPORT_ROW_STATUS.Absent
                        ? t.vars.palette.error.dark
                        : varAlpha(t.vars.palette.error.mainChannel, 0.08),
                  },
                }}
              >
                <Iconify icon="eva:close-fill" width={16} />
              </Box>
            </CustomTooltip>
          </Box>
        );
      },
    }),
    [draft.isSaving, isReadOnly, updateRow]
  );

  const makeTimeColumn = useCallback(
    (field: 'timeIn' | 'timeOut', label: string) => ({
      id: field,
      label,
      minWidth: '140px',
      align: 'left' as const,
      isSort: false,
      isFilter: false,
      render: (value: string, row: any) => {
        const isEditing = !row.isStatusOnly && editingCell?.rowId === row.id && editingCell?.field === field;
        const isRowEditable = !row.isStatusOnly && !isReadOnly && !draft.isSaving && !!row.employeeId && row.canEditAttendance !== false;

        if (isEditing) {
          return (
            <Stack direction="row" spacing={0.5} alignItems="center">
              <TimePicker
                disabled={draft.isSaving}
                value={editingCell.value}
                onChange={(newVal) => setEditingCell((prev) => prev && { ...prev, value: newVal, changed: true })}
                format={row.requiresExplicitPunchEdit ? 'HH:mm:ss' : 'HH:mm'}
                views={row.requiresExplicitPunchEdit ? ['hours', 'minutes', 'seconds'] : ['hours', 'minutes']}
                ampm={false}
                slotProps={{
                  textField: {
                    size: 'small',
                    autoFocus: true,
                    sx: { width: '120px', '& input': { fontSize: '0.8rem', p: '4px 6px' } },
                  },
                }}
                viewRenderers={{
                  hours: renderTimeViewClock,
                  minutes: renderTimeViewClock,
                  seconds: renderTimeViewClock,
                }}
              />
              <CustomTooltip title="Save" arrow placement="top">
                <IconButton
                  size="small"
                  disabled={draft.isSaving}
                  aria-label={`Save ${label}`}
                  color="primary"
                  onClick={() => {
                    commitTimeEdit(editingCell);
                  }}
                  sx={{ p: 0.4 }}
                >
                  <Iconify icon="eva:checkmark-fill" width={16} />
                </IconButton>
              </CustomTooltip>
              <CustomTooltip title="Cancel" arrow placement="top">
                <IconButton
                  size="small"
                  disabled={draft.isSaving}
                  aria-label={`Cancel ${label} edit`}
                  onClick={() => setEditingCell(null)}
                  sx={{ p: 0.4 }}
                >
                  <Iconify icon="eva:close-fill" width={16} />
                </IconButton>
              </CustomTooltip>
            </Stack>
          );
        }

        return (
          <Stack
            direction="row"
            spacing={0.5}
            alignItems="center"
            sx={{
              '& .edit-btn': { opacity: 0, transition: 'opacity 0.15s' },
              '&:hover .edit-btn': { opacity: 1 },
              '&:focus-within .edit-btn': { opacity: 1 },
            }}
          >
            <Typography variant="body2">{importPunchClock(value || '') || '-'}</Typography>
            {isRowEditable && (
              <CustomTooltip title={`Edit ${label}`} arrow placement="top">
                <IconButton
                  className="edit-btn"
                  disabled={Boolean(editingCell)}
                  size="small"
                  aria-label={`Edit ${label}`}
                  onClick={() =>
                    setEditingCell({
                      rowId: row.id,
                      field,
                      value: value ? dayjs(`1970-01-01T${importPunchClock(value)}`) : null,
                    })
                  }
                  sx={{ p: 0.3 }}
                >
                  <Iconify icon="eva:edit-2-outline" width={14} />
                </IconButton>
              </CustomTooltip>
            )}
          </Stack>
        );
      },
    }),
    [commitTimeEdit, draft.isSaving, editingCell, isReadOnly, setEditingCell]
  );

  const editableTimeColumns = useMemo(
    () => [makeTimeColumn('timeIn', 'In Time'), makeTimeColumn('timeOut', 'Out Time')],
    [makeTimeColumn]
  );

  const PREVIEW_COLUMNS_WITH_EDIT = useMemo(
    () =>
      PREVIEW_COLUMNS.map((col) => {
        if (col.id === 'timeIn') return editableTimeColumns[0];
        if (col.id === 'timeOut') return editableTimeColumns[1];
        return col;
      }),
    [editableTimeColumns]
  );

  const previewColumns = useMemo(
    () => isReadOnly ? PREVIEW_COLUMNS_WITH_EDIT : [
      ...PREVIEW_COLUMNS_WITH_EDIT,
      {
        id: 'remarks',
        label: 'Remarks',
        minWidth: 180,
        isSort: false,
        isFilter: false,
        render: (value: string, row: { id: string; employeeCode?: string; canEditAttendance?: boolean }) => (
          <TextField
            size="small"
            fullWidth
            aria-label={`Remarks for ${row.employeeCode || row.id}`}
            value={value ?? ''}
            disabled={draft.isSaving || row.canEditAttendance === false}
            onChange={(event) => updateRow(row.id, { remarks: event.target.value })}
          />
        ),
      },
      attendanceColumn,
    ],
    [attendanceColumn, draft.isSaving, isReadOnly, PREVIEW_COLUMNS_WITH_EDIT, updateRow]
  );

  return (
    <Box sx={{ p: 1, height: '100%', display: 'flex', flexDirection: 'column' }}>
      {detailLoading ? (
        <ImportDetailSkeleton />
      ) : detail ? (
        <>
          <Paper
            variant="outlined"
            sx={{
              borderRadius: 2,
              boxShadow: (theme) =>
                `0 0 2px 0 ${varAlpha(theme.palette.grey['500Channel'], 0.2)}, 0 12px 24px -4px ${varAlpha(theme.palette.grey['500Channel'], 0.12)}`,
              mb: 2,
            }}
          >
            <Box
              component="button"
              type="button"
              aria-expanded={summaryOpen.value}
              aria-label="Import summary"
              onClick={summaryOpen.onToggle}
              sx={{
                width: '100%',
                border: 0,
                textAlign: 'left',
                font: 'inherit',
                '&:focus-visible': {
                  outline: '2px solid',
                  outlineColor: 'primary.main',
                  outlineOffset: -2,
                },
                p: 1.5,
                borderBottom: summaryOpen.value ? '1px dashed' : 'none',
                borderColor: 'divider',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                bgcolor: (theme) => varAlpha(theme.palette.primary.mainChannel, 0.02),
                cursor: 'pointer',
                userSelect: 'none',
              }}
            >
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                  Import Summary
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Details of this attendance import
                </Typography>
              </Box>
              <Box component="span" sx={{ display: 'flex' }}>
                <Iconify
                  icon={summaryOpen.value ? 'eva:chevron-up-fill' : 'eva:chevron-down-fill'}
                  width={20}
                />
              </Box>
            </Box>

            <Collapse in={summaryOpen.value} unmountOnExit>
              <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <InfoItem
                      icon={<CalendarMonth />}
                      label="Imported At"
                      value={dayjs(detail.importedAt).format('DD MMM YYYY, hh:mm A')}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <InfoItem
                      icon={<Person />}
                      label="Imported By"
                      value={detail.importedByName}
                      iconColor="warning.main"
                      iconBgColor={(theme) => varAlpha(theme.palette.warning.mainChannel, 0.08)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <InfoItem
                      icon={<CalendarMonth />}
                      label="Payroll Month"
                      value={
                        detail.payrollMonth ? dayjs(detail.payrollMonth).format('MMM YYYY') : '—'
                      }
                      iconColor="info.main"
                      iconBgColor={(theme) => varAlpha(theme.palette.info.mainChannel, 0.08)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <InfoItem
                      icon={<Numbers />}
                      label="Total Rows"
                      value={String(detail.totalRows)}
                      iconColor="text.secondary"
                      iconBgColor={(theme) => varAlpha(theme.palette.grey['500Channel'], 0.08)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <InfoItem
                      icon={<CheckCircleOutline />}
                      label="Valid Rows"
                      value={String(detail.validRows)}
                      iconColor="success.main"
                      iconBgColor={(theme) => varAlpha(theme.palette.success.mainChannel, 0.08)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <InfoItem
                      icon={<ErrorOutline />}
                      label="Invalid Rows"
                      value={String(detail.invalidRows)}
                      iconColor="error.main"
                      iconBgColor={(theme) => varAlpha(theme.palette.error.mainChannel, 0.08)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <InfoItem
                      icon={<FilePresent />}
                      label="Created"
                      value={String(detail.createdCount)}
                      iconColor="primary.main"
                      iconBgColor={(theme) => varAlpha(theme.palette.primary.mainChannel, 0.08)}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                    <InfoItem
                      icon={<FilePresent />}
                      label="Replaced"
                      value={String(detail.replacedCount)}
                      iconColor="secondary.main"
                      iconBgColor={(theme) => varAlpha(theme.palette.secondary.mainChannel, 0.08)}
                    />
                  </Grid>
                </Grid>
              </CardContent>
            </Collapse>
          </Paper>

          <Box display="flex" alignItems="center" justifyContent="space-between" mb={1}>
            <Typography variant="h6">Staff Rows</Typography>
            {!isReadOnly && (
              <LoadingButton
                variant="contained"
                size="small"
                loading={draft.isSaving}
                startIcon={<Iconify icon={GlobalIcons.submit} />}
                disabled={
                  rowsData2.length === 0 ||
                  rowsLoading ||
                  rowsFetching ||
                  rowsData2.every((r) => r.attendanceStatus === IMPORT_ROW_STATUS.Pending)
                }
                onClick={handleSubmitAttendance}
              >
                Submit
              </LoadingButton>
            )}
          </Box>
          {draft.queryLocked && (
            <HrNotice
              severity="info"
              sx={{ mb: 1 }}
              action={
                <Button disabled={draft.isSaving} onClick={() => setDiscardTarget('stay')}>
                  Discard changes
                </Button>
              }
            >
              {draft.isSaving
                ? 'Saving attendance. Keep this review open until the save finishes.'
                : 'Finish the time edit, then submit or discard changes before searching, sorting, filtering or changing pages.'}
            </HrNotice>
          )}
          <CustomizableTable
            showColumns
            showExport={isPayrollLocked}
            showFullScreen
            exportScope="all"
            onExport={exportRows}
            variant="embedded"
            isSearch={false}
            isFilter={false}
            serverSidePagination
            page={rowsPage - 1}
            rowsPerPage={rowsPageSize}
            totalCount={draft.totalCount}
            paginationDisabled={draft.queryLocked}
            searchFieldProps={{ disabled: draft.queryLocked }}
            onServerPagination={(page, pageSize) => {
              if (draft.queryLocked) return;
              setRowsPage(page);
              setRowsPageSize(pageSize);
            }}
            error={draft.queryLocked ? undefined : rowsError}
            onRetry={() => {
              if (!draft.queryLocked) refetchImportRows?.();
            }}
            tableId="import-detail-preview-table"
            tableTitle="Attendance import review"
            columns={previewColumns}
            data={rowsData2}
            isLoading={!draft.queryLocked && (rowsLoading || rowsFetching)}
            noDataText={
              <Stack alignItems="center" spacing={1} py={3}>
                <Typography color="text.secondary" variant="body2">
                  No rows found for this import.
                </Typography>
              </Stack>
            }
            {...operationalTableProps}
          />
        </>
      ) : (
        <Typography color="text.secondary" variant="body2">
          Unable to load import details.
        </Typography>
      )}
      <ConfirmDialog
        open={Boolean(discardTarget)}
        onClose={() => setDiscardTarget(null)}
        title="Discard attendance changes?"
        content="Unsaved status and time changes will be discarded. Keep editing to preserve them."
        cancelText="Keep editing"
        action={
          <Button
            color="error"
            variant="contained"
            disabled={draft.isSaving}
            onClick={() => {
              if (draft.isSaving) return;
              draft.discard();
              const close = discardTarget === 'close';
              setDiscardTarget(null);
              if (close) onClose();
              else refetchImportRows?.();
            }}
          >
            Discard changes
          </Button>
        }
      />
    </Box>
  );
};
