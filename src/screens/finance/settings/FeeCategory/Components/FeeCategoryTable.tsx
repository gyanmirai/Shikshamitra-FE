import type { RootState, AppDispatch } from 'src/redux/store';
import type { IColumn, IParams } from 'src/components/customizabaleTable/types';

import React, { useState } from 'react';
import { LoadingButton } from '@mui/lab';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useLocalStorage } from 'src/hooks/use-local-storage';
import { Scrollbar } from 'src/components/scrollbar';
import { useDispatch, useSelector } from 'react-redux';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import { financePermissions } from 'src/constants/finance-menu';
import { FinanceSettingDeleteDialog } from 'src/screens/finance/settings/components/FinanceSettingDeleteDialog';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { exportTable } from 'src/components/customizabaleTable/table-export';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import FinancePolicyDrawerHeader from 'src/screens/finance/policies/components/FinancePolicyDrawerHeader';
import { usePatchFeeHeadMutation } from 'src/redux/feeHeadManage/feeHeadManageApi';
import { TableExportContext } from 'src/components/customizabaleTable/export-context';
import {
  Box,
  Chip,
  Stack,
  Alert,
  Button,
  Drawer,
  Switch,
  Skeleton,
  TextField,
  Typography,
} from '@mui/material';
import {
  feeCategoryApi,
  useGetFeeCategoriesQuery,
  useGetFeeCategoryByIdQuery,
  useDeleteFeeCategoryMutation,
  usePatchFeeCategoryStatusMutation,
} from 'src/redux/feeCategory/feeCategoryApi';

import FeeHeadDependencies from '../../components/FeeHeadDependencies';
import { getFinanceSettingErrorMessage } from '../../components/finance-setting-error';
import { feeHeadUsage, usageCount, FinanceLifecycleImpact } from '../../components/FinanceLifecycleImpact';

import { collectFeeCategoryExportRows } from './fee-category-export';

import type { FinanceImpactUsage } from '../../components/FinanceLifecycleImpact';
import type { IFeeCategory, IFeeCategoryTableProps } from './type';

const feeCategoryPageSizes = [10, 25, 50, 100];
const defaultColumnVisibility: IParams['columnVisibility'] = {};

const getMappedFeeHeadCount = (category: IFeeCategory) =>
  category.totalFeeHeads ?? category.feeHeads?.length ?? 0;

const getCategoryUsage = (category: IFeeCategory | null) =>
  (category?.feeHeads ?? []).flatMap<FinanceImpactUsage>((head) => {
    const details = feeHeadUsage(head.dependencies);
    if (details.length) return [{ label: head.name, details }];
    return head.isUsedInDownstream ? [{ label: head.name, description: 'Fee setup or assignments' }] : [];
  });

const isCategoryUsed = (category: IFeeCategory | null, usages: readonly FinanceImpactUsage[]) =>
  Boolean(category?.isUsedInDownstream || usages.length);

const dependencyMessage =
  'Remove or reassign these references in Fee Structure or Structure Assignment. Keep saved financial records.';

const FeeCategoryTable: React.FC<IFeeCategoryTableProps> = ({
  onAddFeeCategory,
  setEditData,
  onView,
}) => {
  const dispatch = useDispatch<AppDispatch>();
  const exportContext = React.useContext(TableExportContext);
  const columnPreferences = useLocalStorage(
    'finance-fee-category-column-visibility',
    defaultColumnVisibility
  );
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canView = hasGrantedPermission(
    permissions,
    financePermissions.fees.settings.feeCategoryActions.view
  );
  const canAdd = hasGrantedPermission(
    permissions,
    financePermissions.fees.settings.feeCategoryActions.add
  );
  const canDelete = hasGrantedPermission(
    permissions,
    financePermissions.fees.settings.feeCategoryActions.delete
  );

  const [queryParams, setQueryParams] = React.useState({ page: 1, pageSize: 10, search: '' });
  const [filters, setFilters] = React.useState<IParams['filters']>([]);
  const [sorts, setSorts] = React.useState<IParams['sorts']>([]);
  const tableFilters = filters.length
    ? JSON.stringify(
      filters.map(({ column, type, value }) => ({
        column,
        type,
        value:
          column === 'totalFeeHeads'
            ? type === 'between'
              ? { min: Number(value.min), max: Number(value.max) }
              : Number(value)
            : value,
      }))
    )
    : undefined;
  const categoryQueryArgs = {
    academicYearId: currentYear?.id,
    ...queryParams,
    filters: tableFilters,
    sortBy: sorts[0]?.column,
    sortDirection: sorts[0]?.direction,
  };

  // Custom hook to fetch fee category data
  const {
    currentData: feeCategoryData,
    refetch,
    isLoading: isFeeCategoryLoading,
    isFetching: isFeeCategoryFetching,
    isError: isFeeCategoryError,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetFeeCategoriesQuery,
    params: categoryQueryArgs,
    options: { skip: !currentYear?.id },
    popupConfig: { error: false },
  });

  React.useEffect(() => {
    if (!feeCategoryData) return;
    const lastPage = Math.max(1, Math.ceil(feeCategoryData.totalCount / queryParams.pageSize));
    if (queryParams.page > lastPage) {
      setQueryParams((previous) => ({ ...previous, page: lastPage }));
    }
  }, [feeCategoryData, queryParams.page, queryParams.pageSize]);

  const [deleteFeeCategory] = useDeleteFeeCategoryMutation();

  const [patchFeeCategoryStatus, { isLoading: isStatusLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePatchFeeCategoryStatusMutation,
  });

  const [patchFeeHeadStatus, { isLoading: isFeeHeadStatusLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePatchFeeHeadMutation,
  });

  const deleteFeeCategoryDialog = useBoolean();
  const statusConfirm = useBoolean();
  const [selectedFeeCategory, setSelectedFeeCategory] = React.useState<IFeeCategory | null>(null);
  const [feeHeadsCategoryId, setFeeHeadsCategoryId] = useState<string | null>(null);
  const [statusData, setStatusData] = useState<null | IFeeCategory>(null);
  const [deactivationReason, setDeactivationReason] = useState('');
  const [statusError, setStatusError] = useState('');

  const feeHeadStatusConfirm = useBoolean();
  const [feeHeadStatusData, setFeeHeadStatusData] = useState<any | null>(null);
  const [feeHeadDeactivationReason, setFeeHeadDeactivationReason] = useState('');
  const headDependencyCheck = useGetFeeCategoryByIdQuery(feeHeadsCategoryId ?? '', {
    skip: !feeHeadStatusConfirm.value || !feeHeadStatusData?.isActive,
    refetchOnMountOrArgChange: true,
  });
  const currentHead = headDependencyCheck.currentData?.feeHeads.find(
    (head) => head.id === feeHeadStatusData?.id
  );
  const headBlocked = currentHead?.isUsedInDownstream || currentHead?.dependencies?.isBlocked;
  const {
    currentData: feeHeadsCategory,
    isFetching: isFeeHeadsLoading,
    isError: isFeeHeadsError,
    refetch: refetchFeeHeads,
  } = useGetFeeCategoryByIdQuery(feeHeadsCategoryId ?? '', { skip: !feeHeadsCategoryId });

  const handleOpenStatusConfirm = (row: IFeeCategory) => {
    setStatusData(row);
    setDeactivationReason('');
    setStatusError('');
    statusConfirm.onTrue();
  };

  const nextStatus = statusData ? !statusData.isActive : false;
  const archiveUsage = getCategoryUsage(statusData);
  const deletionUsage = getCategoryUsage(selectedFeeCategory);
  const archiveBlocked = !nextStatus && isCategoryUsed(statusData, archiveUsage);
  const deletionBlocked = isCategoryUsed(selectedFeeCategory, deletionUsage);
  const mappedHeads = usageCount(selectedFeeCategory ? getMappedFeeHeadCount(selectedFeeCategory) : 0, 'mapped fee head');

  const handleOpenFeeHeadStatusConfirm = (row: any) => {
    if (!feeHeadsCategory?.isActive) return;
    setFeeHeadStatusData(row);
    setFeeHeadDeactivationReason('');
    feeHeadStatusConfirm.onTrue();
  };

  const nextFeeHeadStatus = feeHeadStatusData ? !feeHeadStatusData.isActive : false;
  const hasCriteria = Boolean(queryParams.search.trim() || filters.length);
  const hasNoMatches = !isFeeCategoryFetching && feeCategoryData?.totalCount === 0 && hasCriteria;

  const renderFeeHeadsTable = (category: IFeeCategory) => {
    const heads = category.feeHeads || [];

    const feeHeadColumns: IColumn[] = [
      {
        id: 'name',
        label: 'Fee head',
        align: 'left',
        minWidth: 180,
        filterType: 'string',
        render: (value, row: any) => (
          <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
            {row.name || '—'}
          </Typography>
        ),
      },
      {
        id: 'description',
        label: 'Description',
        align: 'left',
        minWidth: 150,
        filterType: 'string',
        render: (value) => (
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            {value || '—'}
          </Typography>
        ),
      },
      {
        id: 'incomeCategoryName',
        label: 'Income category',
        align: 'left',
        minWidth: 180,
        filterType: 'string',
        render: (value) => (
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            {value || '—'}
          </Typography>
        ),
      },
      {
        id: 'isConcessionApplied',
        label: 'Concessions',
        align: 'left',
        minWidth: 110,
        filterType: 'enum',
        enumOptions: [
          { label: 'Yes', value: 'true' },
          { label: 'No', value: 'false' },
        ],
        render: (value) => (
          <Chip
            size="small"
            label={value ? 'Yes' : 'No'}
            color={value ? 'success' : 'default'}
            variant="soft"
          />
        ),
      },
      {
        id: 'isActive',
        label: 'Status',
        align: 'left',
        minWidth: 100,
        sticky: true,
        stickyPosition: 'right',
        filterType: 'enum',
        enumOptions: [
          { label: 'Active', value: 'true' },
          { label: 'Inactive', value: 'false' },
        ],
        render: (value, row: any) => (
          <Chip
            size="small"
            label={row.isActive ? 'Active' : 'Inactive'}
            color={row.isActive ? 'success' : 'default'}
            variant="soft"
          />
        ),
      },
    ];

    if (canAdd)
      feeHeadColumns.push({
        excludeFromExport: true,
        id: 'action',
        label: 'Change status',
        align: 'left',
        minWidth: 120,
        sticky: true,
        stickyPosition: 'right',
        isSort: false,
        isFilter: false,
        render: (value, row: any) => (
          <CustomTooltip
            title={!category.isActive ? 'Restore the category to change fee head status' : ''}
          >
            <span>
              <Switch
                size="small"
                checked={row.isActive || false}
                disabled={!category.isActive}
                slotProps={{
                  input: {
                    'aria-label': `${row.isActive ? 'Deactivate' : 'Activate'} ${row.name}`,
                  },
                }}
                onClick={(event) => event.stopPropagation()}
                onChange={() => handleOpenFeeHeadStatusConfirm(row)}
              />
            </span>
          </CustomTooltip>
        ),
      });

    return (
      <Box sx={{ p: { xs: 1.5, sm: 2 } }}>
        <CustomizableTable
          tableId={`fee-category-heads-table-${category.id}`}
          tableTitle={`Fee heads mapped to ${category.name}`}
          exportLabel="Export fee heads"
          variant="embedded"
          columns={feeHeadColumns}
          data={heads}
          isLoading={false}
          searchFieldProps={{ placeholder: 'Search' }}
          noDataText="No fee heads are mapped to this category."
          tableContainerProps={{
            sx: {
              maxHeight: 'none',
              overflow: 'visible',
            },
          }}
        />
      </Box>
    );
  };

  const columns: IColumn[] = [
    {
      id: 'name',
      label: 'Category name',
      align: 'left',
      sticky: true,
      minWidth: 240,
      filterType: 'string',
      render: (value) => (
        <Typography variant="caption" fontSize="13px">
          {value}
        </Typography>
      ),
    },
    {
      cellSx: { textAlign: 'left' as const },
      id: 'totalFeeHeads',
      label: 'Mapped fee heads',
      align: 'left',
      filterType: 'number',
      exportValue: (_value, row) => getMappedFeeHeadCount(row as IFeeCategory),
      render: (_value, row) => (
        <Typography variant="caption" fontSize="13px">
          {getMappedFeeHeadCount(row as IFeeCategory)}
        </Typography>
      ),
    },
    {
      id: 'description',
      label: 'Description',
      align: 'left',
      width: 200,
      minWidth: 180,
      maxWidth: 200,
      filterType: 'string',
      render: (value) => (
        <CustomTooltip title={value || ''}>
          <Typography
            variant="caption"
            fontSize="13px"
            sx={{
              display: 'block',
              maxWidth: '100%',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
              overflow: 'hidden',
            }}
          >
            {value || '—'}
          </Typography>
        </CustomTooltip>
      ),
    },
    {
      id: 'isActive',
      label: 'Status',
      minWidth: 140,
      sticky: true,
      stickyPosition: 'right',
      filterType: 'enum',
      enumOptions: [
        { label: 'Active', value: 'true' },
        { label: 'Archived', value: 'false' },
      ],
      isSort: false,
      render(value, row) {
        const category = row as IFeeCategory;
        return (
          <Chip
            size="small"
            label={category.isActive ? 'Active' : 'Archived'}
            color={category.isActive ? 'success' : 'default'}
            variant="soft"
          />
        );
      },
    },
    {
      align: 'left',
      stickyPosition: 'right',
      excludeFromExport: true,
      id: 'action',
      label: 'Actions',
      minWidth: 176,
      isSort: false,
      sticky: true,
      isFilter: false,
      render(value, row) {
        return (
          <AdaptiveThreeDotsActions
            placement="right-top"
            sx={{ justifyContent: 'flex-start' }}
            directActionLimit={3}
            moreLabel={`More actions for ${(row as IFeeCategory).name}`}
            actions={[
              ...(canAdd && row.isActive
                ? [
                  {
                    id: 'edit',
                    label: 'Edit',
                    icon: GlobalIcons.edit,
                    onClick: () => {
                      setEditData(row as IFeeCategory);
                      onAddFeeCategory.onTrue();
                    },
                  },
                ]
                : []),
              ...(canDelete && row.isActive
                ? [
                  {
                    id: 'delete',
                    label: 'Delete',
                    icon: GlobalIcons.delete,
                    color: 'error.main',
                    tooltip: row?.isUsedInDownstream
                      ? 'Review what uses this category before deleting it.'
                      : undefined,
                    onClick: () => {
                      setSelectedFeeCategory(row as IFeeCategory);
                      deleteFeeCategoryDialog.onTrue();
                    },
                  },
                ]
                : []),
              ...(canAdd
                ? [
                  {
                    id: 'status',
                    label: row.isActive ? 'Archive' : 'Restore',
                    icon: row.isActive ? 'mdi:archive-outline' : 'mdi:archive-arrow-up-outline',
                     disabled: isStatusLoading,
                    onClick: () => handleOpenStatusConfirm(row as IFeeCategory),
                  },
                ]
                : []),
            ]}
          />
        );
      },
    },
  ];

  return (
    <Box sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <CustomizableTable
        tableId="fee-category-data-table"
        tableTitle="Fee categories"
        exportLabel="Export"
        exportFormats={['excel', 'csv', 'pdf']}
        exportScope="all"
        columnVisibility={columnPreferences.state}
        onColumnVisibilityChange={columnPreferences.setState}
        onExport={async ({
          signal = new AbortController().signal,
          format,
          columns: exportColumns,
        }) => {
          const rows = await collectFeeCategoryExportRows(async (page) => {
            const request = dispatch(
              feeCategoryApi.endpoints.getFeeCategories.initiate(
                { ...categoryQueryArgs, page, pageSize: 100 },
                { subscribe: false, forceRefetch: true }
              )
            );
            const abortRequest = () => request.abort();
            signal.addEventListener('abort', abortRequest, { once: true });
            try {
              return await request.unwrap();
            } finally {
              signal.removeEventListener('abort', abortRequest);
              request.unsubscribe();
            }
          }, signal);
          signal.throwIfAborted();
          await exportTable({
            format,
            columns: exportColumns,
            columnVisibility: Object.fromEntries(exportColumns.map((column) => [column.id, true])),
            rows,
            tableTitle: 'Fee categories',
            context: [
              ...exportContext,
              queryParams.search ? `Search: ${queryParams.search}` : '',
              ...filters.map(
                (filter) => `${filter.column}: ${filter.type} ${JSON.stringify(filter.value)}`
              ),
              ...sorts.map((sort) => `${sort.column}: ${sort.direction}`),
            ].filter(Boolean),
          });
        }}
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
        isLoading={isFeeCategoryLoading || isFeeCategoryFetching}
        errorContent={
          isFeeCategoryError ? (
            <Alert severity="error" action={<Button onClick={() => refetch()}>Retry</Button>}>
              Fee categories could not be loaded.
            </Alert>
          ) : hasNoMatches ? (
            <Stack alignItems="center" spacing={1.5}>
              <Typography variant="subtitle2">
                No fee categories match{' '}
                {queryParams.search.trim() && filters.length
                  ? 'the search and selected filters'
                  : queryParams.search.trim()
                    ? `“${queryParams.search.trim()}”`
                    : 'the selected filters'}
                .
              </Typography>
              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  setFilters([]);
                  setQueryParams((prev) => ({ ...prev, search: '', page: 1 }));
                }}
              >
                {queryParams.search.trim() && filters.length
                  ? 'Clear search and filters'
                  : queryParams.search.trim()
                    ? 'Clear search'
                    : 'Clear filters'}
              </Button>
            </Stack>
          ) : undefined
        }
        noDataText={
          currentYear?.id
            ? 'No fee categories have been added yet.'
            : 'Select an academic year to view fee categories.'
        }
        emptyAction={
          currentYear?.id && canAdd ? (
            <Button
              variant="contained"
              size="small"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              aria-label="Add Fee Category"
              onClick={() => {
                setEditData(null);
                onAddFeeCategory.onTrue();
              }}
            >
              Fee Category
            </Button>
          ) : undefined
        }
        columns={columns}
        data={feeCategoryData?.items || []}
        handleRowClick={
          canView
            ? (row) => (onView ? onView(row as IFeeCategory) : setFeeHeadsCategoryId(row.id))
            : undefined
        }
        rowProps={(row) =>
          canView
            ? {
              tabIndex: 0,
              'aria-label': `View fee category ${row.name}`,
              onKeyDown: (event) => {
                if (
                  event.target === event.currentTarget &&
                  (event.key === 'Enter' || event.key === ' ')
                ) {
                  event.preventDefault();
                  if (onView) onView(row as IFeeCategory);
                  else setFeeHeadsCategoryId(row.id);
                }
              },
              sx: {
                cursor: 'pointer',
                '&:focus-visible': {
                  outline: '2px solid',
                  outlineColor: 'primary.main',
                  outlineOffset: -2,
                },
              },
            }
            : {}
        }
        serverSidePagination
        rowsPerPageOptions={feeCategoryPageSizes}
        maxServerRowsPerPage={100}
        serverSideSearch
        serverSideFilter
        serverSideSort
        serverSideSortMode="single"
        page={queryParams.page - 1}
        rowsPerPage={queryParams.pageSize}
        searchTerm={queryParams.search}
        filters={filters}
        sorts={sorts}
        totalCount={feeCategoryData?.totalCount}
        onServerPagination={(page, rowsPerPage) => {
          setQueryParams((prev) => ({ ...prev, page, pageSize: rowsPerPage }));
        }}
        onServerSearch={(search) => {
          setQueryParams((prev) => ({ ...prev, search, page: 1 }));
        }}
        onServerFilter={(nextFilters) => {
          setFilters(nextFilters);
          setQueryParams((prev) => ({ ...prev, page: 1 }));
        }}
        onServerSort={(_, nextSorts) => {
          setSorts(nextSorts);
          setQueryParams((prev) => ({ ...prev, page: 1 }));
        }}
        searchFieldProps={{ placeholder: 'Search' }}
      />

      <Drawer
        anchor="right"
        open={Boolean(feeHeadsCategoryId)}
        onClose={() => setFeeHeadsCategoryId(null)}
        PaperProps={{ sx: { width: { xs: '100%', md: 980 }, maxWidth: '100%' } }}
      >
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            overflowWrap: 'anywhere',
          }}
        >
          <FinancePolicyDrawerHeader
            helpText="Fee heads mapped to this category, including their income category, concession setting, and status."
            title={feeHeadsCategory?.name ?? 'Fee heads'}
            titleId="fee-category-fee-heads-title"
            onClose={() => setFeeHeadsCategoryId(null)}
          />
          <Scrollbar sx={{ flex: 1, minHeight: 0 }}>
            {isFeeHeadsError ? (
              <Alert
                severity="error"
                action={<Button onClick={() => refetchFeeHeads()}>Retry</Button>}
              >
                Fee heads could not be loaded.
              </Alert>
            ) : isFeeHeadsLoading && !feeHeadsCategory ? (
              <Stack spacing={1.5} sx={{ p: 2 }} role="status" aria-label="Loading fee heads">
                {Array.from({ length: 5 }, (_, index) => (
                  <Skeleton key={index} variant="rounded" height={48} />
                ))}
              </Stack>
            ) : feeHeadsCategory ? (
              renderFeeHeadsTable(feeHeadsCategory)
            ) : null}
          </Scrollbar>
        </Box>
      </Drawer>

      <FinanceSettingDeleteDialog
        open={deleteFeeCategoryDialog.value}
        title="Delete Fee Category"
        usages={deletionUsage}
        blocker={deletionBlocked ? dependencyMessage : undefined}
        onClose={() => {
          setSelectedFeeCategory(null);
          deleteFeeCategoryDialog.onFalse();
        }}
        onDelete={
          canDelete && selectedFeeCategory?.isActive
            ? () => deleteFeeCategory({ id: selectedFeeCategory.id }).unwrap()
            : undefined
        }
        successMessage="Fee category deleted successfully."
      >
        {deletionBlocked ? (
          <><strong>{selectedFeeCategory?.name}</strong> is still in use.</>
        ) : (
          <>Deleting <strong>{selectedFeeCategory?.name}</strong> permanently removes the category and {mappedHeads || 'any mapped fee heads'}.</>
        )}
      </FinanceSettingDeleteDialog>
      <FinanceImpactDialog
        open={statusConfirm.value}
        icon={nextStatus ? 'info' : 'warning'}
        disableCancel={isStatusLoading}
        disableEscapeKeyDown={isStatusLoading}
        disableBackdropClick={!nextStatus || isStatusLoading}
        cancelText={archiveBlocked ? 'Close' : 'Cancel'}
        onClose={() => {
          if (isStatusLoading) return;
          statusConfirm.onFalse();
          setStatusData(null);
          setDeactivationReason('');
        }}
        title={nextStatus ? 'Restore Fee Category' : 'Archive Fee Category?'}
        content={
          <Stack spacing={2}>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {nextStatus && 'Restore '}
              <strong>{statusData?.name}</strong>
              {nextStatus
                ? '?'
                : archiveBlocked
                  ? ' is still in use.'
                  : ' and its fee heads become unavailable for new fee setups when archived. You can restore the category later.'}
            </Typography>
            {!nextStatus && (
              <FinanceLifecycleImpact
                usages={archiveUsage}
                blocker={archiveBlocked ? dependencyMessage : undefined}
              />
            )}
            {statusError && <Alert severity="error">{statusError}</Alert>}
            {!nextStatus && !archiveBlocked && (
              <TextField
                fullWidth
                multiline
                minRows={2}
                size="small"
                label="Archive reason"
                required
                error={!!deactivationReason && !deactivationReason.trim()}
                helperText={
                  deactivationReason && !deactivationReason.trim()
                    ? 'Enter a reason containing text.'
                    : undefined
                }
                value={deactivationReason}
                onChange={(event) => setDeactivationReason(event.target.value)}
                slotProps={{ htmlInput: { maxLength: 500 } }}
              />
            )}
          </Stack>
        }
        action={
          archiveBlocked ? null : <LoadingButton
            type="button"
            startIcon={<Iconify icon={nextStatus ? 'mdi:restore' : 'mdi:archive-outline'} />}
            loading={isStatusLoading}
            variant="contained"
            color={nextStatus ? 'primary' : 'inherit'}
            size="small"
            disabled={!nextStatus && !deactivationReason.trim()}
            onClick={async () => {
              if (!statusData || archiveBlocked || isStatusLoading) return;
              setStatusError('');
              try {
                await patchFeeCategoryStatus({
                  id: statusData.id,
                  body: {
                    isActive: nextStatus,
                    deactivationReason: nextStatus ? null : deactivationReason.trim(),
                  },
                }).unwrap();
                shikshaMitraToast.success({
                  message: `Fee Category ${nextStatus ? 'restored' : 'archived'} successfully`,
                });
                statusConfirm.onFalse();
                setStatusData(null);
                setDeactivationReason('');
              } catch (error) {
                setStatusError(getFinanceSettingErrorMessage(error, 'Could not update the fee category. Refresh the list to check its usage before retrying.'));
              }
            }}
          >
            {nextStatus ? 'Restore' : 'Archive'}
          </LoadingButton>
        }
      />
      <FinanceImpactDialog
        open={feeHeadStatusConfirm.value}
        icon="info"
        disableCancel={isFeeHeadStatusLoading}
        disableEscapeKeyDown={isFeeHeadStatusLoading}
        disableBackdropClick={isFeeHeadStatusLoading}
        onClose={() => {
          if (isFeeHeadStatusLoading) return;
          feeHeadStatusConfirm.onFalse();
          setFeeHeadStatusData(null);
          setFeeHeadDeactivationReason('');
        }}
        title={nextFeeHeadStatus ? 'Activate Fee Head' : 'Deactivate Fee Head'}
        content={
          <Stack spacing={2}>
            <Typography variant="body2">
              Are you sure you want to {nextFeeHeadStatus ? 'activate' : 'deactivate'}{' '}
              <Box component="span" fontWeight="bold" color="text.primary">
                {feeHeadStatusData?.name}
              </Box>
              ?
            </Typography>
            {!nextFeeHeadStatus && headDependencyCheck.isFetching && (
              <Typography role="status">Checking fee head dependencies…</Typography>
            )}
            {!nextFeeHeadStatus && headDependencyCheck.isError && (
              <Alert
                severity="error"
                action={
                  <Button size="small" onClick={() => headDependencyCheck.refetch()}>
                    Retry
                  </Button>
                }
              >
                Could not verify dependencies. Retry before deactivating.
              </Alert>
            )}
            {!nextFeeHeadStatus && headBlocked && (
              <FeeHeadDependencies
                name={currentHead?.name ?? feeHeadStatusData?.name ?? 'Fee head'}
                feeHeadId={currentHead?.id}
                dependencies={currentHead?.dependencies}
              />
            )}
            {!nextFeeHeadStatus && !headBlocked && (
              <TextField
                fullWidth
                multiline
                minRows={2}
                size="small"
                label="Deactivation reason"
                required
                error={!!feeHeadDeactivationReason && !feeHeadDeactivationReason.trim()}
                helperText={
                  (feeHeadDeactivationReason && !feeHeadDeactivationReason.trim()
                    ? 'Enter a reason containing text.'
                    : undefined) || undefined
                }
                value={feeHeadDeactivationReason}
                onChange={(event) => setFeeHeadDeactivationReason(event.target.value)}
              />
            )}
          </Stack>
        }
        action={
          <LoadingButton
            startIcon={
              <Iconify icon={nextFeeHeadStatus ? 'mdi:check-circle-outline' : 'mdi:cancel'} />
            }
            loading={isFeeHeadStatusLoading}
            variant="contained"
            color={nextFeeHeadStatus ? 'primary' : 'warning'}
            size="small"
            disabled={
              !nextFeeHeadStatus &&
              (!feeHeadDeactivationReason.trim() ||
                headDependencyCheck.isFetching ||
                headDependencyCheck.isError ||
                !currentHead ||
                Boolean(headBlocked))
            }
            onClick={async () => {
              if (!feeHeadStatusData || !feeHeadsCategory?.isActive) return;
              try {
                await patchFeeHeadStatus({
                  feeHeadId: feeHeadStatusData.id,
                  body: {
                    isActive: nextFeeHeadStatus,
                    deactivationReason: nextFeeHeadStatus ? null : feeHeadDeactivationReason.trim(),
                  },
                }).unwrap();
                shikshaMitraToast.success({
                  message: `Fee Head ${nextFeeHeadStatus ? 'activated' : 'deactivated'} successfully`,
                });
                refetch();
                feeHeadStatusConfirm.onFalse();
                setFeeHeadStatusData(null);
                setFeeHeadDeactivationReason('');
              } catch {
                // Keep dialog open on error
              }
            }}
          >
            {nextFeeHeadStatus ? 'Activate' : 'Deactivate'}
          </LoadingButton>
        }
      />
    </Box>
  );
};

export default FeeCategoryTable;
