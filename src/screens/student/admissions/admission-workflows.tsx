'use client';

import type { AdmissionWorkflow } from 'src/redux/student/admissions/admission-workflows-api';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Iconify } from 'src/components/iconify';
import { studentPaths } from 'src/constants/student-menu';
import { Box, Stack, Button, Typography } from '@mui/material';
import CustomizableTable from 'src/components/customizabaleTable';
import { studentSetupReturnUrl } from 'src/screens/student/setup/embedding/student-setup-return';
import { useGetAdmissionWorkflowsQuery } from 'src/redux/student/admissions/admission-workflows-api';
import {
  useStudentSetupEmbedding,
  StudentSetupManagerHeader as CustomBreadcrumbs,
} from 'src/screens/student/setup/embedding';

import { AdmissionQueryError } from './admission-query-error';
import { workflowCreatedRange } from './workflow-list/workflow-date-range';
import { WorkflowListFilters } from './workflow-list/workflow-list-filters';
import { WorkflowReadDrawer } from './workflow-list/workflow-read-drawer';
import { WorkflowListDialogs } from './workflow-list/workflow-list-dialogs';
import { AdmissionSettingsDeleteDialog } from './admission-settings-delete-dialog';
import { useWorkflowListActions } from './workflow-list/use-workflow-list-actions';
import { workflowColumnFiltersRequest } from './workflow-list/workflow-column-filters';
import { STATUS_LABELS, createWorkflowColumns } from './workflow-list/workflow-columns';
import { useWorkflowFilters, WORKFLOW_PAGE_SIZES } from './workflow-list/use-workflow-filters';
import {
  activeWorkflowFilters,
  workflowFiltersFromTable,
} from './workflow-list/workflow-table-filters';

export default function AdmissionWorkflowsScreen() {
  const filterState = useWorkflowFilters();
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [readDrawer, setReadDrawer] = useState<{ kind: 'preview' | 'usage'; workflow: AdmissionWorkflow } | null>(null);
  const { embedded } = useStudentSetupEmbedding();
  const params = useSearchParams();
  const actions = useWorkflowListActions(
    embedded
      ? studentSetupReturnUrl('admission-stages', params.get('guideYear'), params.get('returnTo'))
      : undefined
  );
  const lifecycleLoading = Boolean(actions.creatingVersionId || actions.publishingId);
  const { filters } = filterState;
  const query = useGetAdmissionWorkflowsQuery({
    search: filters.search || undefined,
    status: filters.status === 'all' ? undefined : filters.status,
    version: filters.version ? Number(filters.version) : undefined,
    isUsed: filters.usage === 'all' ? undefined : filters.usage === 'used',
    columnFilters: workflowColumnFiltersRequest(filters.columnFilters ?? '') || undefined,
    sorting: filters.sorting || undefined,
    ...workflowCreatedRange(filters.createdFrom, filters.createdTo),
    maxResultCount: filters.rowsPerPage,
    skipCount: filters.page * filters.rowsPerPage,
  });
  const data = query.currentData;
  const tableFilters = activeWorkflowFilters(filters, STATUS_LABELS);
  const hasActiveFilters = Boolean(filters.search || tableFilters.length);
  const columns = createWorkflowColumns(actions.allowed, {
    onEdit: (workflow) => actions.navigate(workflow, true),
    onCreateVersion: actions.createVersion,
    onArchive: (workflow) => actions.requestConfirmation(workflow, 'archive'),
    onReopen: (workflow) => actions.requestConfirmation(workflow, 'reopen'),
    onDelete: (workflow) => setDeleteId(workflow.id),
    onPublish: actions.publish,
    onPreview: (workflow) => setReadDrawer({ kind: 'preview', workflow }),
    onViewUsage: (workflow) => setReadDrawer({ kind: 'usage', workflow }),
    publishingId: actions.publishingId,
    creatingVersionId: actions.creatingVersionId,
  });
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: actions.createDialog.value ? 1.5 : 1,
        height: 1,
        minHeight: 0,
        minWidth: 0,
      }}
    >
      <CustomBreadcrumbs
        editorOpen={
          actions.createDialog.value ||
          actions.cloneDialog.value ||
          Boolean(actions.pendingConfirmation || deleteId)
        }
        busy={
          actions.createState.isLoading ||
          actions.cloneState.isLoading ||
          actions.confirmationBusy ||
          lifecycleLoading
        }
        heading="Admission Stage"
        isBack={actions.createDialog.value}
        backDisabled={actions.createState.isLoading || actions.openingCreatedWorkflow}
        onBack={() => actions.createCloseRef.current?.()}
        description="Design, Validate, Version, and Publish the Admission Journey Used by Offerings."
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Admissions', href: studentPaths.enrollment.root },
          { name: 'Settings', href: studentPaths.enrollment.settings.root },
          { name: 'Admission Stage' },
        ]}
        slotProps={{
          action: { alignSelf: { xs: 'flex-end', md: 'center' }, maxWidth: '100%' },
          heading: actions.createDialog.value
            ? { whiteSpace: 'nowrap', overflowWrap: 'normal', textWrap: 'nowrap' }
            : {},
          moreLink: {},
          breadcrumbs: actions.createDialog.value ? { display: { xs: 'none', sm: 'flex' } } : {},
        }}
        action={
          !actions.createDialog.value ? (
            <Stack
              direction="row"
              spacing={1}
              alignItems="center"
              justifyContent="flex-end"
              useFlexGap
              flexWrap="wrap"
            >
              <WorkflowListFilters
                filters={filters}
                onUpdate={filterState.update}
                onClear={filterState.clearFilters}
              />
              <Button
                aria-label="Add Workflow"
                size="small"
                variant="contained"
                disabled={!actions.allowed.canCreate}
                startIcon={<Iconify icon="mdi:plus" />}
                onClick={actions.createDialog.onTrue}
              >
                Workflow
              </Button>
            </Stack>
          ) : undefined
        }
      />
      {!actions.createDialog.value && query.isError && Boolean(data?.items.length) && (
        <AdmissionQueryError onRetry={() => query.refetch()} />
      )}
      {!actions.createDialog.value && (
        <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
          <CustomizableTable
            tableId="admission-workflows"
            tableTitle="Admission Stage Workflows"
            wrapperProps={{ sx: { flex: 1, height: 1, minHeight: 0, minWidth: 0 } }}
            tableContainerProps={{ sx: { height: 1 } }}
            columns={columns}
            data={data?.items ?? []}
            errorContent={
              query.isError && !data?.items.length ? (
                <AdmissionQueryError onRetry={() => query.refetch()} />
              ) : undefined
            }
            getRowAction={(row) => ({
              label: `View ${(row as AdmissionWorkflow).name}`,
              onClick: () => actions.navigate(row as AdmissionWorkflow),
              disabled: Boolean(actions.pendingNavigationId),
            })}
            rowProps={(row) => ({
              'aria-busy': actions.pendingNavigationId === row.id || undefined,
              sx: {
                '&:hover > .MuiTableCell-root': {
                  bgcolor: 'background.paper',
                  backgroundImage: (theme) =>
                    `linear-gradient(${theme.palette.action.hover}, ${theme.palette.action.hover})`,
                },
              },
            })}
            isLoading={!data && (query.isLoading || query.isFetching)}
            refreshIndicator="none"
            isRefreshing={Boolean(data && query.isFetching && !lifecycleLoading)}
            isPagination
            isSearch
            serverSide
            serverSidePagination
            serverSideSearch
            serverSideFilter
            serverSideSort
            serverSideSortMode="single"
            isFilter
            filters={tableFilters}
            sorts={
              filters.sorting
                ? [
                    {
                      column:
                        filters.sorting.split(' ')[0] === 'statusLabel'
                          ? 'status'
                          : filters.sorting.split(' ')[0],
                      originalId: filters.sorting.split(' ')[0],
                      direction: filters.sorting.endsWith(' desc') ? 'desc' : 'asc',
                    },
                  ]
                : []
            }
            onServerFilter={(next) => filterState.update(workflowFiltersFromTable(next))}
            onServerSort={(_column, sorts) =>
              filterState.update({
                sorting: sorts.length
                  ? `${sorts[0].originalId ?? sorts[0].column}${sorts[0].direction === 'desc' ? ' desc' : ''}`
                  : '',
              })
            }
            onClearCriteria={filterState.clear}
            page={filters.page}
            rowsPerPage={filters.rowsPerPage}
            rowsPerPageOptions={WORKFLOW_PAGE_SIZES}
            searchTerm={filters.search}
            totalCount={data?.totalCount ?? 0}
            onServerSearch={(search) => filterState.update({ search })}
            onServerPagination={(page, rowsPerPage) =>
              filterState.update({ page: page - 1, rowsPerPage })
            }
            noDataText={
              hasActiveFilters ? (
                <Stack component="span" spacing={1} alignItems="center">
                  <Typography component="span" variant="inherit">
                    No admission workflows match the selected filters.
                  </Typography>
                  <Button size="small" color="inherit" onClick={filterState.clear}>
                    Clear Filters
                  </Button>
                </Stack>
              ) : (
                'No Admission Workflows Configured Yet. Create a Draft to Begin.'
              )
            }
          />
        </Box>
      )}
      <WorkflowListDialogs actions={actions} />
      {readDrawer && actions.allowed.canView && (
        <WorkflowReadDrawer
          key={`${readDrawer.kind}:${readDrawer.workflow.id}`}
          kind={readDrawer.kind}
          workflow={data?.items.find((item) => item.id === readDrawer.workflow.id) ?? readDrawer.workflow}
          canViewOfferings={actions.canViewOfferings}
          onClose={() => setReadDrawer(null)}
        />
      )}
      {actions.allowed.canDelete && deleteId && (
        <AdmissionSettingsDeleteDialog
          target={{ id: deleteId, kind: 'workflow' }}
          onClose={() => setDeleteId(null)}
        />
      )}
    </Box>
  );
}
