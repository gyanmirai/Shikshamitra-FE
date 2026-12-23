import type { LeaveSelection } from './leave-request-row';

type OrganizationOptionLike = {
  id: string;
  name?: string;
  label?: string;
};

export const shouldClearSelectedOrganization = (
  selectedMediumStageId: string,
  organizationOptions: OrganizationOptionLike[],
  organizationOptionsLoading: boolean
) =>
  Boolean(
    selectedMediumStageId &&
    !organizationOptionsLoading &&
    !organizationOptions.some((org) => org.id === selectedMediumStageId)
  );

export const resolveLeaveRequestDetailLabels = ({
  detail,
  editData,
  organizationName,
  currentYearName,
}: {
  detail?: {
    academicYearName?: string;
    academicYear?: string | { name?: string };
    mediumStageName?: string;
    organizationName?: string;
  } | null;
  editData?: Partial<LeaveSelection> | null;
  organizationName?: string;
  currentYearName?: string;
}) => ({
  academicYearLabel:
    detail?.academicYearName ||
    (typeof detail?.academicYear === 'string' ? detail.academicYear : detail?.academicYear?.name) ||
    editData?.academicYearName ||
    editData?.academicYear?.name ||
    currentYearName ||
    '-',
  organizationLabel:
    detail?.mediumStageName ||
    detail?.organizationName ||
    organizationName ||
    editData?.organization ||
    editData?.employee?.educationMediumStage?.name ||
    '-',
});
