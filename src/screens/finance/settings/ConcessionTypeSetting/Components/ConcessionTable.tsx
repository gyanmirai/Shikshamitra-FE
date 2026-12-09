import type { IColumn } from 'src/components/customizabaleTable/types';

import { LoadingButton } from '@mui/lab';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import React, { useMemo, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { FinanceLifecycleImpact } from '../../components/FinanceLifecycleImpact';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Stack, Button, TextField, Typography } from '@mui/material';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { usePatchConcessionTypeStatusMutation } from 'src/redux/finance/concessionType';

import { ConcessionTypeRequestUsage } from './ConcessionTypeRequestUsage';

import type { IConcessionTypeForm, IConcessionTableProps } from '../type';

function TruncatedText({ value, width = 240 }: { value: unknown; width?: number }) {
  const text = typeof value === 'string' && value ? value : '-';
  return (
    <CustomTooltip title={text === '-' ? '' : text}>
      <Typography
        variant="body2"
        noWrap
        tabIndex={text === '-' ? undefined : 0}
        sx={{ maxWidth: width, minWidth: 0 }}
      >
        {text}
      </Typography>
    </CustomTooltip>
  );
}

const ConcessionTypeTable: React.FC<IConcessionTableProps> = ({
  canView,
  canAdd = false,
  canEdit,
  canChangeStatus,
  canDelete,
  data,
  isLoading,
  addConcessionType,
  setEditData,
  onEdit,
  onDelete,
  onView,
  onVersionHistory,
  totalCount,
  page,
  rowsPerPage,
  searchTerm,
  onServerPagination,
  onServerSearch,
  filters,
  onServerFilter,
}) => {
  const [patchConcessionTypeStatus, { isLoading: isStatusLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePatchConcessionTypeStatusMutation,
  });

  const statusConfirm = useBoolean();
  const [statusData, setStatusData] = useState<null | IConcessionTypeForm>(null);
  const [deactivationReason, setDeactivationReason] = useState('');

  const handleOpenStatusConfirm = (row: IConcessionTypeForm) => {
    setStatusData(row);
    setDeactivationReason('');
    statusConfirm.onTrue();
  };

  const nextStatus = statusData ? !statusData.isActive : false;
  const openRequests = statusData?.openRequestCount ?? 0;
  const archiveBlocker = !nextStatus && openRequests > 0
    ? 'Resolve or reassign the draft and pending concession requests in Fees > Concessions before archiving.'
    : undefined;

  const tableData = useMemo(
    () =>
      (data || []).map((row: any) => ({
        ...row,
      })),
    [data]
  );

  const columns: IColumn[] = useMemo(
    () => [
      {
        id: 'name',
        isFilter: true,
        label: 'Name',
        filterType: 'string' as const,
        align: 'left',
        width: 180,
        minWidth: 160,
        maxWidth: 220,
        rowHeader: true,
        render: (value) => <TruncatedText value={value} width={188} />,
        sticky: true,
        stickyPosition: 'left',
      },
      {
        id: 'description',
        isFilter: true,
        label: 'Description',
        filterType: 'string' as const,
        align: 'left',
        width: 180,
        minWidth: 150,
        maxWidth: 240,
        cellSx: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
        render: (value) => <TruncatedText value={value} width={208} />,
      },
      {
        id: 'documents',
        isFilter: true,
        label: 'Documents',
        filterType: 'string' as const,
        align: 'left',
        width: 180,
        minWidth: 150,
        maxWidth: 220,
        cellSx: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
        render: (value) => (
          <TruncatedText
            value={Array.isArray(value) ? value.map((doc: any) => doc.documentName).join(', ') : ''}
            width={188}
          />
        ),
        exportValue: (value) =>
          Array.isArray(value) ? value.map((doc: any) => doc.documentName).join(', ') : '',
      },
      {
        id: 'deactivationReason',
        isFilter: true,
        label: 'Deactivation Reason',
        filterType: 'string' as const,
        align: 'left',
        width: 200,
        minWidth: 180,
        maxWidth: 220,
        render: (value) => <TruncatedText value={value} width={200} />,
      },
      {
        id: 'isActive',
        filterType: 'enum' as const,
        isFilter: true,
        enumOptions: [
          { label: 'Active', value: 1 },
          { label: 'Archived', value: 0 },
        ],
        label: 'Status',
        width: 110,
        minWidth: 110,
        maxWidth: 110,
        align: 'center',
        headerAlign: 'center',
        sticky: true,
        stickyPosition: 'right',
        render(value, row) {
          const concession = row as IConcessionTypeForm;
          return (
            <Label color={concession.isActive ? 'success' : 'default'}>
              {concession.isActive ? 'Active' : 'Archived'}
            </Label>
          );
        },
      },
      {
        id: 'actions',
        label: 'Actions',
        align: 'center',
        headerAlign: 'center',
        isSort: false,
        isFilter: false,
        sticky: true,
        width: 120,
        minWidth: 120,
        maxWidth: 120,
        stickyPosition: 'right',
        excludeFromExport: true,
        render: (value, row) => {
          const concessionType = row as IConcessionTypeForm;
          return (
            <AdaptiveThreeDotsActions
              directActionLimit={2}
              sx={{ justifyContent: 'center', flexWrap: 'nowrap' }}
              moreLabel={`More actions for ${concessionType.name}`}
              actions={[
                ...(canEdit && concessionType.isActive
                  ? [
                      {
                        id: 'edit',
                        label: `Edit ${concessionType.name}`,
                        icon: GlobalIcons.edit,
                        onClick: () => onEdit?.(concessionType),
                      },
                    ]
                  : []),
                ...(canDelete && !concessionType.isActive
                  ? [
                      {
                        id: 'delete',
                        label: `Delete ${concessionType.name}`,
                        icon: GlobalIcons.delete,
                        color: 'error.main',

                        tooltip: canDeleteConcessionType(concessionType)
                          ? `Delete ${concessionType.name}`
                          : 'This concession type is in use and cannot be deleted.',
                        onClick: () => onDelete?.(concessionType),
                      },
                    ]
                  : []),
                ...(canView
                  ? [
                      {
                        id: 'history',
                        label: 'Version History',
                        icon: 'mdi:timeline-clock-outline',
                        onClick: () => onVersionHistory?.(concessionType),
                      },
                    ]
                  : []),
                ...(canChangeStatus
                  ? [
                      {
                        id: 'status',
                        label: concessionType.isActive ? 'Archive' : 'Restore',
                        icon: concessionType.isActive
                          ? 'mdi:archive-outline'
                          : 'mdi:archive-arrow-up-outline',
                        onClick: () => handleOpenStatusConfirm(concessionType),
                      },
                    ]
                  : []),
              ]}
            />
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canChangeStatus, canDelete, canEdit, canView, onDelete, onEdit, onVersionHistory, onView]
  );

  return (
    <>
      <CustomizableTable
        getRowAction={(row) =>
          canView && onView
            ? {
                label: `Open ${row.name || 'record'}`,
                onClick: () => {
                  onView?.(row as IConcessionTypeForm);
                },
              }
            : undefined
        }
        tableId="concession-table"
        tableTitle="Concession Types"
        wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' } }}
        tableContainerProps={{ sx: { height: 1 } }}
        isLoading={isLoading}
        noDataText="No concession types found."
        emptyAction={
          canAdd ? (
            <Button
              size="small"
              color="inherit"
              variant="contained"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              onClick={() => {
                setEditData(null);
                addConcessionType.onTrue();
              }}
            >
              Concession Type
            </Button>
          ) : undefined
        }
        columns={columns}
        data={tableData || []}
        serverSideFilter
        filters={filters}
        onServerFilter={onServerFilter}
        serverSidePagination
        serverSideSearch
        totalCount={totalCount}
        page={page}
        rowsPerPage={rowsPerPage}
        searchTerm={searchTerm}
        onServerPagination={onServerPagination}
        onServerSearch={onServerSearch}
        searchFieldProps={{ placeholder: 'Search' }}
      />
      <FinanceImpactDialog
        open={statusConfirm.value}
        icon={nextStatus ? 'info' : 'warning'}
        disableCancel={isStatusLoading}
        disableEscapeKeyDown={isStatusLoading}
        disableBackdropClick={!nextStatus || isStatusLoading}
        onClose={() => {
          if (isStatusLoading) return;
          statusConfirm.onFalse();
          setStatusData(null);
          setDeactivationReason('');
        }}
        cancelText={archiveBlocker ? 'Close' : 'Cancel'}
        title={nextStatus ? 'Restore Concession Type' : 'Archive Concession Type?'}
        content={
          <Stack spacing={2}>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {nextStatus && 'Restore '}
              <strong>{statusData?.name}</strong>
              {nextStatus
                ? '?'
                : ' will be unavailable for new concession requests until restored. Existing requests will keep this type.'}
            </Typography>
            {!nextStatus && (
              <FinanceLifecycleImpact
                blocker={archiveBlocker}
              />
            )}
            {statusConfirm.value && !nextStatus && statusData?.id &&
              (openRequests > 0 || statusData.isUsedInDownstream) && (
              <ConcessionTypeRequestUsage
                key={statusData.id}
                concessionTypeId={statusData.id}
              />
            )}
            {!nextStatus && !archiveBlocker && (
              <TextField
                fullWidth
                multiline
                minRows={2}
                size="small"
                label="Archive reason"
                required
                value={deactivationReason}
                onChange={(event) => setDeactivationReason(event.target.value)}
              />
            )}
          </Stack>
        }
        action={
          archiveBlocker ? null : <LoadingButton
            type="button"
            startIcon={<Iconify icon={nextStatus ? 'mdi:restore' : 'mdi:archive-outline'} />}
            loading={isStatusLoading}
            variant="contained"
            color={nextStatus ? 'primary' : 'inherit'}
            size="small"
            disabled={!nextStatus && !deactivationReason.trim()}
            onClick={async () => {
              if (!statusData || archiveBlocker || isStatusLoading) return;
              try {
                await patchConcessionTypeStatus({
                  id: statusData.id,
                  body: {
                    isActive: nextStatus,
                    deactivationReason: nextStatus ? null : deactivationReason.trim(),
                    concurrencyStamp: statusData.concurrencyStamp,
                  },
                }).unwrap();
                shikshaMitraToast.success({
                  message: `Concession Type ${nextStatus ? 'restored' : 'archived'} successfully`,
                });
                statusConfirm.onFalse();
                setStatusData(null);
                setDeactivationReason('');
              } catch (error) {
                // Keep the dialog open so the user can correct the reason or refresh
                // after a concurrency/status conflict.
                const parsed = parseApiProblemDetail(error);
                shikshaMitraToast.error({
                  message: parsed.detail || 'Unable to change concession type status.',
                });
              }
            }}
          >
            {nextStatus ? 'Restore' : 'Archive'}
          </LoadingButton>
        }
      />
    </>
  );
};

export default ConcessionTypeTable;

export const canDeleteConcessionType = (concessionType: IConcessionTypeForm) =>
  concessionType.isActive === false &&
  (concessionType.canDelete ?? !concessionType.isUsedInDownstream);
