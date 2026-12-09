import type { IColumn } from 'src/components/customizabaleTable/types';

import { LoadingButton } from '@mui/lab';
import { Add } from '@mui/icons-material';
import React, { useMemo, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { shikshaMitraToast } from 'src/components/toast';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import { financePermissions } from 'src/constants/finance-menu';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Alert, Box, Button, Chip, Stack, Switch, Typography } from '@mui/material';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import {
  useGetFeeHeadByIdQuery,
  usePatchFeeHeadMutation,
} from 'src/redux/feeHeadManage/feeHeadManageApi';

import { FinanceArchiveMessage } from 'src/screens/finance/components/FinanceArchiveMessage';
import { FINANCE_ARCHIVE_AUDIT_NOTE } from 'src/screens/finance/components/finance-archive';
import { useFinancePermissions } from '../../../hooks/useFinancePermissions';

import type { IFeeHead, IFeeHeadTableProps } from './type';

const FeeHeadTable: React.FC<IFeeHeadTableProps> = ({
  data,
  isLoading,
  onAddFeeHead,
  setEditData,
  onEdit,
  onDelete,
  totalCount,
  onServerPagination,
  onServerSearch,
  filters,
  onServerFilter,
  page,
  rowsPerPage,
}) => {
  const access = useFinancePermissions(financePermissions.fees.settings.feeHead);
  const [patchFeeHead, { isLoading: isStatusLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePatchFeeHeadMutation,
  });

  const statusConfirm = useBoolean();
  const [statusData, setStatusData] = useState<null | IFeeHead>(null);
  const dependencyCheck = useGetFeeHeadByIdQuery(statusData?.id ?? '', {
    skip: !statusConfirm.value || !statusData?.isActive,
    refetchOnMountOrArgChange: true,
  });
  const dependencies = dependencyCheck.currentData?.dependencies;
  const blocked = dependencies?.isBlocked || dependencyCheck.currentData?.isUsedInDownstream;

  const handleOpenStatusConfirm = (row: IFeeHead) => {
    if (!access.canAdd) return;
    setStatusData(row);
    statusConfirm.onTrue();
  };

  const nextStatus = statusData ? !statusData.isActive : false;

  const columns: IColumn[] = useMemo(
    () => [
      {
        stickyPosition: 'left',
        id: 'name',
        isFilter: true,
        label: 'Name',
        filterType: 'string' as const,
        align: 'left',
        sticky: true,
        render: (value) => (
          <Typography variant="caption" fontSize="13px">
            {value}
          </Typography>
        ),
      },
      {
        id: 'feeCategoryName',
        isFilter: true,
        label: 'Fee Category',
        filterType: 'string' as const,
        align: 'left',
      },
      {
        id: 'incomeCategoryName',
        isFilter: true,
        label: 'Income Category',
        filterType: 'string' as const,
        align: 'left',
        render: (value, row) => (
          <Stack spacing={0.25}>
            <Typography variant="caption" fontSize="13px">
              {value || '-'}
            </Typography>
          </Stack>
        ),
      },
      {
        id: 'description',
        isFilter: true,
        label: 'Description',
        filterType: 'string' as const,
        align: 'left',
        render: (value) => (
          <Typography
            variant="caption"
            fontSize="13px"
            sx={{
              maxWidth: 300,
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
              overflow: 'hidden',
            }}
          >
            {value || '-'}
          </Typography>
        ),
      },
      {
        stickyPosition: 'right',
        id: 'isActive',
        isFilter: true,
        label: 'Status',
        filterType: 'enum' as const,
        enumOptions: [
          { label: 'Active', value: 1 },
          { label: 'Archived', value: 0 },
        ],
        minWidth: 140,
        sticky: true,
        render(value, row) {
          const head = row as IFeeHead;
          return (
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip
                size="small"
                label={head.isActive ? 'Active' : 'Archived'}
                color={head.isActive ? 'success' : 'default'}
                variant="soft"
              />
              <Switch
                disabled={!access.canAdd}
                size="small"
                checked={head.isActive || false}
                title={head.isActive ? 'Archive' : 'Restore'}
                slotProps={{
                  input: { 'aria-label': `${head.isActive ? 'Archive' : 'Restore'} ${head.name}` },
                }}
                onClick={(event) => event.stopPropagation()}
                onChange={() => handleOpenStatusConfirm(head)}
              />
            </Stack>
          );
        },
      },
      {
        stickyPosition: 'right',
        excludeFromExport: true,
        id: 'action',
        label: 'Action',
        minWidth: 60,
        align: 'left',
        isSort: false,
        sticky: true,
        isFilter: false,
        render(value, row) {
          return (
            <AdaptiveThreeDotsActions
              directActionLimit={3}
              actions={[
                {
                  id: 'edit',
                  label: 'Edit',
                  disabled: !access.canAdd,
                  icon: 'solar:pen-bold',
                  onClick: () => {
                    onEdit(row as IFeeHead);
                  },
                },
                {
                  id: 'delete',
                  label: 'Delete',
                  icon: 'solar:trash-bin-trash-bold',
                  onClick: () => {
                    onDelete(row as IFeeHead);
                  },
                  disabled: !access.canDelete,
                  tooltip: row?.isUsedInDownstream
                    ? 'This fee head is in use and cannot be deleted.'
                    : undefined,
                  color: 'error.main',
                },
              ]}
              placement="right-top"
            />
          );
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [access.canAdd, access.canDelete, onEdit, onDelete]
  );

  return (
    <>
      <CustomizableTable
        tableId="fee-head-data-table"
        isLoading={isLoading}
        noDataText="No fee heads found."
        emptyAction={
          access.canAdd ? (
            <Button
              size="small"
              startIcon={<Add />}
              variant="contained"
              sx={{ px: '32px' }}
              onClick={() => {
                setEditData(null);
                onAddFeeHead.onTrue();
              }}
            >
              Fee Head
            </Button>
          ) : undefined
        }
        columns={columns}
        data={data || []}
        serverSideFilter
        filters={filters}
        onServerFilter={onServerFilter}
        page={page}
        rowsPerPage={rowsPerPage}
        serverSidePagination
        serverSideSearch
        totalCount={totalCount}
        onServerPagination={onServerPagination}
        onServerSearch={onServerSearch}
        searchFieldProps={{ placeholder: 'Search' }}
      />
      <FinanceImpactDialog
        open={statusConfirm.value}
        icon={nextStatus ? 'info' : 'warning'}
        disableCancel={isStatusLoading}
        disableEscapeKeyDown={isStatusLoading}
        disableBackdropClick={isStatusLoading}
        onClose={() => {
          if (isStatusLoading) return;
          statusConfirm.onFalse();
          setStatusData(null);
        }}
        title={nextStatus ? 'Restore Fee Head?' : 'Archive Fee Head?'}
        content={
          <Stack spacing={2}>
            {nextStatus ? (
              <Typography variant="body2">
                Restore <strong>{statusData?.name}</strong>?
              </Typography>
            ) : (
              <FinanceArchiveMessage
                name={statusData?.name}
                blocker={blocked ? 'Remove or reassign active references first.' : undefined}
              />
            )}
            {!nextStatus && dependencyCheck.isError && (
              <Alert
                severity="error"
                action={
                  <Button size="small" onClick={() => dependencyCheck.refetch()}>
                    Retry
                  </Button>
                }
              >
                Could not verify dependencies. Retry before archiving.
              </Alert>
            )}
          </Stack>
        }
        action={
          <LoadingButton
            startIcon={<Iconify icon={nextStatus ? 'mdi:archive-arrow-up-outline' : 'mdi:archive-outline'} />}
            loading={isStatusLoading}
            aria-busy={!nextStatus && dependencyCheck.isFetching}
            variant="contained"
            color={nextStatus ? 'primary' : 'warning'}
            size="small"
            disabled={
              !access.canAdd ||
              (!nextStatus &&
                (dependencyCheck.isFetching ||
                  dependencyCheck.isError ||
                  !dependencyCheck.currentData ||
                  Boolean(blocked)))
            }
            onClick={async () => {
              if (!access.canAdd || !statusData) return;
              try {
                await patchFeeHead({
                  feeHeadId: statusData.id,
                  body: {
                    isActive: nextStatus,
                    deactivationReason: nextStatus ? null : FINANCE_ARCHIVE_AUDIT_NOTE,
                  },
                }).unwrap();
                shikshaMitraToast.success({
                  message: `Fee Head ${nextStatus ? 'restored' : 'archived'} successfully`,
                });
                statusConfirm.onFalse();
                setStatusData(null);
              } catch {
                // Keep dialog open on error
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

export default FeeHeadTable;
