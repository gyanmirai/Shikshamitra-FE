'use client';

import type { RootState } from 'src/redux/store';

import { Suspense, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Alert, Box, Card, Button, Typography } from '@mui/material';
import { FinanceListSkeleton } from 'src/screens/finance/components/FinanceContentSkeletons';
import { GlobalIcons } from 'src/utils/icons';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { Iconify } from 'src/components/iconify';
import CustomDialog from 'src/components/customDialog';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { shikshaMitraToast } from 'src/components/toast';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { useFinanceFormClose } from 'src/hooks/use-finance-form-close';
import { useFinanceAcademicFilters } from 'src/screens/finance/hooks/useFinanceAcademicFilters';
import { useGetFeeAdjustmentQuery } from 'src/redux/finance/adjustments/adjustmentApi';
import type { IAdjustmentFullFormValues } from './types/adjustmentFormValues';
import type { AdjustmentRequest } from './types/adjustment.types';

import { useAdjustment } from './hooks/useAdjustment';
import AdjustmentForm from './components/AdjustmentForm';
import AdjustmentView from './components/AdjustmentView';
import AdjustmentTable from './components/AdjustmentTable';
import ApplyAdjustmentScreen from './components/ApplyAdjustmentScreen';
import { useFinancePermissions } from '../hooks/useFinancePermissions';
import { AdjustmentStatusEnum } from './enums/adjustment.enum';
import AdjustmentApproveRejectForm from './components/AdjustmentApproveRejectForm';
import { buildAdjustmentEditValues } from './types/adjustmentFormValues';

export default function Adjustments() {
  const access = useFinancePermissions(financePermissions.fees.adjustment);
  const academicFilters = useFinanceAcademicFilters();
  const canCreateAdjustment =
    access.canAdd && academicFilters.requestCapabilities?.adjustment.add === true;
  const user = useSelector((state: RootState) => state.auth.user);
  const [mode, setMode] = useState<'list' | 'create' | 'edit' | 'apply'>('list');
  const [selected, setSelected] = useState<AdjustmentRequest | null>(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdjustmentRequest | null>(null);
  const [fromView, setFromView] = useState(false);
  const [workflowBusy, setWorkflowBusy] = useState(false);
  const completed = useRef(false);
  const { createAdjustment, deleteAdjustment, rejectAdjustment, isCreating, isDeleting, isRejecting } = useAdjustment();
  const { currentData: editDetail, isError: editError } = useGetFeeAdjustmentQuery(
    selected?.id ?? '',
    { skip: mode !== 'edit' || !access.canAdd || !selected }
  );
  const editing = mode === 'edit' && access.canAdd;
  const canEditCurrentDetail = editing &&
    editDetail?.academicYearId === academicFilters.filterPayload?.academicYearId &&
    editDetail?.availableActions?.includes('Edit');
  const busy = workflowBusy || isCreating;
  const canReview = (row: AdjustmentRequest, action: 'Approve' | 'Reject') =>
    Boolean(
      (action === 'Approve' ? access.canApprove : access.canReject) &&
      user?.sub &&
      row.requestedByUserId !== user.sub &&
      row.availableActions?.includes(action)
    );
  const { handleClose, confirmation } = useFinanceFormClose(
    mode !== 'list',
    () => {
      const returnToDetails = mode === 'apply' && fromView && !completed.current;
      completed.current = false;
      setMode('list');
      setViewOpen(returnToDetails);
      if (!returnToDetails) setSelected(null);
      setFromView(false);
    },
    busy
  );
  const { handleClose: closeRejection, confirmation: rejectConfirmation } = useFinanceFormClose(
    rejectOpen,
    () => setRejectOpen(false),
    isRejecting
  );
  const closeDetails = () => {
    setViewOpen(false);
    setSelected(null);
  };
  const apply = (row: AdjustmentRequest, fromDetails: boolean) => {
    if (
      !canReview(row, 'Approve') ||
      ![AdjustmentStatusEnum.Pending, AdjustmentStatusEnum.PartiallyApplied].includes(row.status)
    )
      return;
    setSelected(row);
    setFromView(fromDetails);
    setViewOpen(false);
    setMode('apply');
  };
  const reject = (row: AdjustmentRequest) => {
    if (!canReview(row, 'Reject') || row.status !== AdjustmentStatusEnum.Pending) return;
    setSelected(row);
    setRejectOpen(true);
  };
  const submit = async (values: IAdjustmentFullFormValues) => {
    if (mode === 'edit' && !canEditCurrentDetail)
      throw new Error('This adjustment can no longer be edited.');
    if (mode === 'create' && !canCreateAdjustment)
      throw new Error('Adjustment initiation is unavailable.');
    const result = await createAdjustment(values, mode === 'edit' ? selected?.id : undefined);
    if (mode === 'edit') {
      shikshaMitraToast.success({ message: 'Adjustment request updated.' });
      return;
    }
    let message = 'Adjustment request submitted successfully.';
    if (result.status === AdjustmentStatusEnum.Approved) {
      message = 'Adjustment approved and applied successfully.';
    } else if (result.status === AdjustmentStatusEnum.PartiallyApplied) {
      message = 'Adjustment approved and partially applied.';
    }
    shikshaMitraToast.success({ message });
  };
  const submitRejection = async (_event: unknown, submitted = false, notes?: string) => {
    if (!submitted) {
      closeRejection();
      return;
    }
    if (
      !selected ||
      !canReview(selected, 'Reject') ||
      selected.status !== AdjustmentStatusEnum.Pending
    )
      return;
    try {
      await rejectAdjustment(selected.id, user?.name || user?.userName || 'User', notes ?? '');
      shikshaMitraToast.success({ message: 'Adjustment request rejected.' });
      closeRejection(null, true);
      closeDetails();
    } catch (error) {
      shikshaMitraToast.error({ message: parseApiProblemDetail(error).detail });
    }
  };
  const deletePendingAdjustment = async () => {
    if (!deleteTarget || !access.canDelete) return;
    try {
      await deleteAdjustment(deleteTarget.id);
      setDeleteTarget(null);
      shikshaMitraToast.success({ message: 'Pending adjustment deleted.' });
    } catch (error) {
      shikshaMitraToast.error({ message: parseApiProblemDetail(error).detail });
    }
  };
  const title = {
    list: 'Adjustments', create: 'Create Adjustment', edit: 'Edit Adjustment', apply: 'Apply Adjustment',
  }[mode];

  return (
    <Box sx={{ height: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <CustomBreadcrumbs
        heading={title}
        description={
          mode === 'create'
            ? 'Select the student, source fee installments and amount to request an adjustment.'
            : mode === 'edit'
              ? 'Update the pending request’s fee installments, amounts or remarks.'
            : mode === 'apply'
              ? 'Allocate the available adjustment to outstanding fees and review before applying.'
              : 'Create, review and apply non-cash student fee adjustments.'
        }
        links={[
          { name: 'Finance', href: financePaths.dashboard },
          ...(mode !== 'list'
            ? [
              {
                name: 'Adjustments',
                href: financePaths.fees.adjustments,
                onClick: (event: React.MouseEvent) => {
                  event.preventDefault();
                  handleClose();
                },
              },
            ]
            : []),
          { name: title },
        ]}
        isBack={mode !== 'list'}
        backDisabled={busy}
        onBack={() => handleClose()}
        action={
          mode === 'list' && canCreateAdjustment ? (
            <Button
              size="small"
              variant="contained"
              startIcon={<Iconify icon={GlobalIcons.addIcon} />}
              onClick={() => {
                closeDetails();
                setMode('create');
              }}
            >
              Adjustment
            </Button>
          ) : undefined
        }
      />
      {mode === 'list' && (
        <Suspense fallback={<FinanceListSkeleton label="Loading adjustments" columns={4} />}>
          <AdjustmentTable
            academicFilters={academicFilters}
            onCreateAdjustment={() => {
              if (canCreateAdjustment) setMode('create');
            }}
            onView={(row) => {
              if (access.canView) {
                setSelected(row);
                setViewOpen(true);
              }
            }}
            onApprove={(row) => apply(row, false)}
            onReject={reject}
            onEdit={(row) => {
              if (!access.canAdd || !row.availableActions?.includes('Edit')) return;
              setSelected(row);
              setViewOpen(false);
              setMode('edit');
            }}
            onDelete={(row) => {
              if (access.canDelete && row.availableActions?.includes('Delete')) setDeleteTarget(row);
            }}
          />
        </Suspense>
      )}
      {editing && (
        <Card sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          {editError || (editDetail && !canEditCurrentDetail) ? (
            <Alert severity="warning">This adjustment is unavailable for editing.</Alert>
          ) : !editDetail ? (
            <FinanceListSkeleton label="Loading adjustment" columns={4} />
          ) : (
            <AdjustmentForm
              key={editDetail.id}
              initialData={buildAdjustmentEditValues(editDetail)}
              replacingAdjustmentId={editDetail.id}
              hideStudentInfoForm
              onCancel={handleClose}
              onSubmit={submit}
              onBusyChange={setWorkflowBusy}
            />
          )}
        </Card>
      )}
      {mode === 'create' && canCreateAdjustment && (
        <Card
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <AdjustmentForm
            scopeOptions={academicFilters.scopeOptions}
            onCancel={handleClose}
            onSubmit={submit}
            onBusyChange={setWorkflowBusy}
            defaultBoardId={academicFilters.selectedBoard}
            defaultMediumId={academicFilters.selectedMedium}
            defaultStandardId={
              academicFilters.selectedStandardId === 'All Classes'
                ? ''
                : academicFilters.selectedStandardId
            }
            defaultDivisionId={
              academicFilters.selectedDivisionId === 'All Divisions'
                ? ''
                : academicFilters.selectedDivisionId
            }
          />
        </Card>
      )}
      {viewOpen && selected && (
        <AdjustmentView
          adjustmentId={selected.id}
          viewMeta={{
            id: selected.id,
            status: selected.status,
            requestedByUserId: selected.requestedByUserId,
          }}
          onClose={closeDetails}
          onApprove={() => apply(selected, true)}
          onReject={() => reject(selected)}
          showApprove={canReview(selected, 'Approve')}
          showReject={canReview(selected, 'Reject')}
        />
      )}
      {mode === 'apply' && selected && canReview(selected, 'Approve') && (
        <ApplyAdjustmentScreen
          key={selected.id}
          approvedBy={user?.name || user?.userName || 'User'}
          adjustment={selected}
          fromView={fromView}
          onBack={() => handleClose()}
          onBusyChange={setWorkflowBusy}
          onApplied={() => {
            completed.current = true;
            handleClose(null, true);
          }}
        />
      )}
      <CustomDialog
        open={rejectOpen}
        title="Reject Adjustment Request"
        titleInfo="Record a meaningful reason to reject this request. The requester cannot reject their own adjustment."
        guardUnsavedChanges={false}
        disableClose={isRejecting}
        handleClose={() => closeRejection()}
        maxWidth="xs"
      >
        {rejectOpen && (
          <>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ px: 2, pb: 2, overflowWrap: 'anywhere' }}
            >
              {selected?.studentName}
              {selected?.studentGrNo ? ` · GR ${selected.studentGrNo}` : ''}
            </Typography>
            <AdjustmentApproveRejectForm
              mode="Reject"
              onClose={submitRejection}
              loading={isRejecting}
            />
          </>
        )}
      </CustomDialog>
      <ConfirmDialog
        open={Boolean(deleteTarget) && access.canDelete}
        onClose={() => { if (!isDeleting) setDeleteTarget(null); }}
        title="Delete pending adjustment?"
        content={`Delete the request for ${deleteTarget?.studentName ?? 'this student'} and release its reserved credit?`}
        action={
          <Button color="error" variant="contained" disabled={isDeleting} onClick={deletePendingAdjustment}>
            Delete
          </Button>
        }
      />
      {confirmation}
      {rejectConfirmation}
    </Box>
  );
}
