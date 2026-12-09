'use client';

import type { RootState } from 'src/redux/store';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { alpha } from '@mui/material/styles';
import { Iconify } from 'src/components/iconify';
import React, { useRef, useCallback } from 'react';
import { Scrollbar } from 'src/components/scrollbar';
import { hasGrantedPermission } from 'src/utils/permissions';
import { ConfirmDialog } from 'src/components/confirm-dialog';
import { financePermissions } from 'src/constants/finance-menu';
import { Box, Alert, Stack, Drawer, Button } from '@mui/material';

import { PolicyVersionReview } from './PolicyVersionReview';
import PolicyFormSkeleton from './PolicyFormSkeleton';
import FinancePolicyDrawerHeader from './FinancePolicyDrawerHeader';
import ProrationFooterActions from './proration/ProrationFooterActions';
import { useProrationPolicyForm } from '../hooks/useProrationPolicyForm';
import ProrationGeneralSection from './proration/ProrationGeneralSection';
import ProrationFeeHeadsSection from './proration/ProrationFeeHeadsSection';
import FinancePrerequisiteState from '../../components/FinancePrerequisiteState';
import { useProrationValidationFocus } from '../hooks/useProrationValidationFocus';

import type { IFinancePolicyRow } from '../types/finance-policy.types';

// ─── Props ────────────────────────────────────────────────────────────────────

interface ProrationPolicyDrawerProps {
  open: boolean;
  onClose: () => void;
  editData?: IFinancePolicyRow | null;
  academicYearId?: string;
  nested?: boolean;
}

// ─── Component ────────────────────────────────────────────────────────────────

// Scope form hooks to the open drawer so discarded drafts cannot survive into
// the next create, edit, or duplicate session.
export default function ProrationPolicyDrawer(props: ProrationPolicyDrawerProps) {
  const { open } = props;
  return open ? <ProrationPolicyDrawerSession {...props} /> : null;
}

function ProrationPolicyDrawerSession({
  open,
  onClose,
  editData,
  academicYearId = '',
  nested = false,
}: ProrationPolicyDrawerProps) {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const isEditing = Boolean(editData?.id);

  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canActivate = hasGrantedPermission(
    permissions,
    financePermissions.policies.prorationPolicyActions.activate
  );

  const {
    formik,
    prerequisites = [],
    refreshPrerequisites,
    feeHeads,
    isSaving,
    isLoading,
    isFeeHeadsError,
    activeEdit,
    automaticallyDefault,
    unsavedChangesDialog,
    handleCloseAttempt,
    handleCustomSubmit,
    versionReview,
    cancelVersionReview,
  } = useProrationPolicyForm({ open, onClose, editData, academicYearId });

  const isPrerequisiteBlocked = prerequisites.length > 0;
  const formRef = useRef<HTMLFormElement>(null);
  const isSubmitting = isSaving || formik.isSubmitting;
  const busy = isSubmitting || isLoading;
  useProrationValidationFocus(formik, formRef);

  const handleSubmit = useCallback(
    (event?: React.FormEvent<HTMLFormElement>) => {
      event?.preventDefault();
      if (!busy && !isPrerequisiteBlocked) handleCustomSubmit();
    },
    [busy, isPrerequisiteBlocked, handleCustomSubmit]
  );

  const close = () => {
    if (!isSubmitting) handleCloseAttempt();
  };

  if (!open) return null;

  return (
    <Drawer
      anchor="right"
      open={open}
      sx={nested ? { zIndex: 'modal' } : undefined}
      onClose={close}
      slotProps={{
        backdrop: {
          sx: {
            bgcolor: (theme) => alpha(theme.palette.common.black, 0.32),
          },
        },
      }}
      PaperProps={{
        role: 'dialog',
        'aria-modal': true,
        'aria-labelledby': 'proration-policy-title',
        sx: {
          width: { xs: '100%', sm: 'min(840px, 96vw)' },
          maxWidth: '100%',
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          boxShadow: (theme) => theme.shadows[16],
        },
      }}
    >
      <Box
        component="form"
        ref={formRef}
        aria-label={isEditing ? 'Edit Proration Policy' : 'Create Proration Policy'}
        aria-busy={busy}
        noValidate
        onSubmit={handleSubmit}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          minHeight: 0,
          bgcolor: 'background.paper',
        }}
      >
        <FinancePolicyDrawerHeader
          description={`${isEditing ? 'Update general information' : 'Configure admission and early withdrawal rules per fee head'} · ${editData?.academicYearName || currentYear?.name || 'Current academic year'}. Existing recorded dues and receipts keep their amounts.`}
          title={isEditing ? 'Edit Proration Policy' : 'Create Proration Policy'}
          titleId="proration-policy-title"

          descriptionDisplay="tooltip"
          onClose={close}
          disabled={isSubmitting}
          badges={
            <>
              <Label color={formik.values.status === 'Active' ? 'success' : 'warning'}>
                {formik.values.status || 'Draft'}
              </Label>
              {editData?.version && <Label color="default">v{editData.version}</Label>}
            </>
          }
        />

        {/* ── Main Body ────────────────────────────────────────────────────── */}
        <Box
          sx={{
            display: 'flex',
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
            bgcolor: 'background.neutral',
          }}
        >
          <Box
            component="fieldset"
            disabled={busy}
            inert={isSubmitting}
            sx={{ display: 'flex', flex: 1, minWidth: 0, minHeight: 0, border: 0, p: 0, m: 0 }}
          >
            {/* Scrollable Form */}
            <Scrollbar fillContent={isPrerequisiteBlocked} sx={{ flex: 1, minWidth: 0 }}>
              <Stack
                spacing={2}
                sx={{
                  p: { xs: 2, sm: 3 },
                  minWidth: 0,
                  minHeight: 1,
                  flex: isPrerequisiteBlocked ? 1 : undefined,
                }}
              >
                {isLoading && !isSubmitting ? (
                  <PolicyFormSkeleton
                    policy="proration"
                    activeEdit={activeEdit}
                    rowCount={formik.values.feeHeadRules.length || 3}
                  />
                ) : isPrerequisiteBlocked ? (
                  <FinancePrerequisiteState
                    requirements={prerequisites}
                    onRefresh={refreshPrerequisites}
                    sx={{ flex: 1 }}
                  />
                ) : (
                  <>
                    {isFeeHeadsError && (
                      <Alert severity="error" sx={{ mb: 2.5, borderRadius: 1.25 }}>
                        Active fee heads could not be loaded from server. Saving is disabled to
                        prevent an incomplete policy.
                      </Alert>
                    )}

                    {/* Card 1 — Policy Information */}
                    <ProrationGeneralSection
                      formik={formik}
                      activeEdit={activeEdit}
                      canActivate={canActivate}
                      automaticallyDefault={automaticallyDefault}
                    />

                    {/* Card 2 — Fee Head Configuration */}
                    {(!isFeeHeadsError || formik.values.feeHeadRules.length > 0) && (
                      <ProrationFeeHeadsSection
                        formik={formik}
                        feeHeads={feeHeads}
                        disabled={isEditing}
                      />
                    )}
                  </>
                )}
              </Stack>
            </Scrollbar>
          </Box>
        </Box>

        {/* ── Sticky Footer ────────────────────────────────────────────────── */}
        <ProrationFooterActions
          isSaving={isSubmitting}
          disabled={isLoading || isFeeHeadsError || isPrerequisiteBlocked}
          onCancel={close}
          isEditing={isEditing}
        />

        {/* ── Unsaved Changes Dialog ──────────────────────────────────────── */}
        {versionReview && (
          <PolicyVersionReview request={versionReview} onCancel={cancelVersionReview} />
        )}
        <ConfirmDialog
          open={unsavedChangesDialog.value}
          icon={null}
          onClose={unsavedChangesDialog.onFalse}
          title="Discard Unsaved Changes?"
          content="Your changes to this proration policy will be lost."
          action={
            <Button
              variant="contained"
              color="error"
              size="small"
              startIcon={<Iconify icon="mdi:exit-to-app" />}
              onClick={() => {
                unsavedChangesDialog.onFalse();
                formik.resetForm();
                onClose();
              }}
            >
              Discard changes
            </Button>
          }
        />
      </Box>
    </Drawer>
  );
}
