'use client';

import type { RootState } from 'src/redux/store';
import type { IData, IColumn } from 'src/components/customizabaleTable/types';

import { useSelector } from 'react-redux';
import { useMemo, useState } from 'react';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import CustomTooltip from 'src/components/custom-tooltip';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import ThreeDotsActions from 'src/components/three-dots-actions';
import CustomizableTable from 'src/components/customizabaleTable';
import { useConfirmWithUndo } from 'src/hooks/useConfirmWithUndo';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { Add } from '@mui/icons-material';
import { DocumentType } from 'src/enums/documnet-type';
import { useHrTableExport } from 'src/screens/hr/hooks/use-hr-table-export';
import CustomDialog from 'src/components/customDialog';
import { Box, Button, Typography } from '@mui/material';
import {
  employeeApi,
  useGetDocumentConfigurationsQuery,
  useDeleteDocumentConfigurationMutation,
} from 'src/redux/hr/employeeApi';

import { DocumentForm, type StaffDocumentSetting } from './document-form';

function isStaffDocumentSetting(row: IData): row is StaffDocumentSetting {
  return (
    typeof row.id === 'string' &&
    typeof row.title === 'string' &&
    typeof row.documentSize === 'number' &&
    Array.isArray(row.documentTypes) &&
    row.documentTypes.every(Number.isInteger)
  );
}

const HrSetting = () => {
  const { currentYear } = useSelector((state: RootState) => state.globalState);

  const [editor, setEditor] = useState<{ record?: StaffDocumentSetting } | null>(null);
  const editData = editor?.record;
  const closeEditor = () => setEditor((current) => (current === editor ? null : current));
  const confirm = useBoolean();
  const [deleteInformation, setDeleteInformation] = useState<StaffDocumentSetting | null>(null);
  const { confirmWithUndo } = useConfirmWithUndo();
  const [query, setQuery] = useState({
    sorting: '',
    skipCount: 0,
    maxResultCount: 10,
  });

  const queryParams = {
    page: query.skipCount / query.maxResultCount + 1,
    pageSize: query.maxResultCount,
    academicYearId: currentYear?.id,
  };

  const {
    data: documents,
    isLoading,
    isFetching,
    error: tableError,
    refetch: retryTable,
    tableProps: operationalTableProps,
  } = useHrTableQuery(
    {
      table: 'hr-document-settings',
      query: queryParams,
      page: query.skipCount / query.maxResultCount,
      size: query.maxResultCount,
      resetPage: () => setQuery((current) => ({ ...current, skipCount: 0 })),
      skip: !currentYear?.id,
    },
    useQueryAndMutation({
      type: 'query',
      currentQueryAndMutation: useGetDocumentConfigurationsQuery,
      params: queryParams,
      options: { skip: !currentYear?.id },
    })
  );

  const [deleteDocumentConfiguration, { isLoading: isDeleteLoading }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteDocumentConfigurationMutation,
  });

  const tableData = useMemo<StaffDocumentSetting[] | undefined>(
    () =>
      documents?.items?.map((item: StaffDocumentSetting) => ({
        ...item,
        documentTypesString: (item?.documentTypes ?? [])
          .map((format) => DocumentType[format])
          .join(', '),
      })),
    [documents?.items]
  );

  const exportTable = useHrTableExport('hr-document-settings', queryParams);
  const columns: IColumn[] = useMemo(
    () => [
      { id: 'title', label: 'Document Name' },
      {
        id: 'documentSize',
        label: 'Document Size (MB)',
        minWidth: '200px',
        align: 'left',
        filterType: 'number',
      },
      {
        id: 'documentTypesString',
        label: 'Accepted Format',
        isSort: false,
      },
      {
        excludeFromExport: true,
        label: 'Actions',
        id: 'action',
        isSort: false,
        isFilter: false,
        sticky: true,
        stickyPosition: 'right' as const,
        minWidth: 50,
        render: (value, data) => {
          if (!isStaffDocumentSetting(data)) return null;
          return (
            <ThreeDotsActions
              viewLabel={`View ${String(data.title || data.id)}`}
              editLabel={`Edit ${String(data.title || data.id)}`}
              deleteLabel={`Delete ${String(data.title || data.id)}`}
              moreLabel={`More actions for ${String(data.title || data.id)}`}
              showEditIcon
              showDeleteIcon
              showThreeDots={false}
              handleDeleteClick={() => {
                setDeleteInformation(data);
                confirm.onTrue();
              }}
              handleEditClick={() => {
                setEditor({ record: data });
              }}
            />
          );
        },
      },
    ],
    [confirm]
  );
  return (
    <Box
      sx={{ height: '100%', minHeight: 0, minWidth: 0, display: 'flex', flexDirection: 'column' }}
    >
      <ConfirmDialog
        open={confirm.value}
        onClose={confirm.onFalse}
        title="Delete"
        content={
          <>
            Are you sure you want to delete <strong>{deleteInformation?.title}</strong> ?
          </>
        }
        action={
          <Button
            loading={isDeleteLoading}
            variant="contained"
            size="small"
            color="error"
            onClick={async () => {
              if (!deleteInformation) return;
              confirmWithUndo({
                item: deleteInformation,
                onOptimisticRemove: (dispatchFn, setDeleteIndex) =>
                  dispatchFn(
                    employeeApi.util.updateQueryData(
                      'getDocumentConfigurations',
                      queryParams,
                      (draft) => {
                        const index = draft.items?.findIndex(
                          (b: StaffDocumentSetting) => b.id === deleteInformation?.id
                        );
                        setDeleteIndex(index);
                        if (index !== -1) {
                          draft.items.splice(index, 1);
                        }
                      }
                    )
                  ),
                onUndoRestore: (dispatchFn, index) =>
                  dispatchFn(
                    employeeApi.util.updateQueryData(
                      'getDocumentConfigurations',
                      queryParams,
                      (draft) => {
                        if (!draft.items) return;
                        draft.items.splice(index, 0, deleteInformation);
                      }
                    )
                  ),
                onCommit: () => deleteDocumentConfiguration(deleteInformation.id),
              });
              confirm.onFalse();
            }}
          >
            Yes
          </Button>
        }
      />
      <CustomBreadcrumbs
        heading="Document Types"
        slotProps={{
          action: { justifyContent: 'flex-end', alignSelf: { xs: 'flex-end', md: 'center' } },
          heading: {},
          moreLink: {},
          breadcrumbs: {},
        }}
        hideRedundantLink
        links={[{ name: 'Document Types' }]}
        sx={{ px: 1 }}
        description="Add, update or delete documents associated with a staff member."
        action={
          <Button
            startIcon={<Add />}
            variant="contained"
            onClick={() => setEditor({})}
            size="small"
            aria-label="Add Document"
          >
            Document
          </Button>
        }
      />

      <CustomizableTable
        showColumns
        showExport
        showFullScreen
        exportScope="all"
        noDataText="No document types configured."
        emptyAction={
          <Button size="small" variant="outlined" onClick={() => setEditor({})}>
            Add Document
          </Button>
        }
        tableId="hr-document-settings"
        tableTitle="Staff document types"
        onExport={exportTable}
        error={tableError}
        onRetry={retryTable}
        serverSidePagination
        isSearch={false}
        page={query.skipCount / query.maxResultCount}
        rowsPerPage={query.maxResultCount}
        totalCount={documents?.totalCount || 0}
        onServerPagination={(page, size) =>
          setQuery((current) => ({
            ...current,
            skipCount: (page - 1) * size,
            maxResultCount: size,
          }))
        }
        wrapperProps={{ sx: { flex: 1, minHeight: 0 } }}
        tableContainerProps={{ sx: { height: 1 } }}
        isLoading={isLoading || isFetching}
        columns={columns}
        data={tableData || []}
        {...operationalTableProps}
      />
      <CustomDialog
        open={Boolean(editor)}
        handleClose={closeEditor}
        title={
          <Box display="flex" flexDirection="row" gap={1} alignItems="center">
            <Typography variant="h5">{editData ? 'Update Document' : 'Add Document'}</Typography>
            <CustomTooltip
              arrow
              placement="right"
              sx={{ textAlign: 'justify' }}
              title={
                editData
                  ? 'Update document details such as name, size, and accepted formats.'
                  : 'Enter name, size, and format to create a new document.'
              }
            >
              <Iconify icon="lucide:info" sx={{ cursor: 'pointer' }} color="info.main" />
            </CustomTooltip>
          </Box>
        }
      >
        {editor && <DocumentForm handleClose={closeEditor} editData={editData} />}
      </CustomDialog>
    </Box>
  );
};

export default HrSetting;
