'use client';

import { useRef, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { alpha } from '@mui/material/styles';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useBoolean } from 'src/hooks/use-boolean';
import { Scrollbar } from 'src/components/scrollbar';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { setIsChanges } from 'src/redux/confirmPopup/confirmPopupSlice';
import CustomDialog, { DialogScrollContent } from 'src/components/customDialog';
import { BackPopUpChecked } from 'src/components/back-popup-check/BackPopUpCheck';
import { Box, Alert, Stack, Button, Drawer, Typography, DialogActions } from '@mui/material';
import FinancePrerequisiteState from 'src/screens/finance/components/FinancePrerequisiteState';
import FinancePolicyDrawerHeader from 'src/screens/finance/policies/components/FinancePolicyDrawerHeader';

import { FormFooter } from './FormFooter';
import { PaymentTermDefaultSummary } from './PaymentTermUsage';
import PaymentTermFormSkeleton from './PaymentTermFormSkeleton';
import { ALLOCATION_TOTAL_ERROR } from '../allocationValidation';
import { usePaymentTermForm } from '../hooks/usePaymentTermForm';
import { GeneralInfoSection } from './sections/GeneralInfoSection';
import { InstallmentSection } from './sections/InstallmentSection';
import { usageCount } from '../../components/FinanceLifecycleImpact';
import { FinanceVersionImpactDialog } from '../../components/FinanceVersionImpactDialog';

import type { IPaymentTermFormProps } from '../type';

export default function PaymentTermForm(props: IPaymentTermFormProps) {
  const { open } = props;
  return open ? <PaymentTermFormSession {...props} /> : null;
}

function PaymentTermFormSession({ open, onClose, editData }: IPaymentTermFormProps) {
  const dispatch = useDispatch();
  const formBodyRef = useRef<HTMLFieldSetElement>(null);
  const discardDialog = useBoolean();
  useEffect(
    () => () => {
      dispatch(setIsChanges(false));
    },
    [dispatch]
  );
  const {
    confirmationImpact,
    cancelDefaultConfirmation,
    revisionConfirmation,
    cancelRevisionConfirmation,
    revisionUsageLoading,
    revisionUsageError,
    refreshRevisionUsage,
    termUsage,
    impactError,
    formik,
    boards,
    checks,
    calendarMissing,
    refreshPrerequisites,
    isSubmitting,
    isLoadingDetail,
    isLoadingOptions,
    handleSubmit,
    addInstallment,
    removeInstallment,
  } = usePaymentTermForm(editData, onClose);

  const nextVersion = editData?.id
    ? (formik.values.currentVersionNumber ?? 1) +
      (formik.values.currentVersionStatus === 'Draft' ? 0 : 1)
    : 1;
  const fetching = (isLoadingDetail || isLoadingOptions) && !isSubmitting;
  const busy = isSubmitting || fetching;
  const requestClose = () => {
    if (busy || discardDialog.value || confirmationImpact || revisionConfirmation) return;
    if (formik.dirty) {
      discardDialog.onTrue();
      return;
    }
    onClose();
  };

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={requestClose}
      slotProps={{
        backdrop: { sx: { bgcolor: (theme) => alpha(theme.palette.common.black, 0.32) } },
      }}
      PaperProps={{
        role: 'dialog',
        'aria-modal': true,
        'aria-labelledby': 'payment-term-title',
        sx: {
          width: { xs: '100%', sm: 'min(960px, 96vw)', lg: 'min(1320px, 96vw)' },
          maxWidth: '100%',
        },
      }}
    >
      <BackPopUpChecked initialValues={formik.initialValues} currentValues={formik.values}>
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
          <FinancePolicyDrawerHeader
            description="Configure a reusable installment and invoice schedule."
            helpText="Payment terms set installment and invoice dates. Drafts remain editable; active terms are available to fee structures."
            title={editData ? 'Edit Payment Term' : 'Create Payment Term'}
            titleId="payment-term-title"
            descriptionDisplay="tooltip"
            badges={
              <Label color={formik.values.status === 'Active' ? 'success' : 'warning'}>
                {formik.values.status === 'Active' ? 'Active' : 'Draft'}
              </Label>
            }
            onClose={requestClose}
            disabled={busy}
          />

          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              position: 'relative',
              overflow: 'hidden',
              bgcolor: 'background.neutral',
            }}
          >
            <Scrollbar
              sx={{ height: 1 }}
              slotProps={{ contentWrapper: { scrollPaddingBlockEnd: '32px' } }}
            >
              <Box
                component="fieldset"
                ref={formBodyRef}
                disabled={busy}
                sx={{
                  border: 0,
                  m: 0,
                  minWidth: 0,
                  p: { xs: 2, sm: 3 },
                  pb: { xs: 4, sm: 5 },
                }}
              >
                {fetching ? (
                  <PaymentTermFormSkeleton
                    installmentCount={formik.values.installments?.length || 3}
                  />
                ) : (
                  <Stack spacing={2} sx={{ minWidth: 0 }}>
                    <GeneralInfoSection formik={formik} boards={boards} />
                    {formik.values.isDefaultTerm && impactError && (
                      <Alert severity="error">
                        Unable to load default impact. Retry before saving.
                      </Alert>
                    )}
                    {calendarMissing ? (
                      <FinancePrerequisiteState
                        requirements={[{ key: boards.length ? 'board-calendar' : 'board-setup' }]}
                        onRefresh={refreshPrerequisites}
                      />
                    ) : (
                      <InstallmentSection
                        formik={formik}
                        board={boards.find((board) => board.id === formik.values.boardId)}
                        onAdd={addInstallment}
                        onRemove={removeInstallment}
                      />
                    )}
                  </Stack>
                )}
              </Box>
            </Scrollbar>
            {isSubmitting && (
              <Stack
                role="status"
                alignItems="center"
                justifyContent="center"
                spacing={1.5}
                sx={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 1,
                  bgcolor: (theme) => alpha(theme.palette.background.paper, 0.72),
                }}
              >
                <Typography variant="body2">Saving payment term…</Typography>
              </Stack>
            )}
          </Box>

          {/* ── Footer ─────────────────────────────────────────────────────────── */}
          <FormFooter
            isSubmitting={busy}
            disabled={
              isSubmitting ||
              calendarMissing ||
              isLoadingDetail ||
              !formik.dirty ||
              !checks.isReadyToPublish ||
              !formik.isValid ||
              formik.isValidating
            }
            disabledReason={
              calendarMissing
                ? 'Set up the board calendar before submitting.'
                : isLoadingDetail
                  ? 'Loading payment term details'
                  : checks.validationMessage === ALLOCATION_TOTAL_ERROR
                    ? ''
                    : checks.validationMessage ||
                      (!checks.isReadyToPublish
                        ? 'Complete the required schedule fields before submitting.'
                        : !formik.dirty
                          ? 'Make a change before submitting'
                          : 'Checking payment term validation')
            }
            onCancel={requestClose}
            onSubmit={async () => {
              await handleSubmit();
              requestAnimationFrame(() => {
                const firstInvalid = formBodyRef.current?.querySelector<HTMLElement>(
                  'input[aria-invalid="true"], [role="group"][aria-invalid="true"], [aria-invalid="true"] input'
                );
                firstInvalid?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
                firstInvalid?.focus({ preventScroll: true });
              });
            }}
          />
          {revisionConfirmation && (
            <FinanceVersionImpactDialog
              name={formik.values.paymentTermName}
              usages={[
                usageCount(termUsage?.feeHeadCount ?? 0, 'fee head'),
                usageCount(termUsage?.classCount ?? 0, 'class', 'classes'),
                usageCount(
                  termUsage?.eligiblePublishedStructureCount ?? 0,
                  'eligible published fee structure'
                ),
                usageCount(
                  Math.max(
                    0,
                    (termUsage?.publishedStructureCount ?? 0) -
                      (termUsage?.eligiblePublishedStructureCount ?? 0)
                  ),
                  'other published fee structure'
                ),
                usageCount(
                  termUsage?.editableDraftMappingCount ?? 0,
                  'eligible draft fee head mapping'
                ),
              ].filter(Boolean)}
              emptyUsageMessage="No fee structure uses were found in your scope."
              impactDetails="Future use keeps existing version references. Updating existing uses changes eligible draft fee heads and publishes revisions of eligible fee structures. Customized schedules and existing student dues keep their recorded versions."
              canUpdateExisting={Boolean(
                termUsage?.editableDraftMappingCount || termUsage?.eligiblePublishedStructureCount
              )}
              requireReason={Boolean(termUsage?.eligiblePublishedStructureCount)}
              loading={revisionUsageLoading}
              error={revisionUsageError}
              saving={isSubmitting}
              onRetry={refreshRevisionUsage}
              onCancel={cancelRevisionConfirmation}
              onSave={(updateExisting, reason) => handleSubmit(false, updateExisting, reason)}
            />
          )}
          {confirmationImpact && (
            <CustomDialog
              open
              hasForm={false}
              guardUnsavedChanges={false}
              disableClose={isSubmitting}
              maxWidth="sm"
              title="Replace Default Payment Term?"
              handleClose={() => {
                if (!isSubmitting) cancelDefaultConfirmation();
              }}
            >
              <DialogScrollContent sx={{ p: { xs: 2, sm: 2.5 } }}>
                <PaymentTermDefaultSummary
                  impact={confirmationImpact}
                  name={formik.values.paymentTermName}
                  version={nextVersion}
                />
              </DialogScrollContent>
              <DialogActions
                sx={{
                  px: { xs: 2, sm: 2.5 },
                  py: 1.5,
                  gap: 1,
                  borderTop: 1,
                  borderColor: 'divider',
                }}
                disableSpacing
              >
                <Button
                  type="button"
                  size="small"
                  variant="outlined"
                  color="inherit"
                  startIcon={<Iconify icon={GlobalIcons.cancel} />}
                  disabled={isSubmitting}
                  onClick={cancelDefaultConfirmation}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="small"
                  color="inherit"
                  startIcon={<Iconify icon="mdi:check-circle-outline" />}
                  variant="contained"
                  loading={isSubmitting}
                  disabled={isSubmitting}
                  onClick={() => handleSubmit(true)}
                >
                  Confirm
                </Button>
              </DialogActions>
            </CustomDialog>
          )}
          <ConfirmDialog
            open={discardDialog.value}
            icon="warning"
            title="Discard unsaved changes?"
            content="You have unsaved changes. Discard them?"
            onClose={discardDialog.onFalse}
            disableBackdropClick
            cancelText="Cancel"
            action={
              <Button
                startIcon={<Iconify icon="mdi:exit-to-app" />}
                color="error"
                variant="contained"
                onClick={() => {
                  discardDialog.onFalse();
                  formik.resetForm();
                  onClose();
                }}
              >
                Discard
              </Button>
            }
          />
        </Box>
      </BackPopUpChecked>
    </Drawer>
  );
}
