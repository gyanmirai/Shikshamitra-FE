import type { AssignmentRequest } from 'src/redux/finance/studentFeeAssignment';
import type { AdmissionSavedFeeSelection } from 'src/redux/student/admissions/admission-fee-selection-types';
import type { AdmissionJoiningDatePreview } from 'src/redux/student/admissions/admission-joining-date-api';
import type {
  AdmissionVariableFeeHead,
  AdmissionFeeCollectionSummary,
  AdmissionAssignmentConfiguration,
} from 'src/redux/student/admissions/admission-fee-collection-types';

import { Stack } from '@mui/material';
import { amountError } from 'src/screens/finance/settings/FeeStructure/feeStructureModel';
import { AssignmentPolicyFields } from 'src/screens/finance/FeeStructureAssign/Components/AssignmentPolicies';
import AssignmentStudentInputs from 'src/screens/finance/FeeStructureAssign/Components/AssignmentStudentInputs';
import { admissionServicePeriods } from 'src/screens/finance/FeeStructureAssign/Components/assignmentAdmissionContext';
import { variableAssignmentError } from 'src/screens/finance/FeeStructureAssign/Components/variableAssignmentValidation';
import { AssignmentFeesAndDatesSection } from 'src/screens/finance/FeeStructureAssign/Components/AssignmentFeesAndDatesSection';
import {
  assignmentYearBounds,
  assignmentBoardBounds,
  assignmentServiceDateError,
} from 'src/screens/finance/FeeStructureAssign/Components/assignmentServiceDates';

import { useAdmissionPaymentDraft } from './admission-payment-drafts';

import type { AdmissionJoiningDateDraft } from './use-admission-joining-date';

export type ConfirmedAdmissionAssignmentDraft = {
  applicationId: string;
  savedAt: string;
  request: AssignmentRequest;
  date: AdmissionJoiningDateDraft;
};

export function restoreAdmissionAssignmentDraft(
  applicationId: string,
  selection: AdmissionSavedFeeSelection | null | undefined
): ConfirmedAdmissionAssignmentDraft | undefined {
  const draft = selection?.assignmentDraft;
  if (!selection || !draft) return undefined;
  return {
    applicationId,
    savedAt: selection.savedAt,
    request: {
      studentId: applicationId,
      academicYearId: selection.academicYearId,
      standardFeeStructureId: selection.structureId,
      selectedOptionalFeeHeadIds: selection.heads
        .filter((head) => head.isOptional)
        .map((head) => head.feeHeadId),
      feeHeadDetails: [],
      variableFeeHeads: draft.variableFeeHeads,
      servicePeriods: draft.servicePeriods ?? [],
      policies: draft.policies ?? [],
      policyOverrideReason: draft.assignmentPolicyOverrideReason,
    },
    date: { prorationPolicyVersionId: draft.prorationPolicyVersionId ?? undefined },
  };
}

export function useAdmissionAssignmentEditor(
  summary: AdmissionFeeCollectionSummary | undefined,
  applicationId: string,
  structureKey?: string,
  expectedStructureId?: string,
  initialRequest?: AssignmentRequest,
  draftScope?: string
) {
  return useAssignmentDraft(summary?.assignmentEditor, summary?.academicYear, applicationId, {
    structureKey,
    expectedStructureId,
    initialRequest,
    draftScope,
  });
}

export function useAssignmentDraft(
  editor: AdmissionFeeCollectionSummary['assignmentEditor'],
  academicYear: Parameters<typeof assignmentYearBounds>[0],
  applicationId: string,
  {
    structureKey,
    expectedStructureId,
    initialRequest,
    optionalHeadIds,
    draftScope,
  }: {
    structureKey?: string;
    expectedStructureId?: string;
    initialRequest?: AssignmentRequest;
    optionalHeadIds?: string[];
    draftScope?: string;
  } = {}
) {
  const [draft, setDraft] = useAdmissionPaymentDraft(draftScope, 'assignment');
  const candidate = editor?.structure;
  const key = JSON.stringify([
    applicationId,
    structureKey,
    candidate?.id,
    candidate?.academicYearId,
    candidate?.revisionNumber,
    editor?.canOverrideDates,
    editor?.canOverridePolicies,
    candidate?.heads
      .filter((head) => head.included)
      .map((head) => head.feeHeadId)
      .sort(),
  ]);
  const confirmedRequest =
    candidate &&
    editor?.isPrepared === false &&
    (!expectedStructureId || expectedStructureId === candidate.id) &&
    initialRequest?.standardFeeStructureId === candidate.id &&
    draft?.key !== key
      ? initialRequest
      : undefined;
  if (!editor || !candidate || (expectedStructureId && expectedStructureId !== candidate.id))
    return undefined;
  const bounds = assignmentYearBounds(academicYear, candidate.academicYearId);
  const currentRequest =
    !editor.isPrepared && draft?.key === key ? draft.request : confirmedRequest;
  const baseRequest: AssignmentRequest = currentRequest ?? {
    // The shared fields use this value for input names. Admission mutations use applicationId.
    studentId: applicationId,
    academicYearId: candidate.academicYearId,
    standardFeeStructureId: candidate.id,
    selectedOptionalFeeHeadIds: candidate.heads
      .filter((head) => head.isOptional && head.included)
      .map((head) => head.feeHeadId),
    feeHeadDetails: editor.isPrepared
      ? candidate.heads
          .filter((head) => head.included && !head.isVariable)
          .map((head) => ({ feeHeadId: head.feeHeadId, amount: head.effectiveAmount }))
      : [],
    servicePeriods: editor.isPrepared
      ? candidate.heads.flatMap((head) => (head.servicePeriod ? [head.servicePeriod] : []))
      : [],
    variableFeeHeads: editor.isPrepared
      ? candidate.heads
          .filter((head) => head.included && head.isVariable)
          .map((head) => ({
            feeHeadId: head.feeHeadId,
            amount: head.effectiveAmount,
            isMonthlyRate: head.amountBasis === 'MonthlyRate',
            zeroAmountReason: head.zeroAmountReason,
          }))
      : [],
  };
  const request = optionalHeadIds
    ? { ...baseRequest, selectedOptionalFeeHeadIds: optionalHeadIds }
    : baseRequest;
  const policies = editor.canOverridePolicies ? (request.policies ?? []) : [];
  const periods = editor.canOverrideDates
    ? request.servicePeriods.filter((period) => period.source === 'ManualOverride')
    : [];
  const reason = request.policyOverrideReason?.trim();
  const policyError =
    policies.length > 0 && (!reason || reason.length > 500 || policies.some((p) => !p.versionId));
  const variableAmountsReady = editor.isPrepared || !variableAssignmentError(candidate, request);
  const canQuote =
    !assignmentServiceDateError(candidate, { ...request, servicePeriods: periods }, bounds) &&
    !policyError;
  const ready = editor.isPrepared || (variableAmountsReady && canQuote);
  const variableFeeHeads =
    canQuote && !editor.isPrepared
      ? (request.variableFeeHeads ?? [])
          .flatMap<AdmissionVariableFeeHead>((head) =>
            head.amount == null ||
            amountError(head.amount, true) ||
            (head.amount === 0 && !head.zeroAmountReason?.trim()) ||
            !candidate.heads.some(
              (configured) =>
                configured.feeHeadId === head.feeHeadId &&
                configured.isVariable &&
                (!configured.isOptional ||
                  request.selectedOptionalFeeHeadIds.includes(head.feeHeadId))
            )
              ? []
              : [
                  {
                    feeHeadId: head.feeHeadId,
                    amount: head.amount,
                    ...(head.isMonthlyRate && { isMonthlyRate: true }),
                    zeroAmountReason: head.amount === 0 ? head.zeroAmountReason?.trim() : undefined,
                  },
                ]
          )
          .sort((left, right) => left.feeHeadId.localeCompare(right.feeHeadId))
      : [];
  const configuration: AdmissionAssignmentConfiguration | undefined = editor.isPrepared
    ? undefined
    : {
        expectedStructureId: candidate.id,
        expectedOptionalHeadIds: [...request.selectedOptionalFeeHeadIds].sort(),
        ...(periods.length > 0 && { servicePeriods: periods }),
        ...(policies.length > 0 && { policies, assignmentPolicyOverrideReason: reason }),
      };
  return {
    key,
    editor,
    candidate,
    request,
    bounds,
    canQuote,
    ready,
    variableAmountsReady,
    configuration,
    variableFeeHeads,
    dirty: draft?.key === key && draft.request !== null,
    setRequest: (next: AssignmentRequest) => setDraft({ key, request: next }),
    clear: () => setDraft({ key, request: null }),
  };
}

export function AdmissionAssignmentEditor({
  controller,
  disabled,
  canCollect,
  total,
  joiningDate,
  preview,
  previewPending,
  showFullYear = true,
  onChange = controller.setRequest,
  lockOptionalSelection = true,
  optionalError,
  showSelectedFees = true,
  collapsibleSections,
  compareFeeRates,
}: {
  controller: NonNullable<ReturnType<typeof useAdmissionAssignmentEditor>>;
  disabled: boolean;
  canCollect: boolean;
  total?: number | null;
  joiningDate?: string;
  preview?: AdmissionJoiningDatePreview;
  previewPending?: boolean;
  showFullYear?: boolean;
  onChange?: (request: AssignmentRequest) => void;
  lockOptionalSelection?: boolean;
  optionalError?: string;
  showSelectedFees?: boolean;
  collapsibleSections?: boolean;
  compareFeeRates?: boolean;
}) {
  const { editor, candidate, request, bounds } = controller;
  const readOnly = disabled || editor.isPrepared || !canCollect;
  const defaultPeriods = editor.isPrepared
    ? []
    : admissionServicePeriods(candidate, {
        applicationId: request.studentId,
        joiningDate,
        chargeStartDate: bounds?.start.format('YYYY-MM-DD'),
        chargeEndDate: bounds?.end.format('YYYY-MM-DD'),
        selectedOptionalFeeHeadIds: request.selectedOptionalFeeHeadIds,
      });
  return (
    <Stack spacing={2}>
      <AssignmentPolicyFields
        studentId={request.studentId}
        defaults={candidate.policies ?? []}
        selections={request.policies ?? []}
        reason={request.policyOverrideReason ?? ''}
        options={{ data: editor.policyOptions }}
        canOverride={editor.canOverridePolicies && canCollect && !editor.isPrepared}
        disabled={readOnly}
        flat
        collapsible={collapsibleSections}
        onChange={(policies, policyOverrideReason) =>
          onChange({ ...request, policies, policyOverrideReason })
        }
      />
      <AssignmentFeesAndDatesSection
        collapsible={collapsibleSections}
        expandOnError={Boolean(optionalError)}
      >
        <AssignmentStudentInputs
          key={controller.key}
          candidate={{
            ...candidate,
            heads: candidate.heads.map((head) => ({
              ...head,
              servicePeriod:
                defaultPeriods.find((period) => period.feeHeadId === head.feeHeadId) ??
                head.servicePeriod,
            })),
          }}
          request={request}
          onChange={onChange}
          canOverrideDates={editor.canOverrideDates && canCollect && !editor.isPrepared}
          disabled={readOnly}
          selectionDisabled={disabled}
          allowTransportSource={false}
          yearBounds={assignmentBoardBounds(candidate, request.academicYearId) ?? bounds}
          validationBounds={bounds}
          minimumServiceDate={editor.isPrepared ? undefined : joiningDate}
          hideDefaultDates={
            joiningDate !== undefined && !editor.isPrepared && !defaultPeriods.length
          }
          quote={
            preview
              ? {
                  proratedTotal: preview.totalAmount,
                  fullYearTotal:
                    showFullYear && !preview.isPartial ? preview.fullYearTotal : undefined,
                  isPartial: preview.isPartial,
                  heads: preview.heads,
                  lines: preview.lines,
                  currency: preview.currency ?? 'INR',
                }
              : total == null
                ? undefined
                : {
                    proratedTotal: total,
                    currency: 'INR',
                    heads: editor.isPrepared ? candidate.heads : undefined,
                  }
          }
          quotePending={previewPending}
          showSelectedFees={showSelectedFees}
          lockOptionalSelection={lockOptionalSelection}
          optionalError={optionalError}
          collapsibleGroups={collapsibleSections}
          compareFeeRates={compareFeeRates}
          flat
        />
      </AssignmentFeesAndDatesSection>
    </Stack>
  );
}
