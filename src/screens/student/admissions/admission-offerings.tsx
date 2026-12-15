'use client';

import { useRef } from 'react';
import { Box, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { studentPaths } from 'src/constants/student-menu';
import { StudentFeedback } from 'src/components/student-feedback';
import { useStudentDrawerExit } from 'src/screens/student/components/use-student-drawer-exit';
import { StudentSetupManagerHeader as CustomBreadcrumbs } from 'src/screens/student/setup/embedding';

import { AdmissionQueryError } from './admission-query-error';
import { AdmissionOfferingTable } from './admission-offering-table';
import { AdmissionOfferingDialog } from './admission-offering-dialog';
import { AdmissionOfferingFilters } from './admission-offering-filters';
import { useAdmissionOfferingsScreen } from './use-admission-offerings-screen';
import { BulkAdmissionOfferingDialog } from './bulk-admission-offering-dialog';
import { AdmissionOfferingMoreFilters } from './admission-offering-more-filters';
import { AdmissionOfferingActionDialog } from './admission-offering-action-dialog';
import { AdmissionOfferingDetailsDrawer } from './admission-offering-details-drawer';
import { BulkAdmissionOfferingActivation } from './bulk-admission-offering-activation';
import { AdmissionSettingsDeleteDialog } from './admission-settings-delete-dialog';

export default function AdmissionOfferingsScreen() {
  const screen = useAdmissionOfferingsScreen();
  const editorExit = useStudentDrawerExit();
  const detailsExit = useStudentDrawerExit();
  const afterEditorClose = useRef<(() => void) | null>(null);
  const closeEditor = () => {
    screen.cancelDetailRequest();
    editorExit.closeAfterExit(() => {
      const next = afterEditorClose.current;
      afterEditorClose.current = null;
      screen.closeDialog();
      next?.();
    });
  };
  const closeDetails = () => {
    screen.cancelDetailRequest();
    detailsExit.closeAfterExit(screen.closeDetails);
  };
  const hasActiveFilters = Boolean(
    screen.filters.campusId ||
    screen.filters.standardId ||
    screen.filters.isActive ||
    screen.filters.availabilityStatus ||
    screen.filters.configurationStatus ||
    screen.filters.search ||
    screen.filters.columnFilters
  );
  const filteredEmpty =
    hasActiveFilters &&
    !screen.cyclesQuery.isFetching &&
    !screen.offeringsQuery.isFetching &&
    !screen.offeringsQuery.isError &&
    screen.currentData?.totalCount === 0;
  const hasSafeRows = Boolean(screen.rows?.length);
  const listError = screen.offeringsQuery.isError || screen.cyclesQuery.isError;

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        height: { xs: 'auto', sm: 1 },
        minHeight: 0,
        minWidth: 0,
      }}
    >
      <CustomBreadcrumbs
        editorOpen={
          screen.bulkOpen || Boolean(screen.dialogMode || screen.pendingAction || screen.deleteId)
        }
        busy={screen.saving || screen.commanding || screen.bulkActivation.busy}
        heading="Admission Offerings"
        description="Connect Classes, Admission Periods, Processes, and Forms Before Accepting Applications."
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Admissions', href: studentPaths.enrollment.root },
          { name: 'Settings', href: studentPaths.enrollment.settings.root },
          { name: 'Admission Offerings' },
        ]}
      />

      {screen.cycles.length === 0 &&
        !screen.cyclesQuery.isLoading &&
        !screen.cyclesQuery.isFetching &&
        !screen.cyclesQuery.isError && (
          <StudentFeedback notificationKey="STU-0132" presentation="inline" severity="info">
            Create a non-archived Admission Cycle before configuring offerings.
          </StudentFeedback>
        )}
      {listError && hasSafeRows && (
        <AdmissionQueryError
          onRetry={() =>
            screen.cyclesQuery.isError
              ? screen.cyclesQuery.refetch()
              : screen.offeringsQuery.refetch()
          }
        />
      )}
      <AdmissionOfferingFilters
        cycle={screen.cycle}
        cycles={screen.cycles}
        cyclesLoading={screen.cyclesQuery.isFetching}
        values={screen.filters}
        onChange={screen.update}
        filterAction={
          <>
            <AdmissionOfferingMoreFilters
              values={screen.filters}
              onChange={screen.update}
            />
            {screen.permissions.bulkCreate && (
              <Button
                aria-label="Add Offering"
                variant="contained"
                size="small"
                startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                disabled={!screen.cycle || screen.bulkActivation.busy}
                onClick={screen.openBulk}
              >
                Offering
              </Button>
            )}
          </>
        }
      />
      <Box
        sx={{
          flex: 1,
          minHeight: { xs: 400, sm: 0 },
          minWidth: 0,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <BulkAdmissionOfferingActivation
          activation={screen.bulkActivation}
          disabled={screen.bulkActivationDisabled}
          canReviewForms={screen.formAccess?.canView}
          canRestoreForms={screen.formAccess?.canView && screen.formAccess?.canManage}
          canReviewWorkflows={screen.workflowAccess?.canView}
        />
        <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden' }}>
          <AdmissionOfferingTable
            rows={screen.rows ?? []}
            filters={screen.tableFilters}
            columnOptions={screen.columnOptions}
            onFilters={screen.applyTableFilters}
            sorting={screen.filters.sorting}
            filteredEmpty={filteredEmpty}
            prerequisite={
              !screen.cycle
                ? 'Create an admission period to configure offerings.'
                : !screen.filters.boardId || !screen.filters.mediumId
                  ? 'Select a board and medium to view admission offerings.'
                  : undefined
            }
            onClearFilters={screen.clearFilters}
            loading={
              screen.scopeLoading ||
              screen.cyclesQuery.isLoading ||
              (screen.cyclesQuery.isFetching && !screen.cycles.length) ||
              (screen.offeringsQuery.isFetching && !screen.currentData)
            }
            refreshing={screen.offeringsQuery.isFetching && Boolean(screen.currentData)}
            errorContent={
              listError && !hasSafeRows ? (
                <AdmissionQueryError
                  onRetry={() =>
                    screen.cyclesQuery.isError
                      ? screen.cyclesQuery.refetch()
                      : screen.offeringsQuery.refetch()
                  }
                />
              ) : undefined
            }
            totalCount={screen.currentData?.totalCount ?? 0}
            page={screen.filters.page}
            rowsPerPage={screen.filters.rowsPerPage}
            search={screen.filters.search}
            canEdit={screen.permissions.edit && !screen.bulkActivation.busy}
            canActivate={screen.permissions.activate && !screen.bulkActivation.busy}
            canDeactivate={screen.permissions.deactivate && !screen.bulkActivation.busy}
            canDelete={screen.permissions.delete && !screen.bulkActivation.busy}
            onView={(row) => {
              if (!screen.bulkActivation.busy) screen.openDetailed('view', row);
            }}
            onEdit={(row) => screen.openDetailed('edit', row)}
            onToggleActive={screen.requestAction}
            onDelete={screen.requestDelete}
            onSearch={(search) => screen.update({ search })}
            onSort={(sorting) => screen.update({ sorting })}
            onPagination={(page, rowsPerPage) => screen.update({ page: page - 1, rowsPerPage })}
            selection={
              screen.permissions.activate
                ? {
                    selectedIds: screen.bulkActivation.selectedIds,
                    eligibleIds: screen.bulkActivation.eligibleRows.map((row) => row.id),
                    disabled: screen.bulkActivationDisabled || screen.bulkActivation.busy,
                    onToggle: screen.bulkActivation.toggleSelection,
                    onToggleAll: screen.bulkActivation.toggleAll,
                  }
                : undefined
            }
          />
        </Box>
      </Box>

      {screen.cycle && screen.dialogMode && (
        <AdmissionOfferingDialog
          open
          closing={editorExit.closing}
          onExited={() => {
            editorExit.onExited();
            editorExit.reopen();
          }}
          mode={screen.dialogMode}
          cycle={screen.cycle}
          cycles={screen.cycles}
          offering={screen.selected}
          loadingDetail={screen.loadingDetail}
          detailError={screen.detailError}
          onRetryDetail={screen.retryDetail}
          saving={screen.saving}
          onClose={closeEditor}
          onSave={(values, cycleId) => screen.save(values, cycleId, editorExit.closeAfterExit)}
          onDeactivate={
            screen.permissions.deactivate
              ? () => {
                  afterEditorClose.current = screen.deactivateFromEditor;
                }
              : undefined
          }
        />
      )}
      {screen.cycle && screen.bulkOpen && (
        <BulkAdmissionOfferingDialog
          open
          cycle={screen.cycle}
          onClose={screen.closeBulk}
          onCreated={screen.showCreatedOfferings}
          onCycleChange={screen.selectCycle}
        />
      )}
      <AdmissionOfferingDetailsDrawer
        open={screen.detailsOpen && !detailsExit.closing}
        loadingDetail={screen.loadingDetail}
        detailError={screen.detailError}
        onRetryDetail={screen.retryDetail}
        offering={screen.selected}
        onClose={closeDetails}
        onExited={() => {
          detailsExit.onExited();
          detailsExit.reopen();
        }}
        canReviewForms={screen.formAccess?.canView}
        canRestoreForms={screen.formAccess?.canView && screen.formAccess?.canManage}
        canReviewWorkflows={screen.workflowAccess?.canView}
        canReviewCycles={screen.canReviewCycles}
      />
      <AdmissionOfferingActionDialog
        pendingAction={screen.pendingAction}
        commanding={screen.commanding}
        checkingRequirements={screen.checkingRequirements}
        onClose={screen.cancelAction}
        onConfirm={screen.confirmAction}
        activationErrors={screen.activationErrors}
        canReviewForms={screen.formAccess?.canView}
        canRestoreForms={screen.formAccess?.canView && screen.formAccess?.canManage}
        canReviewWorkflows={screen.workflowAccess?.canView}
        onEdit={screen.editBlockedOffering}
      />
      {screen.permissions.delete && screen.deleteId && (
        <AdmissionSettingsDeleteDialog
          target={{ id: screen.deleteId, kind: 'offering' }}
          onClose={screen.closeDelete}
        />
      )}
    </Box>
  );
}
