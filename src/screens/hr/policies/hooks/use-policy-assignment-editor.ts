import { useState } from 'react';
import {
  useGetPolicyAssignmentPreviewQuery,
  useGetPolicyAssignmentResolutionPreviewQuery,
} from 'src/redux/hr/hr-policy-api';

import { defaultAssignmentForm } from '../hr-policy-workspace.constants';
import { getAssignmentFormValidationError } from '../hr-policy-workspace-utils';

import type {
  DrawerState,
  AssignmentForm,
  HrPolicyAssignmentConflict,
} from '../types/hr-policy-workspace.types';

type Props = {
  academicYearId?: string;
  yearStartDate?: string;
  drawer: DrawerState;
  canPreviewImpact: boolean;
};

export function usePolicyAssignmentEditor({
  academicYearId,
  yearStartDate,
  drawer,
  canPreviewImpact,
}: Props) {
  const [assignmentForm, setAssignmentForm] = useState<AssignmentForm>(
    defaultAssignmentForm(yearStartDate)
  );
  const [assignmentSearch, setAssignmentSearch] = useState('');
  const [assignmentSampleEmployeeId, setAssignmentSampleEmployeeId] = useState('');
  const [assignmentDateError, setAssignmentDateError] = useState('');
  const [assignmentConflict, setAssignmentConflict] = useState<HrPolicyAssignmentConflict | null>(
    null
  );

  const {
    currentData: assignmentPreview,
    isFetching: assignmentPreviewLoading,
    error: assignmentPreviewError,
  } = useGetPolicyAssignmentPreviewQuery(
    {
      academicYearId,
      date: assignmentForm.effectiveFrom,
      employeeId: assignmentForm.targetType === 'employee' ? assignmentForm.targetKey : undefined,
      groupId: assignmentForm.targetType === 'group' ? assignmentForm.targetKey : undefined,
    },
    {
      skip:
        !drawer ||
        drawer.kind !== 'assignment' ||
        !academicYearId ||
        !assignmentForm.effectiveFrom ||
        !assignmentForm.targetKey,
    }
  );

  const {
    currentData: assignmentResolutionPreview,
    isFetching: assignmentResolutionLoading,
    error: assignmentResolutionError,
  } = useGetPolicyAssignmentResolutionPreviewQuery(
    {
      assignmentId: drawer?.kind === 'assignment' && drawer.item ? drawer.item.id : undefined,
      date: assignmentForm.effectiveFrom,
      sampleEmployeeId:
        assignmentForm.targetType === 'group' ? assignmentSampleEmployeeId || undefined : undefined,
      assignment: {
        academicYearId,
        ...assignmentForm,
        targetKey: assignmentForm.targetKey.trim(),
        effectiveTo: assignmentForm.effectiveTo || null,
        priority: Number(assignmentForm.priority || 0),
      },
    },
    {
      skip:
        !drawer ||
        drawer.kind !== 'assignment' ||
        !academicYearId ||
        !canPreviewImpact ||
        !assignmentForm.targetKey ||
        !assignmentForm.payrollPolicyId ||
        !assignmentForm.attendancePolicyId ||
        !assignmentForm.leavePolicyId ||
        Boolean(getAssignmentFormValidationError(assignmentForm)) ||
        !assignmentForm.effectiveFrom,
    }
  );

  return {
    assignmentForm,
    setAssignmentForm,
    assignmentSearch,
    setAssignmentSearch,
    assignmentDateError,
    setAssignmentDateError,
    assignmentConflict,
    setAssignmentConflict,
    assignmentPreview,
    assignmentPreviewLoading,
    assignmentPreviewError,
    assignmentResolutionPreview: canPreviewImpact ? assignmentResolutionPreview : undefined,
    assignmentResolutionLoading: canPreviewImpact && assignmentResolutionLoading,
    assignmentResolutionError: canPreviewImpact ? assignmentResolutionError : undefined,
    assignmentSampleEmployeeId,
    setAssignmentSampleEmployeeId,
  };
}
