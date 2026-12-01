import type { AssignmentRequest } from 'src/redux/finance/studentFeeAssignment';
import type {
  AdmissionVariableFeeHead,
  AdmissionFeeCollectionSummary,
  AdmissionAssignmentConfiguration,
} from 'src/redux/student/admissions/admission-fee-collection-types';

import { Stack } from '@mui/material';
import { formatNumber } from 'src/utils/formate_number';
import { AssignmentPolicyFields } from 'src/screens/finance/FeeStructureAssign/Components/AssignmentPolicies';
import { AssignmentStudentFields } from 'src/screens/finance/FeeStructureAssign/Components/AssignmentStudentInputs';
import { variableAssignmentError } from 'src/screens/finance/FeeStructureAssign/Components/variableAssignmentValidation';
import { AssignmentFeesAndDatesSection } from 'src/screens/finance/FeeStructureAssign/Components/AssignmentFeesAndDatesSection';
import {
  assignmentYearBounds,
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
  const ready =
    editor.isPrepared ||
    (variableAmountsReady &&
      !assignmentServiceDateError(candidate, { ...request, servicePeriods: periods }, bounds) &&
      !policyError);
  const variableFeeHeads =
    ready && !editor.isPrepared
      ? (request.variableFeeHeads ?? [])
          .flatMap<AdmissionVariableFeeHead>((head) =>
            head.amount == null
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
  onChange = controller.setRequest,
  lockOptionalSelection = true,
  optionalError,
  showSelectedFees = true,
}: {
  controller: NonNullable<ReturnType<typeof useAdmissionAssignmentEditor>>;
  disabled: boolean;
  canCollect: boolean;
  total?: number | null;
  onChange?: (request: AssignmentRequest) => void;
  lockOptionalSelection?: boolean;
  optionalError?: string;
  showSelectedFees?: boolean;
}) {
  const { editor, candidate, request, bounds } = controller;
  const readOnly = disabled || editor.isPrepared || !canCollect;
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
        onChange={(policies, policyOverrideReason) =>
          onChange({ ...request, policies, policyOverrideReason })
        }
      />
      <AssignmentFeesAndDatesSection>
        <AssignmentStudentFields
          key={controller.key}
          candidate={candidate}
          request={request}
          onChange={onChange}
          canOverrideDates={editor.canOverrideDates && canCollect && !editor.isPrepared}
          disabled={readOnly}
          selectionDisabled={disabled}
          yearBounds={bounds}
          liveTotal={total == null ? 'Not calculated' : formatNumber(total, 'INR')}
          showSelectedFees={showSelectedFees}
          lockOptionalSelection={lockOptionalSelection}
          optionalError={optionalError}
          flat
        />
      </AssignmentFeesAndDatesSection>
    </Stack>
  );
}
