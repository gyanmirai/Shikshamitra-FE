'use client';

import type { RootState } from 'src/redux/store';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Add } from '@mui/icons-material';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { useSelector, useDispatch } from 'react-redux';
import CustomDialog from 'src/components/customDialog';
import { financeModuleType } from 'src/redux/tagTypes';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FinanceImpactDialog } from 'src/screens/finance/components/FinanceImpactDialog';
import { FinanceListSkeleton } from 'src/screens/finance/components/FinanceContentSkeletons';
import { financePermissions } from 'src/constants/finance-menu';
import { useConfirmWithUndo } from 'src/hooks/useConfirmWithUndo';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { FeeRefundStatusType } from 'src/enums/feeRefund-status-type';
import { useFinanceFormClose } from 'src/hooks/use-finance-form-close';
import { Box, Card, Stack, Button, TextField, Typography } from '@mui/material';
import { useGetFinanceRoutingOptionsQuery } from 'src/redux/finance/financeRoutingApi';
import { useFinanceAcademicFilters } from 'src/screens/finance/hooks/useFinanceAcademicFilters';
import {
  feeRefundApi,
  useDeleteFeeRefundMutation,
  useCancelFeeRefundMutation,
  useSubmitFeeRefundMutation,
  useRejectFeeRefundMutation,
  useApproveFeeRefundMutation,
  useRecordRefundPayoutMutation,
  useReturnRefundPayoutMutation,
  useStartReviewFeeRefundMutation,
} from 'src/redux/finance/RefundManagement/feeRefundManage';

import RefundWorklist from './Components/RefundWorklist';
import RefundRemarksForm from './Components/RefundRemarksForm';
import RefundFormSkeleton from './NewRefundForm/RefundFormSkeleton';
import RefundPaymentDialog from './Components/RefundPaymentDialog';
import RefundDialogStudentDetails from './Components/RefundDialogStudentDetails';
import { buildRefundPayoutPayload } from './Components/refundPaymentPayload';

import type { IStudentFeeData } from './type';

const FeeRefundFormComponent = dynamic(() => import('./NewRefundForm/RefundForm'), {
  loading: RefundFormSkeleton,
});
const FeeRefundReasonApprovalForm = dynamic(() => import('./Components/FeeRefuncRejectApproveForm'), {
  loading: () => <FinanceListSkeleton label="Loading refund decision" rows={2} />,
});

const FeeRefund = () => {
  const addRefundRequest = useBoolean();
  const viewRefundRequest = useBoolean();
  const onConfirmDialg = useBoolean();
  const deleteDialog = useBoolean();
  const processDialog = useBoolean();
  const reverseDialog = useBoolean();
  const { confirmWithUndo } = useConfirmWithUndo();
  const [selectedMode, setSelectedMode] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);
  const { isChanges } = useSelector((state: RootState) => state.confirmPopup);
  const { permissions } = useSelector((state: RootState) => state.auth);
  const dispatch = useDispatch();
  const academicFilters = useFinanceAcademicFilters();
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const {
    currentData: bankAccountsData,
    isError: bankAccountsError,
    isUninitialized: bankAccountsUninitialized,
    refetch: refetchBankAccounts,
    isLoading: bankAccountsLoading,
    isFetching: bankAccountsFetching,
  } = useGetFinanceRoutingOptionsQuery(
    { academicYearId: currentYear?.id ?? '', operation: 'refund' },
    { skip: !currentYear?.id || !processDialog.value }
  );

  const [approveRefund, { isLoading: isApproving }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useApproveFeeRefundMutation,
  });
  const [rejectRefund, { isLoading: isRejecting }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRejectFeeRefundMutation,
  });
  const [startReview] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useStartReviewFeeRefundMutation,
  });
  const [submitRefund] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useSubmitFeeRefundMutation,
  });
  const [cancelRefund, { isLoading: isCancelling }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useCancelFeeRefundMutation,
  });
  const [recordPayout, { isLoading: isProcessing }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useRecordRefundPayoutMutation,
  });
  const [returnPayout, { isLoading: isReversing }] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useReturnRefundPayoutMutation,
  });
  const [deleteRefund] = useQueryAndMutation({
    type: 'mutation',
    currentQueryAndMutation: useDeleteFeeRefundMutation,
  });

  // State to store the selected student fee refund data
  // null when no student is selected
  const [selectedFeeRefund, setSelectedFeeRefund] = useState<IStudentFeeData | null>(null);
  const [settlementKey, setSettlementKey] = useState('');
  const [settlementDate, setSettlementDate] = useState('');
  const [reversalReason, setReversalReason] = useState('');
  const [evidenceReference, setEvidenceReference] = useState('');
  const [replacementRefundId, setReplacementRefundId] = useState<string | undefined>();
  const [refundFormBusy, setRefundFormBusy] = useState(false);
  const [savedStatus, setSavedStatus] = useState<FeeRefundStatusType>();

  /**
   * Handles closing of the refund request form dialog
   * @param _e - Event object (unused)
   * @param isSubmit - Boolean indicating if form was submitted
   */
  const { handleClose, confirmation: handleCloseConfirmation } = useFinanceFormClose(
    addRefundRequest.value || viewRefundRequest.value,
    () => {
      setSelectedFeeRefund(null);
      setReplacementRefundId(undefined);
      setIsEditMode(false);
      addRefundRequest.onFalse();
      viewRefundRequest.onFalse();
    },
    refundFormBusy,
    addRefundRequest.value ? undefined : false
  );

  const { handleClose: handleRequstClose, confirmation: handleRequstCloseConfirmation } =
    useFinanceFormClose(
      onConfirmDialg.value,
      () => {
        onConfirmDialg.onFalse();
        setSelectedMode('');
      },
      isApproving || isRejecting || isCancelling
    );
  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {handleRequstCloseConfirmation}
      {handleCloseConfirmation}
      {addRefundRequest.value ? (
        <Box inert={refundFormBusy || undefined} aria-busy={refundFormBusy}>
          <CustomBreadcrumbs
            description={
              isEditMode
                ? 'Form to update and resubmit student fee refund requests.'
                : 'Form to record and request student fee refunds.'
            }
            heading={isEditMode ? 'Edit Refund Request' : 'Add Refund Request'}

            links={[
              { name: 'Finance', href: '/finance/dashboard' },
              {
                name: 'Refunds',
                href: '/finance/fee-refund',
                onClick() {
                  addRefundRequest.onFalse();
                  setIsEditMode(false);
                },
              },
              { name: isEditMode ? 'Edit Refund Request' : 'Add Refund Request' },
            ]}
            isBack={addRefundRequest.value}
            onBack={() => {
              handleClose(null, false);
            }}
          />
        </Box>
      ) : (
        <CustomBreadcrumbs
          description="Search for a student and manage fee refund requests by initiating new refund requests."
          heading="Refunds"

          links={[
            { name: 'Finance', href: '/finance/dashboard' },
            { name: 'Refunds', href: '/finance/fee-refund' },
          ]}
        />
      )}

      {!addRefundRequest.value && (
        <RefundWorklist
          savedStatus={savedStatus}
          primaryAction={
            hasGrantedPermission(permissions, financePermissions.fees.refundActions.add) ? (
              <Button
                onClick={() => {
                  setSelectedFeeRefund(null);
                  setReplacementRefundId(undefined);
                  setIsEditMode(false);
                  addRefundRequest.onTrue();
                }}
                size="small"
                startIcon={<Add />}
                variant="contained"
                sx={{ px: 4 }}
              >
                Fee Refund
              </Button>
            ) : undefined
          }
          filters={academicFilters}
          onView={(data) => {
            setSelectedFeeRefund(data);
            setIsEditMode(false);
            viewRefundRequest.onTrue();
          }}
          onEdit={(data) => {
            if (!data._refundRequestId || !data._availableActions?.includes('edit')) return;
            setSelectedFeeRefund(data);
            setReplacementRefundId(undefined);
            setIsEditMode(true);
            addRefundRequest.onTrue();
          }}
          onApprove={(data) => {
            setSelectedFeeRefund(data);
            setSelectedMode('Approve');
            onConfirmDialg.onTrue();
          }}
          onReject={(data) => {
            setSelectedFeeRefund(data);
            setSelectedMode('Reject');
            onConfirmDialg.onTrue();
          }}
          onRecord={(data) => {
            setSelectedFeeRefund(data);
            setEvidenceReference('');
            setSettlementKey(crypto.randomUUID());
            setSettlementDate(data._paymentDate ?? new Date().toISOString());
            processDialog.onTrue();
          }}
          onReplace={(data) => {
            setSelectedFeeRefund(data);
            setReplacementRefundId(data._refundRequestId);
            setIsEditMode(false);
            addRefundRequest.onTrue();
          }}
          onReturn={(data) => {
            setSelectedFeeRefund(data);
            setReversalReason('');
            setEvidenceReference('');
            reverseDialog.onTrue();
          }}
        />
      )}

      {addRefundRequest.value && (
        <Card sx={{ height: '100%', boxShadow: 'var(--shadows-4)' }}>
          <FeeRefundFormComponent
            scopeOptions={academicFilters.scopeOptions}
            onCancel={handleClose}
            onSaved={(status) => setSavedStatus(
              [FeeRefundStatusType.Approved, FeeRefundStatusType.Processed, FeeRefundStatusType.Failed].includes(status)
                ? status
                : FeeRefundStatusType.Pending
            )}
            onBusyChange={setRefundFormBusy}
            defaultBoardId={academicFilters.selectedBoard}
            defaultMediumId={academicFilters.selectedMedium}
            defaultStandardId={
              academicFilters.selectedStandardId !== 'All Classes'
                ? academicFilters.selectedStandardId
                : ''
            }
            defaultDivisionId={
              academicFilters.selectedDivisionId !== 'All Divisions'
                ? academicFilters.selectedDivisionId
                : ''
            }
            isEdit={isEditMode}
            editRefundId={selectedFeeRefund?._refundRequestId}
            replacementRefundId={replacementRefundId}
          />
        </Card>
      )}

      {viewRefundRequest.value && selectedFeeRefund && (
        <RefundRemarksForm
          open={viewRefundRequest}
          onClose={() => {
            viewRefundRequest.onFalse();
            setSelectedFeeRefund(null);
          }}
          student={selectedFeeRefund as IStudentFeeData}
          onApprove={(refund) => {
            if (refund) setSelectedFeeRefund(refund);
            onConfirmDialg.onTrue();
            setSelectedMode('Approve');
            // Handle approve logic
          }}
          onReject={() => {
            onConfirmDialg.onTrue();
            setSelectedMode('Reject');
            // Handle reject logic
          }}
        />
      )}

      <CustomDialog
        open={onConfirmDialg.value}
        title={
          selectedMode === 'Approve'
            ? 'Approve Request'
            : selectedMode === 'Cancel'
              ? 'Cancel Request'
              : 'Reject Request'
        }
        titleInfo={
          selectedMode === 'Approve'
            ? selectedFeeRefund?.requestOrigin === 'Parent'
              ? 'Confirm the refund method, recipient details and reason before approving this parent request.'
              : 'Add optional remarks before approving the refund request.'
            : selectedMode === 'Cancel'
              ? 'Cancel this request and release any amount reserved during approval.'
              : 'Record the reason for rejecting the refund request.'
        }
        guardUnsavedChanges={false}
        disableClose={isApproving || isRejecting || isCancelling}
        showCloseButton={selectedMode !== 'Approve'}
        handleClose={() => handleRequstClose()}
        maxWidth="xs"
      >
        {onConfirmDialg.value && (
          <FeeRefundReasonApprovalForm
            key={selectedFeeRefund?._refundRequestId}
            student={selectedFeeRefund}
            onClose={async (e, isSubmit, notes, routing, parentDetails) => {
              if (isSubmit && selectedFeeRefund) {
                try {
                  const refundId = (selectedFeeRefund as any)._refundRequestId;
                  let cashCompleted = false;
                  if (selectedMode === 'Approve') {
                    const approved = await approveRefund({
                      id: refundId,
                      notes: notes ?? undefined,
                      ...routing,
                      ...parentDetails,
                    }).unwrap();
                    cashCompleted = approved.status === FeeRefundStatusType.Processed;
                  } else if (selectedMode === 'Reject') {
                    await rejectRefund({ id: refundId, notes: notes ?? '' }).unwrap();
                  } else {
                    await cancelRefund({ id: refundId, notes: notes ?? '' }).unwrap();
                  }
                  shikshaMitraToast.success({
                    message:
                      selectedMode === 'Approve'
                        ? cashCompleted
                          ? 'Cash refund completed successfully.'
                          : 'Refund request approved successfully.'
                        : selectedMode === 'Cancel'
                          ? 'Refund request cancelled successfully.'
                          : 'Refund request rejected successfully.',
                  });
                  handleRequstClose(e, true);
                  viewRefundRequest.onFalse();
                  setSelectedFeeRefund(null);
                  setIsEditMode(false);
                } catch (err: any) {
                  shikshaMitraToast.error({
                    message: parseApiProblemDetail(err).detail,
                  });
                }
              } else {
                handleRequstClose(e, isSubmit);
              }
            }}
            mode={selectedMode}
            cashRefund={
              selectedFeeRefund?._workflowVersion === 1 &&
              selectedFeeRefund?.refundMethod === 'Cash'
            }
            academicYearId={currentYear?.id}
            defaultExpenseCategoryId={selectedFeeRefund?.requestOrigin === 'Parent'
              ? selectedFeeRefund._expenseCategoryId ?? selectedFeeRefund._defaultExpenseCategoryId
              : selectedFeeRefund?._defaultExpenseCategoryId}
            parentRequest={selectedFeeRefund?.requestOrigin === 'Parent' ? {
              method: selectedFeeRefund.refundMethod,
              reason: selectedFeeRefund.reason,
              paymentDetails: selectedFeeRefund.paymentDetails,
              allowedPayoutMethods: selectedFeeRefund._allowedPayoutMethods,
              canPayCash: hasGrantedPermission(permissions, financePermissions.fees.refundActions.process),
            } : undefined}
            loading={isApproving || isRejecting || isCancelling}
          />
        )}
      </CustomDialog>

      {processDialog.value && selectedFeeRefund && (
        <RefundPaymentDialog
          key={settlementKey}
          refund={selectedFeeRefund}
          expenseCategories={bankAccountsData?.expenseCategories ?? []}
          bankAccounts={bankAccountsData?.bankAccounts ?? []}
          bankAccountsLoading={bankAccountsLoading || bankAccountsFetching}
          routingError={bankAccountsError}
          routingUninitialized={bankAccountsUninitialized || !bankAccountsData}
          onRefreshRouting={() => {
            if (currentYear?.id) refetchBankAccounts();
          }}
          loading={isProcessing}
          onClose={processDialog.onFalse}
          onSubmit={async (values) => {
            if (!selectedFeeRefund._refundRequestId) return;
            try {
              await recordPayout({
                id: selectedFeeRefund._refundRequestId,
                body: buildRefundPayoutPayload(
                  selectedFeeRefund,
                  values,
                  settlementKey,
                  settlementDate
                ),
              }).unwrap();
              shikshaMitraToast.success({
                message: 'Refund completed and added to Expenses.',
              });
              processDialog.onFalse();
              setSelectedFeeRefund(null);
            } catch (err: any) {
              const message = parseApiProblemDetail(err).detail || 'Refund processing failed.';
              shikshaMitraToast.error({ message });
              throw new Error(message);
            }
          }}
        />
      )}

      <CustomDialog
        open={reverseDialog.value}
        title="Record returned payment"
        handleClose={reverseDialog.onFalse}
        maxWidth="xs"
      >
        <Stack spacing={2} sx={{ pt: 1 }}>
          {selectedFeeRefund && (
            <Box sx={{ px: 2 }}>
              <RefundDialogStudentDetails student={selectedFeeRefund} />
            </Box>
          )}
          <Typography variant="body2" color="text.secondary">
            Record a confirmed bank or instrument return. This restores the refundable balance.
          </Typography>
          <TextField
            required
            multiline
            minRows={3}
            label="Reversal reason"
            value={reversalReason}
            onChange={(e) => setReversalReason(e.target.value)}
            inputProps={{ maxLength: 1000 }}
          />
          <TextField
            required
            size="small"
            label="Return evidence reference"
            value={evidenceReference}
            onChange={(event) => setEvidenceReference(event.target.value)}
            inputProps={{ maxLength: 500 }}
          />
          <Stack direction="row" justifyContent="flex-end" spacing={1}>
            <Button
              startIcon={<Iconify icon="mdi:close" />}
              onClick={reverseDialog.onFalse}
              color="inherit"
            >
              Cancel
            </Button>
            <Button
              startIcon={<Iconify icon="mdi:cash-refund" />}
              color="warning"
              variant="contained"
              disabled={
                isReversing ||
                !reversalReason.trim() ||
                !evidenceReference.trim() ||
                !selectedFeeRefund?._settlementId
              }
              onClick={async () => {
                if (!selectedFeeRefund?._refundRequestId || !selectedFeeRefund._settlementId)
                  return;
                try {
                  await returnPayout({
                    id: selectedFeeRefund._refundRequestId,
                    settlementId: selectedFeeRefund._settlementId,
                    reason: reversalReason.trim(),
                    evidenceReference: evidenceReference.trim(),
                  }).unwrap();
                  shikshaMitraToast.success({ message: 'Returned payment recorded.' });
                  reverseDialog.onFalse();
                  setSelectedFeeRefund(null);
                } catch (err: any) {
                  shikshaMitraToast.error({
                    message: err?.data?.error?.message ?? 'Refund reversal failed.',
                  });
                }
              }}
            >
              Record return
            </Button>
          </Stack>
        </Stack>
      </CustomDialog>

      <FinanceImpactDialog
        open={deleteDialog.value}
        onClose={() => {
          setSelectedFeeRefund(null);
          deleteDialog.onFalse();
        }}
        title="Delete Refund Request?"
        content={
          <Stack spacing={2}>
            {selectedFeeRefund && <RefundDialogStudentDetails student={selectedFeeRefund} />}
            <Typography variant="body2">Delete this refund request?</Typography>
          </Stack>
        }
        action={
          <Button
            startIcon={<Iconify icon="mdi:delete-outline" />}
            variant="contained"
            color="error"
            size="small"
            onClick={() => {
              deleteDialog.onFalse();
              if (selectedFeeRefund?._refundRequestId) {
                confirmWithUndo({
                  item: selectedFeeRefund,
                  onOptimisticRemove: (dispatchFn, setDeleteIndex) => {
                    dispatchFn(
                      feeRefundApi.util.updateQueryData(
                        'getFeeRefunds',
                        {
                          academicMediumId: academicFilters.filterPayload?.educationMediumId,
                          standardId: academicFilters.filterPayload?.standardId,
                          divisionId: academicFilters.filterPayload?.divisionId,
                        },
                        (draft) => {
                          const index = draft.items.findIndex(
                            (t) => t.id === selectedFeeRefund._refundRequestId
                          );
                          if (index !== -1) {
                            setDeleteIndex(index);
                            draft.items.splice(index, 1);
                          }
                        }
                      )
                    );
                    setSelectedFeeRefund(null);
                  },
                  onUndoRestore: (dispatchFn, _deleteIndex) => {
                    dispatchFn(
                      feeRefundApi.util.invalidateTags([financeModuleType.feeRefund as any])
                    );
                  },
                  onCommit: () => deleteRefund(selectedFeeRefund._refundRequestId).unwrap(),
                });
              }
              setTimeout(() => deleteDialog.onFalse(), 200);
            }}
          >
            Delete
          </Button>
        }
      />
    </Box>
  );
};

export default FeeRefund;
