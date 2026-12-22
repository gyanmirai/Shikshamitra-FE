import { useAcademicOrganizationOptions } from 'src/screens/hr/hooks/useAcademicOrganizationOptions';

import {
  isOnboardingAcademicPermissionStepValid,
  buildOnboardingAcademicPermissionScopeRows,
} from './employeeOnboardingAcademicPermission';

import type { FinalizeFormState } from './finalize-validation';

const parseStageIds = (value: string) =>
  value
    ?.split(',')
    .map((item) => item.trim())
    .filter(Boolean) || [];

export function useFinalizeAcademicAccess(form: FinalizeFormState, academicYearId?: string) {
  const {
    options: organizationOptions,
    byId: organizationOptionsById,
    isLoading: organizationsLoading,
  } = useAcademicOrganizationOptions(academicYearId);
  const selectedStageIds = parseStageIds(form.academicPermissionStageIds);
  const academicPermissionScopeRows = buildOnboardingAcademicPermissionScopeRows(
    selectedStageIds,
    organizationOptionsById
  );

  const valid = isOnboardingAcademicPermissionStepValid({
    isTeaching: form.isTeaching,
    academicYearId,
    isLoading: organizationsLoading,
    scopeRows: academicPermissionScopeRows,
  });

  const academicError = valid
    ? undefined
    : !academicYearId
      ? 'Select an academic year before assigning teaching access.'
      : organizationsLoading
        ? 'Wait for academic organizations to finish loading.'
        : academicPermissionScopeRows.unresolvedStageIds.length
          ? 'Some selected academic organizations are unavailable. Review and select available organizations.'
          : 'Select at least one academic organization for teaching access.';

  return {
    organizationOptions,
    organizationsLoading,
    selectedStageIds,
    academicPermissionScopeRows,
    valid,
    academicError,
  };
}
