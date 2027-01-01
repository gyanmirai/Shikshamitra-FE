'use client';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { shikshaMitraToast } from 'src/components/toast';
import { LoadingButton } from 'src/components/loading-button';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { Box, Stack, Button, Typography } from '@mui/material';
import React, { useState, useEffect, useCallback } from 'react';
import CustomizableTable from 'src/screens/hr/components/hr-table';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { normalizeHrFailure } from 'src/screens/hr/recovery/hr-failure';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import { AttendanceImportBatchStatus } from 'src/enums/attendance-import-batch-statusType';
import {
  type AttendanceImportItem,
  useGetAttendanceImportByIdQuery,
  useGetAttendanceImportRowsQuery,
  useSaveAttendanceImportRowsMutation,
} from 'src/redux/hr/attendanceImportApi';

import { useAttendanceImportColumns } from './use-attendance-import-columns';
import { useAttendanceImportRowDraft } from './use-attendance-import-row-draft';
import { ImportDetailSkeleton, AttendanceImportSummary } from './attendance-import-summary';
import {
  IMPORT_ROW_STATUS,
  toEditableImportRow,
  buildAttendanceImportRowsSaveEntries,
} from './attendance-import-row-save-utils';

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
  const { rows: rowsData2, receiveRows } = draft;
  const [discardTarget, setDiscardTarget] = useState<'stay' | 'close' | null>(null);
  const [rowsPage, setRowsPage] = useState(1);
  const [rowsPageSize, setRowsPageSize] = useState(20);
  const exportRows = useHrTableExport('hr-attendance-import-rows', { importId: importData?.id });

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
      receiveRows(rowsData.items.map(toEditableImportRow), rowsData.totalCount || 0);
    }
  }, [rowsData, rowsError, receiveRows]);

  const handleSubmitAttendance = async () => {
    if (isReadOnly || draft.isSaving || rowsLoading || rowsFetching) return;
    const rowsForSubmit = draft.prepareRows(true);
    if (
      rowsForSubmit.some(
        (row) =>
          row.isStatusOnly &&
          ((row.timeIn || '') !== (row.savedTimeIn || '') ||
            (row.timeOut || '') !== (row.savedTimeOut || ''))
      )
    ) {
      shikshaMitraToast.error({
        message:
          'A row switched to status-only attendance. Discard the draft punch changes before saving.',
      });
      return;
    }

    const nonPendingRows = rowsForSubmit.filter(
      (r) => r.attendanceStatus !== IMPORT_ROW_STATUS.Pending
    );
    const submitReadyRows = nonPendingRows.filter(
      (r) => Boolean(r.employeeId) && r.canEditAttendance !== false
    );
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
          message:
            'Attendance was saved, but the latest rows could not be loaded. Refresh before making more changes.',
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
          draft.refreshDraft(
            refreshed.data.items.map(toEditableImportRow),
            refreshed.data.totalCount || 0
          );
          shikshaMitraToast.warning({
            message: 'Attendance was refreshed. Review the retained edits before saving.',
          });
        } catch {
          shikshaMitraToast.error({
            message: 'Attendance could not be refreshed. Your edits are still open.',
          });
        }
        return;
      }
      shikshaMitraToast.error({ message: normalizeHrFailure(error).message });
    } finally {
      draft.endSave();
    }
  };

  const previewColumns = useAttendanceImportColumns(draft, isReadOnly);
  return (
    <Box sx={{ p: 1, height: '100%', display: 'flex', flexDirection: 'column' }}>
      {detailLoading ? (
        <ImportDetailSkeleton />
      ) : detail ? (
        <>
          <AttendanceImportSummary detail={detail} />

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
