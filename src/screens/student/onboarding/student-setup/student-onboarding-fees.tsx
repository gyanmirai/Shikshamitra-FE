'use client';

import type { Ref } from 'react';
import type { AssignmentContext } from 'src/redux/finance/studentFeeAssignment';

import * as Yup from 'yup';
import { useFormik } from 'formik';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CustomSelect from 'src/components/custom-select';
import { shikshaMitraToast } from 'src/components/toast';
import { Box, Stack, Button, Typography } from '@mui/material';
import ShakingTextField from 'src/components/shaking-text-field';
import { StudentFeedback } from 'src/components/student-feedback';
import { FormSectionCard } from 'src/components/form-section-card';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import { useRef, useState, useEffect, useImperativeHandle } from 'react';
import {
  useGetStudentOnboardingCaseQuery,
  useGetStudentOnboardingFeeStructureQuery,
  useGetStudentOnboardingFeeCandidatesQuery,
  useConfirmStudentOnboardingFeeStructureMutation,
} from 'src/redux/student/onboarding/student-onboarding-api';

import { StudentSetupLoadingFields } from './student-setup-loading';
import OnboardingFinanceAssignment from './onboarding-finance-assignment';
import { AdmissionFeeHeads } from '../../admissions/fee-selection/admission-fee-selection-summary';
import { restoreAdmissionAssignmentDraft } from '../../admissions/fee-selection/admission-assignment-editor';
import AdmissionFeeCollectionPanel from '../../admissions/fee-selection/admission-fee-collection-panel';
import { AdmissionPaymentDisclosure } from '../../admissions/fee-selection/admission-payment-disclosure';
import { AdmissionFeeStructureSummary } from '../../admissions/fee-selection/admission-confirmed-fee-structure';

export type StudentOnboardingFeesHandle = {
  save: (options?: { allowIncomplete?: boolean }) => Promise<boolean | void>;
};

export type StudentOnboardingFeesState = {
  dirty: boolean;
  busy: boolean;
  loading: boolean;
  canSave: boolean;
  structureName?: string;
  confirmed?: boolean;
  hasError?: boolean;
};

export default function StudentOnboardingFees({
  caseId,
  canManage,
  editorRef,
  onStateChange,
  onConfirmationErrorChange,
  disabled: externallyDisabled = false,
  compact = false,
  showInlineHelp = true,
  formId,
  showAdmissionFeesOnly = false,
}: {
  caseId: string;
  canManage: boolean;
  editorRef?: Ref<StudentOnboardingFeesHandle>;
  onStateChange?: (state: StudentOnboardingFeesState) => void;
  onConfirmationErrorChange?: (caseId: string, hasError: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
  showInlineHelp?: boolean;
  formId?: string;
  showAdmissionFeesOnly?: boolean;
}) {
  const pendingSave = useRef(false);
  const [saveRequested, setSaveRequested] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [changingStructure, setChangingStructure] = useState(false);
  const [structureExpanded, setStructureExpanded] = useState<boolean>();
  const [feeSummaryElement, setFeeSummaryElement] = useState<HTMLDivElement | null>(null);
  const [financeAssignment, setFinanceAssignment] = useState<AssignmentContext>();
  const item = useGetStudentOnboardingCaseQuery(caseId);
  const selection = useGetStudentOnboardingFeeStructureQuery(caseId);
  const caseState = item.currentData;
  const feeState = selection.currentData;
  const financeOnly = Boolean(
    !showAdmissionFeesOnly &&
      caseState?.studentId &&
      (caseState.studentEnrollmentId || caseState.status === 5) &&
      !feeState?.selection
  );
  const financeAssigned =
    financeOnly &&
    financeAssignment?.studentId === caseState?.studentId &&
    financeAssignment?.academicYearId === caseState?.academicYearId &&
    financeAssignment?.status === 'Assigned';
  const financeStructureName = financeAssigned
    ? financeAssignment?.assignedAssignment?.structureName || 'Assigned'
    : undefined;
  const [savedDraft, setSavedDraft] = useState<{
    source: typeof feeState;
    values: { structureId: string; optionalHeadIds: string[] };
  }>();
  const automaticallyConfirmed = feeState?.automaticallyConfirmedFromAdmissions === true;
  const lockedSnapshot =
    feeState?.isLocked || automaticallyConfirmed ? feeState?.selection : undefined;
  const canLoadCandidates = Boolean(
    caseState &&
    feeState &&
    !item.isError &&
    !selection.isError &&
    canManage &&
    !feeState.isLocked &&
    !automaticallyConfirmed &&
    !lockedSnapshot &&
    !caseState.studentEnrollmentId &&
    ![4, 5, 6].includes(caseState.status)
  );
  const candidates = useGetStudentOnboardingFeeCandidatesQuery(caseId, {
    skip: !canLoadCandidates,
  });
  const awaitingCandidates = canLoadCandidates && !candidates.currentData && !candidates.isError;
  const structures = lockedSnapshot
    ? [lockedSnapshot]
    : !canLoadCandidates && feeState?.selection
      ? [feeState.selection]
      : (candidates.currentData ?? []);
  const readError = item.isError || selection.isError || (canLoadCandidates && candidates.isError);
  const retry = () => {
    item.refetch();
    selection.refetch();
    if (canLoadCandidates) candidates.refetch();
  };
  const [confirm, saving] = useConfirmStudentOnboardingFeeStructureMutation();
  const form = useFormik({
    enableReinitialize: true,
    initialValues:
      savedDraft && savedDraft.source === feeState
        ? savedDraft.values
        : {
            structureId: feeState?.selection?.structureId ?? '',
            optionalHeadIds:
              feeState?.selection?.heads
                .filter((head) => head.isOptional)
                .map((head) => head.feeHeadId) ?? ([] as string[]),
          },
    validationSchema: Yup.object({
      structureId: Yup.string().required('Choose a published fee structure.'),
    }),
    onSubmit: async () => {
      if (formId && !canSave) return;
      try {
        await save();
      } catch {
        // save() leaves the error and draft in this section for standalone and parent submission.
      }
    },
  });
  const { setFieldValue } = form;
  useEffect(() => {
    if (
      !compact &&
      !lockedSnapshot &&
      !form.values.structureId &&
      candidates.currentData?.length === 1
    )
      setFieldValue('structureId', candidates.currentData[0].structureId);
  }, [compact, candidates.currentData, form.values.structureId, setFieldValue, lockedSnapshot]);
  const loading =
    !caseState ||
    !feeState ||
    awaitingCandidates ||
    item.isFetching ||
    selection.isFetching ||
    (canLoadCandidates && candidates.isFetching);
  const chosen = structures.find((candidate) => candidate.structureId === form.values.structureId);
  const confirmedUnchanged = Boolean(
    (feeState?.onboardingConfirmed ||
      automaticallyConfirmed ||
      (savedDraft && savedDraft.source === feeState)) &&
    !form.dirty
  );
  const busy = saveRequested || saving.isLoading || collectionOpen;
  const canSave =
    !readError &&
    !loading &&
    (confirmedUnchanged ||
      (canManage &&
        (!lockedSnapshot || !form.dirty) &&
        !caseState?.studentEnrollmentId &&
        caseState?.status !== 5 &&
        Boolean(
          chosen?.heads.some(
            (head) => !head.isOptional || form.values.optionalHeadIds.includes(head.feeHeadId)
          )
        )));

  async function save(options?: { allowIncomplete?: boolean }) {
    if (pendingSave.current || saving.isLoading || collectionOpen)
      throw new Error('Wait for the current fee action to finish.');
    pendingSave.current = true;
    setSaveRequested(true);
    try {
      // An untouched optional fee section must not prevent academic activation,
      // including when its independent read is unavailable.
      if (
        options?.allowIncomplete &&
        !form.dirty &&
        (confirmedUnchanged || !form.values.structureId || !canManage)
      )
        return false;
      if (readError || !caseState || !feeState)
        throw new Error('Refresh fee structures before saving.');
      if (confirmedUnchanged) return false;
      if (!canManage) throw new Error('You do not have permission to confirm the fee structure.');
      if (lockedSnapshot && form.dirty)
        throw new Error('The confirmed fee structure cannot be changed here.');
      const errors = await form.validateForm();
      if (Object.keys(errors).length) {
        setStructureExpanded(true);
        await form.setTouched({ structureId: true });
        throw new Yup.ValidationError(
          errors.structureId || 'Choose a published fee structure.',
          form.values.structureId,
          'structureId'
        );
      }
      if (!chosen)
        throw new Error(
          'The selected structure is unavailable. Refresh the list and choose again.'
        );
      if (
        !chosen.heads.some(
          (head) => !head.isOptional || form.values.optionalHeadIds.includes(head.feeHeadId)
        )
      )
        throw new Error('Select at least one fee head.');
      // Assignment saves update the same case. Read its latest stamp before confirming fees.
      const currentCase = await item.refetch().unwrap();
      if (currentCase.studentEnrollmentId || currentCase.status === 5)
        throw new Error('This student is no longer available for fee structure changes.');
      await confirm({
        id: caseId,
        concurrencyStamp: currentCase.concurrencyStamp,
        ...form.values,
      }).unwrap();
      // Keep the successful baseline while RTK refreshes the server snapshot.
      setSavedDraft({ source: feeState, values: form.values });
      form.resetForm({ values: form.values });
      form.setStatus(undefined);
      onConfirmationErrorChange?.(caseId, false);
      if (!compact || formId)
        shikshaMitraToast.success({ message: 'Fee structure confirmed for onboarding.' });
      return true;
    } catch (error) {
      const message =
        (error instanceof Error ? error.message : parseApiProblemDetail(error).detail) ||
        'The fee structure could not be confirmed. Refresh and retry.';
      form.setStatus(error instanceof Yup.ValidationError ? undefined : message);
      if (!(error instanceof Yup.ValidationError)) onConfirmationErrorChange?.(caseId, true);
      throw error;
    } finally {
      pendingSave.current = false;
      setSaveRequested(false);
    }
  }

  useImperativeHandle(editorRef, () => ({ save }));
  useEffect(() => {
    onStateChange?.({
      dirty: form.dirty,
      busy,
      loading,
      canSave,
      structureName: financeStructureName ?? feeState?.selection?.structureName,
      confirmed: financeAssigned || confirmedUnchanged,
      hasError: Boolean(
        readError || form.status || (form.touched.structureId && form.errors.structureId)
      ),
    });
  }, [
    form.dirty,
    busy,
    loading,
    canSave,
    onStateChange,
    feeState?.selection?.structureName,
    financeAssigned,
    financeStructureName,
    confirmedUnchanged,
    readError,
    form.status,
    form.touched.structureId,
    form.errors.structureId,
  ]);
  if (readError && (!caseState || !feeState))
    return (
      <StudentFeedback
        notificationKey="STU-0995"
        presentation="toast"
        severity="error"
        toastAction={
          <Button size="small" onClick={retry}>
            Retry
          </Button>
        }
      >
        Fee structures could not be loaded.
      </StudentFeedback>
    );
  if (!caseState || !feeState || awaitingCandidates) {
    if (showAdmissionFeesOnly) return null;
    return (
      <FormSectionCard
        title="Fee Structure"
        icon="mdi:file-document-outline"
        sx={{ boxShadow: 'none' }}
      >
        <StudentSetupLoadingFields label="Loading fee structures" />
      </FormSectionCard>
    );
  }
  const hasEnrollment = Boolean(caseState.studentEnrollmentId) || caseState.status === 5;
  if (showAdmissionFeesOnly && !feeState.selection && !readError) return null;
  if (financeOnly) {
    return (
      <OnboardingFinanceAssignment
        student={caseState}
        disabled={externallyDisabled || busy || readError}
        variant="section"
        onAssignmentChange={setFinanceAssignment}
      />
    );
  }
  const disabled =
    externallyDisabled ||
    busy ||
    !canManage ||
    readError ||
    item.isFetching ||
    saving.isLoading ||
    selection.isFetching ||
    (!lockedSnapshot && candidates.isFetching) ||
    hasEnrollment;
  const collectionPanel =
    feeState.selection && caseState.applicationId ? (
      <AdmissionFeeCollectionPanel
        key={caseState.applicationId}
        applicationId={caseState.applicationId}
        expectedStructureId={feeState.selection.structureId}
        feeStructureKey={JSON.stringify([
          feeState.selection.structureId,
          feeState.selection.revisionNumber,
          feeState.selection.savedAt,
        ])}
        initialDraft={restoreAdmissionAssignmentDraft(caseState.applicationId, feeState.selection)}
        refreshing={saveRequested || saving.isLoading || selection.isFetching}
        stretch
        studentSetupLayout={compact}
        showStageNotices={false}
        showInlineHelp={showInlineHelp}
        feeSummaryElement={feeSummaryElement}
        onOpenChange={setCollectionOpen}
        disabled={
          externallyDisabled ||
          saveRequested ||
          readError ||
          automaticallyConfirmed ||
          form.dirty ||
          saving.isLoading ||
          item.isFetching ||
          selection.isFetching ||
          caseState.status === 5
        }
      />
    ) : null;
  const includedFeeHeads = chosen?.heads
    .filter((head) => !head.isOptional)
    .map((head) => (
      <Typography variant="body2" key={head.feeHeadId}>
        {head.feeHeadName}
      </Typography>
    ));
  const requiredHeadIds =
    chosen?.heads.filter((head) => !head.isOptional).map((head) => head.feeHeadId) ?? [];
  const showStructurePicker = !automaticallyConfirmed && (!compact || !chosen || changingStructure);
  const feeHeadsReadOnly = Boolean(lockedSnapshot) || !canManage || hasEnrollment;
  const pinnedSelection = feeHeadsReadOnly ? feeState.selection : null;
  const structureStatus =
    !automaticallyConfirmed && confirmedUnchanged ? (
      <Label color="success">Fee structure confirmed</Label>
    ) : undefined;
  return (
    <Stack id={formId} spacing={compact ? 1 : 1.5} component="form" onSubmit={form.handleSubmit}>
      {readError && (
        <StudentFeedback
          notificationKey="STU-0997"
          presentation="toast"
          severity="error"
          toastAction={
            <Button size="small" onClick={retry}>
              Retry
            </Button>
          }
        >
          Fee structures could not be refreshed. Retry before making changes.
        </StudentFeedback>
      )}
      <AdmissionPaymentDisclosure
        title={showAdmissionFeesOnly ? 'Admission Fee Structure' : 'Fee Structure'}
        icon="mdi:file-document-outline"
        help="Review the fee structure, collection details, policies, and fee dates."
        defaultExpanded={!pinnedSelection}
        expanded={structureExpanded}
        onExpandedChange={setStructureExpanded}
        summary={
          pinnedSelection && (
            <AdmissionFeeStructureSummary
              selection={pinnedSelection}
              ownerStageName={feeState.ownerStageName}
              isLocked={feeState.isLocked}
            />
          )
        }
        action={
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center">
            {structureStatus}
            {compact && chosen && !changingStructure && !feeHeadsReadOnly && (
              <Button
                type="button"
                size="small"
                variant="outlined"
                startIcon={<Iconify icon={GlobalIcons.edit} width={18} />}
                disabled={disabled}
                onClick={() => {
                  setChangingStructure(true);
                  setStructureExpanded(true);
                }}
              >
                Change fee structure
              </Button>
            )}
          </Stack>
        }
      >
        <Stack spacing={2}>
          {pinnedSelection ? (
            <AdmissionFeeHeads
              heads={pinnedSelection.heads}
              currency={pinnedSelection.currency}
              showAmounts={false}
            />
          ) : (
            <Stack spacing={2} sx={{ px: { xs: 0, sm: 1 } }}>
              {!structures.length && !readError && (
                <Stack
                  spacing={1}
                  role={form.touched.structureId ? 'alert' : 'status'}
                  tabIndex={-1}
                  data-fee-structure-empty
                >
                  <Typography
                    variant="body2"
                    color={form.touched.structureId ? 'error.main' : 'text.secondary'}
                  >
                    {canLoadCandidates
                      ? 'No published fee structure matches this student’s academic year and class. Ask Finance to publish the matching structure.'
                      : 'No fee structure has been saved for this student.'}
                  </Typography>
                  {canLoadCandidates && (
                    <Button
                      size="small"
                      sx={{ alignSelf: 'flex-start' }}
                      disabled={externallyDisabled || busy || loading}
                      startIcon={<Iconify icon="mdi:refresh" width={18} />}
                      onClick={() => candidates.refetch()}
                    >
                      Refresh fee structures
                    </Button>
                  )}
                </Stack>
              )}
              {!showStructurePicker && chosen ? (
                <Typography variant="body2" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>
                  {chosen.structureName} · Revision {chosen.revisionNumber}
                </Typography>
              ) : structures.length > 0 ? (
                <Stack direction="row" alignItems="flex-start" spacing={1}>
                  <ShakingTextField
                    error={Boolean(form.touched.structureId && form.errors.structureId)}
                  >
                    <CustomSelect
                      label="Fee structure"
                      size="small"
                      required={!compact}
                      fullWidth
                      isSearch
                      value={form.values.structureId}
                      options={structures.map((candidate) => ({
                        value: candidate.structureId,
                        label: `${candidate.structureName} · Revision ${candidate.revisionNumber}`,
                      }))}
                      disabled={disabled || feeState.isLocked || !structures.length}
                      onChange={(value) => {
                        form.setStatus(undefined);
                        setFieldValue('structureId', String(value));
                        setFieldValue('optionalHeadIds', []);
                        setChangingStructure(false);
                      }}
                      onBlur={() => form.setFieldTouched('structureId', true)}
                      error={Boolean(form.touched.structureId && form.errors.structureId)}
                      helperText={form.touched.structureId ? form.errors.structureId : undefined}
                    />
                  </ShakingTextField>
                  {compact && changingStructure && chosen && (
                    <Button
                      size="small"
                      aria-label="Cancel fee structure change"
                      disabled={disabled}
                      onClick={() => setChangingStructure(false)}
                    >
                      Cancel
                    </Button>
                  )}
                </Stack>
              ) : null}
              {chosen && (
                <>
                  {compact ? (
                    !changingStructure && (
                      <CustomSelect
                        label="Fee heads"
                        size="small"
                        multiple
                        fullWidth
                        groupKey="group"
                        options={[
                          ...chosen.heads.filter((head) => !head.isOptional),
                          ...chosen.heads.filter((head) => head.isOptional),
                        ].map((head) => ({
                          value: head.feeHeadId,
                          label: head.feeHeadName,
                          group: head.isOptional ? 'Optional fees' : 'Required fees',
                        }))}
                        value={[...requiredHeadIds, ...form.values.optionalHeadIds]}
                        disabledValues={
                          feeHeadsReadOnly
                            ? chosen.heads.map((head) => head.feeHeadId)
                            : requiredHeadIds
                        }
                        disabledLabel={
                          feeHeadsReadOnly ? 'Read-only fee selection' : 'Required fee'
                        }
                        disabled={externallyDisabled || busy || readError || loading}
                        renderValue={(selected) => (
                          <Typography
                            component="span"
                            variant="body2"
                            noWrap
                            sx={{ display: 'block' }}
                          >
                            {chosen.heads
                              .filter((head) => (selected as string[]).includes(head.feeHeadId))
                              .map((head) => head.feeHeadName)
                              .join(', ')}
                          </Typography>
                        )}
                        onChange={(value) => {
                          if (feeHeadsReadOnly) return;
                          setFieldValue(
                            'optionalHeadIds',
                            (value as string[]).filter((id) => !requiredHeadIds.includes(id))
                          );
                        }}
                      />
                    )
                  ) : (
                    <>
                      <Typography variant="subtitle2">Included fee heads</Typography>
                      {includedFeeHeads}
                    </>
                  )}
                  {!compact &&
                    !automaticallyConfirmed &&
                    chosen.heads.some((head) => head.isOptional) && (
                      <CustomSelect
                        label="Optional fee heads"
                        size="small"
                        multiple
                        fullWidth
                        value={form.values.optionalHeadIds}
                        options={chosen.heads
                          .filter((head) => head.isOptional)
                          .map((head) => ({ value: head.feeHeadId, label: head.feeHeadName }))}
                        disabled={disabled || feeState.isLocked}
                        onChange={(value) => setFieldValue('optionalHeadIds', value)}
                      />
                    )}
                </>
              )}
            </Stack>
          )}
          {collectionPanel && (
            <Box
              sx={{
                borderTop: 1,
                borderColor: 'divider',
                minWidth: 0,
                '&:empty': { display: 'none' },
              }}
            >
              {collectionPanel}
            </Box>
          )}
        </Stack>
      </AdmissionPaymentDisclosure>
      {collectionPanel && (
        <Box ref={setFeeSummaryElement} sx={{ minWidth: 0, '&:empty': { display: 'none' } }} />
      )}
      {form.status && (
        <StudentFeedback notificationKey="STU-1000" presentation="persistent" severity="error">
          {form.status}
        </StudentFeedback>
      )}
      {!showAdmissionFeesOnly && caseState.studentId && hasEnrollment && confirmedUnchanged && (
        <OnboardingFinanceAssignment
          student={caseState}
          disabled={externallyDisabled || busy || readError}
        />
      )}
      {!automaticallyConfirmed && !compact && (
        <Button
          type="submit"
          size="small"
          variant="contained"
          loading={saving.isLoading}
          disabled={disabled || !chosen || (feeState.isLocked && form.dirty)}
          sx={{ alignSelf: 'flex-end' }}
        >
          Confirm fee structure
        </Button>
      )}
    </Stack>
  );
}
