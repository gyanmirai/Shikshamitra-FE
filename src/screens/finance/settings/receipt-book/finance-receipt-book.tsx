'use client';

import type { IColumn, IParams } from 'src/components/customizabaleTable/types';
import { serializeFinanceTableFilters } from 'src/screens/finance/components/financeTableQuery';

import { useFinanceFormClose } from 'src/hooks/use-finance-form-close';
import type { RootState } from 'src/redux/store';

import { LoadingButton } from '@mui/lab';
import { Add } from '@mui/icons-material';
import { GlobalIcons } from 'src/utils/icons';
import { useTheme } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useSelector } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import { shikshaMitraToast } from 'src/components/toast';
import CustomTooltip from 'src/components/custom-tooltip';
import { useMemo, useState, useCallback } from 'react';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import CustomizableTable from 'src/components/customizabaleTable';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { Box, Button, IconButton, Stack, Typography } from '@mui/material';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { financePermissions } from 'src/constants/finance-menu';
import { useFinancePermissions } from 'src/screens/finance/hooks/useFinancePermissions';
import { FinanceLifecycleImpact } from '../components/FinanceLifecycleImpact';
import { FinanceSettingDeleteDialog } from 'src/screens/finance/settings/components/FinanceSettingDeleteDialog';

import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
// import initialData from 'src/json/finance/settings/receipt-book/receiptBookData.json';
import {
  useGetReceiptBooksQuery,
  usePatchReceiptBookMutation,
  useDeleteReceiptBookMutation,
} from 'src/redux/finance/receiptBookApi';

// eslint-disable-next-line import/no-named-as-default
import FinanceSettingReceiptbookDialog from './component/finance-setting-receiptbook-dialog';

import type { IReceiptBook } from './receipt-book-interface';

const FinanceReceiptBookSetting = () => {
  const { canDelete } = useFinancePermissions(financePermissions.fees.settings.receiptBook);
  // Dialog state for general purpose
  const theme = useTheme();

  // Dialog state specifically for receipt book operations
  const receiptBookDialog = useBoolean();

  // Dialog state to handle active/inactive status of receipt books
  const activeDialog = useBoolean();
  // State to store the currently selected receipt book entry
  const [selectedEntry, setSelectedEntry] = useState<IReceiptBook | null>(null);
  const receiptBookUsages = [
    selectedEntry?.usedInFeeStructureSetup ? 'Fee structure workspace setup' : '',
    selectedEntry?.usedInFeeStructures ? 'Fee structures' : '',
    selectedEntry?.hasIssuedReceipts ? 'Issued receipts' : '',
  ].filter(Boolean);
  const deactivateBlocked = selectedEntry?.isActive &&
    (selectedEntry.usedInFeeStructureSetup || selectedEntry.usedInFeeStructures);

  // Flag to determine if we're in edit mode
  const [isEdit, setIsEdit] = useState(false);

  // State to store all receipt book entries for the table
  // const [tableData] = useState(initialData);

  // Dialog state for delete confirmation
  const deleteDialog = useBoolean();
  const [deleteReceiptBook] = useDeleteReceiptBookMutation();

  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const [queryParams, setQueryParams] = useState({ page: 1, pageSize: 10, search: '' });
  const [filters, setFilters] = useState<IParams['filters']>([]);

  const handleServerPagination = useCallback((page: number, rowsPerPage: number) => {
    setQueryParams((prev) => ({ ...prev, page, pageSize: rowsPerPage }));
  }, []);

  const handleServerSearch = useCallback((search: string) => {
    setQueryParams((prev) => ({ ...prev, search, page: 1 }));
  }, []);

  // GET receipt book
  const {
    data: receiptBookData,
    isLoading,
    isFetching,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetReceiptBooksQuery,
    params: {
      academicYearId: currentYear?.id,
      ...queryParams,
      filters: serializeFinanceTableFilters(filters),
    },
  });

  // PATCH mutation for status change
  const [patchReceiptBook, { isLoading: isPatchLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: usePatchReceiptBookMutation,
  });

  const { handleClose, confirmation: discardConfirmation } = useFinanceFormClose(
    receiptBookDialog.value || activeDialog.value,
    () => {
      activeDialog.onFalse();
      receiptBookDialog.onFalse();
      setSelectedEntry(null);
      setIsEdit(false);
    }
  );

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
      },
      {
        id: 'prefix',
        isFilter: true,
        label: 'Prefix',
        filterType: 'string' as const,
        align: 'left',
      },
      {
        id: 'suffix',
        isFilter: true,
        label: 'Suffix',
        filterType: 'string' as const,
        align: 'left',
      },
      {
        id: 'board',
        isFilter: true,
        label: 'Board/Medium',
        filterType: 'string' as const,
        align: 'left',
        render: (value, row) => (
          <Typography variant="caption" fontSize="13px">
            {row.boardName}/{row.mediumName}
          </Typography>
        ),
      },
      {
        id: 'mediumStageName',
        isFilter: true,
        label: 'Organization',
        filterType: 'string' as const,
        align: 'left',
      },
      {
        id: 'startingNumber',
        isFilter: true,
        label: 'Starting No.',
        filterType: 'number' as const,
        align: 'left',
        minWidth: 130,
      },
      {
        id: 'endingNumber',
        isFilter: true,
        label: 'Ending No.',
        filterType: 'number' as const,
        align: 'left',
        minWidth: 130,
      },
      {
        id: 'description',
        isFilter: true,
        label: 'Description',
        filterType: 'string' as const,
        align: 'left',
        render: (value) => (
          <CustomTooltip title={value} arrow sx={{ textAlign: 'justify' }}>
            <Typography
              variant="caption"
              noWrap
              sx={{
                maxWidth: 150,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                display: 'block',
              }}
            >
              {value}
            </Typography>
          </CustomTooltip>
        ),
      },
      {
        stickyPosition: 'right',
        id: 'isActive',
        label: 'Active',
        filterType: 'enum' as const,
        enumOptions: [
          { label: 'Active', value: 1 },
          { label: 'Inactive', value: 0 },
        ],
        isFilter: true,
        isSort: false,
        sticky: true,
        render(value, row) {
          const statusColor =
            value === true ? theme.vars.palette.success.main : theme.vars.palette.text.secondary;
          return (
            <CustomTooltip
              title={value === true ? 'Active' : 'Deactive'}
              arrow
              placement="left"
              PopperProps={{
                modifiers: [
                  {
                    name: 'offset',
                    options: {
                      offset: [0, 0], // Try 0 or adjust closer
                    },
                  },
                ],
              }}
            >
              <IconButton
                onClick={() => {
                  activeDialog.onTrue();
                  setSelectedEntry(row as IReceiptBook);
                }}
                sx={{
                  p: 0.6, // some padding for a more clickable area
                  borderRadius: '50%',
                  backgroundColor: 'rgba(0,0,0,0.06)', // light background to indicate clickability
                  transition: 'transform 0.2s ease-in-out, background-color 0.2s',
                  cursor: 'pointer',
                  '&:hover': { transform: 'scale(1.1)', backgroundColor: 'rgba(0,0,0,0.08)' },
                }}
              >
                <Iconify
                  icon={GlobalIcons.tick}
                  sx={{ width: 20, height: 20, color: statusColor }}
                />
              </IconButton>
            </CustomTooltip>
          );
        },
      },
      {
        stickyPosition: 'right',
        excludeFromExport: true,
        id: 'action',
        label: 'Action',
        isFilter: false,
        isSort: false,
        sticky: true,
        align: 'left',
        minWidth: 40,
        render: (value, row: any) => (
          <AdaptiveThreeDotsActions
            directActionLimit={3}
            actions={[
              {
                id: 'edit',
                label: 'Edit',
                icon: 'solar:pen-bold',
                onClick: () => {
                  setIsEdit(true);
                  setSelectedEntry(row);
                  receiptBookDialog.onTrue();
                },
              },
              {
                id: 'delete',
                label: 'Delete',
                icon: 'solar:trash-bin-trash-bold',
                disabled: !canDelete,
                onClick: () => {
                  setSelectedEntry(row);
                  deleteDialog.onTrue();
                },
                color: 'error.main',
              },
            ]}
          />
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canDelete]
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {discardConfirmation}
      <CustomBreadcrumbs
        description="Manage your receipt books - create, edit and control active status of receipt books for financial transactions"
        heading="Receipt Book"
        links={[
          { name: 'Finance', href: '/finance/dashboard' },
          { name: 'Fees', href: '/finance/fee-collection' },
          { name: 'Settings' },
          { name: 'Receipt Book' },
        ]}
        action={
          <Button
            size="small"
            startIcon={<Add />}
            onClick={() => {
              setIsEdit(false);
              receiptBookDialog.onTrue();
            }}
            variant="contained"
            sx={{ px: '32px' }}
          >
            Receipt Book
          </Button>
        }
      />

      <CustomizableTable
        isLoading={isLoading || isFetching}
        noDataText="No receipt books found."
        emptyAction={
          currentYear?.id ? (
            <Button
              size="small"
              startIcon={<Add />}
              variant="contained"
              sx={{ px: '32px' }}
              onClick={() => {
                setIsEdit(false);
                receiptBookDialog.onTrue();
              }}
            >
              Receipt Book
            </Button>
          ) : undefined
        }
        tableId="finance-receipt-book-setting-table"
        columns={columns}
        data={receiptBookData?.items || []}
        serverSideFilter
        filters={filters}
        page={queryParams.page - 1}
        rowsPerPage={queryParams.pageSize}
        searchTerm={queryParams.search}
        onServerFilter={(next) => {
          setFilters(next);
          setQueryParams((current) => ({ ...current, page: 1 }));
        }}
        serverSidePagination
        serverSideSearch
        totalCount={receiptBookData?.totalCount}
        onServerPagination={handleServerPagination}
        onServerSearch={handleServerSearch}
        searchFieldProps={{ placeholder: 'Search' }}
      />

      {receiptBookDialog.value && (
        <CustomDialog
          guardUnsavedChanges={false}
          handleClose={() => handleClose()}
          open={receiptBookDialog.value}
          title={
            <Box display="flex" flexDirection="row" gap={0.75} alignItems="center">
              <Typography variant="h5">
                {isEdit ? 'Update Receipt Book' : 'Add Receipt Book'}
              </Typography>
              <CustomTooltip
                subtleShadow
                arrow
                placement="right"
                title={
                  isEdit
                    ? 'Update the board, medium, organization, prefix, suffix, or number range to keep your receipt sequence accurate. Example: Existing State-GUJ-Org2-RB200, updated range to 500 → continues as State-GUJ-Org2-RB401…RB500'
                    : 'Create a new receipt book by selecting the Board, Medium, and Organization, and defining the prefix, suffix, and number range. Example: CBSE-ENG-Org1-GR0012025, CBSE-ENG-Org1-GR0022025… (Board + Medium + Organization + Prefix + Number + Suffix)'
                }
              >
                <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
              </CustomTooltip>
            </Box>
          }
          maxWidth="sm"
        >
          <FinanceSettingReceiptbookDialog
            onSave={() => {}}
            // dialogValue={dialog.value}
            onClose={handleClose}
            data={selectedEntry}
            isEdit={isEdit}
            allData={receiptBookData?.items || []}
          />
        </CustomDialog>
      )}

      <FinanceImpactDialog
        open={activeDialog.value}
        icon={selectedEntry?.isActive ? 'warning' : 'info'}
        onClose={() => handleClose()}
        title={selectedEntry?.isActive ? 'Deactivate Receipt Book?' : 'Activate Receipt Book?'}
        cancelText={deactivateBlocked ? 'Close' : 'Cancel'}
        content={
          <Stack spacing={2}>
            <Typography variant="body2">
              <strong>{selectedEntry?.name}</strong> {selectedEntry?.isActive
                ? 'will be unavailable for new receipt setup. Issued receipts will be retained.'
                : 'will be available for new receipt setup.'}
            </Typography>
            {selectedEntry?.isActive && (
              <FinanceLifecycleImpact usages={receiptBookUsages} blocker={deactivateBlocked
                ? 'Replace this receipt book in Fee Structure or its workspace setup before deactivating it.'
                : undefined}
              />
            )}
          </Stack>
        }
        action={
          deactivateBlocked ? null : <LoadingButton
            type="button"
            variant="contained"
            size="small"
            loading={isPatchLoading}
            startIcon={
              <Iconify
                icon={selectedEntry?.isActive === true ? GlobalIcons.cancel : GlobalIcons.tick}
              />
            }
            onClick={async () => {
              if (deactivateBlocked || !selectedEntry?.id || isPatchLoading) return;
              try {
                const newStatus = !selectedEntry?.isActive;
                await patchReceiptBook({
                  receiptBookId: selectedEntry?.id,
                  body: { isActive: newStatus },
                }).unwrap();

                const status = newStatus ? 'Active' : 'Deactive';
                shikshaMitraToast.success({
                  message: (
                    <>
                      Receipt Book: <strong>{selectedEntry?.name}</strong> moved to {status}{' '}
                      successfully.
                    </>
                  ),
                });
                activeDialog.onFalse();
                setTimeout(() => {
                  setSelectedEntry(null);
                }, 200);
              } catch (error) {
                console.error('Failed to update receipt book status:', error);
                shikshaMitraToast.error({
                  message: 'Failed to update receipt book status',
                });
              }
            }}
          >
            {selectedEntry?.isActive ? 'Deactivate' : 'Activate'}
          </LoadingButton>
        }
      />

      <FinanceSettingDeleteDialog
        open={deleteDialog.value && canDelete}
        title="Delete Receipt Book"
        usages={receiptBookUsages}
        blocker={receiptBookUsages.length
          ? 'Replace references in fee setup before deleting this receipt book. A book with issued receipts must be retained.'
          : undefined}
        onClose={() => {
          deleteDialog.onFalse();
          setSelectedEntry(null);
        }}
        onDelete={
          canDelete && selectedEntry?.id
            ? () => deleteReceiptBook({ id: selectedEntry.id }).unwrap()
            : undefined
        }
        successMessage="Receipt book deleted successfully."
      >
        <strong>{selectedEntry?.name}</strong> and its numbering setup will be permanently removed.
      </FinanceSettingDeleteDialog>
    </Box>
  );
};

export default FinanceReceiptBookSetting;
