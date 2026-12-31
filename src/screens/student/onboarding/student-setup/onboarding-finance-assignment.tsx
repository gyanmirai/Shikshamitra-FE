import type { RootState } from 'src/redux/store';
import type { AssignmentContext } from 'src/redux/finance/studentFeeAssignment';
import type { StudentOnboardingCase } from 'src/redux/student/onboarding/student-onboarding-types';

import { useSelector } from 'react-redux';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useMemo, useState, useEffect } from 'react';
import { hasGrantedPermission } from 'src/utils/permissions';
import { FormSectionCard } from 'src/components/form-section-card';
import { Box, Alert, Stack, Button, Typography } from '@mui/material';
import { financePaths, financePermissions } from 'src/constants/finance-menu';
import { useAssignmentContextsQuery } from 'src/redux/finance/studentFeeAssignment';
import { FormPrerequisiteNavigationContext } from 'src/components/form-prerequisites';
import AssignmentDrawer from 'src/screens/finance/FeeStructureAssign/Components/AssignmentDrawer';

import { StudentSetupLoadingFields } from './student-setup-loading';
import { StudentEnrollmentPaymentStatus } from './student-enrollment-payment-status';
import StudentFeeStructureSettingsDrawer from './student-fee-structure-settings-drawer';
import { getFinanceFeeStatus, unavailableEnrollmentFeeMessage } from './student-setup-fee-status';

export default function OnboardingFinanceAssignment({
  student,
  disabled,
  variant = 'action',
  showAssignmentStatus = true,
  onAssignmentChange,
}: {
  student: StudentOnboardingCase;
  disabled: boolean;
  variant?: 'action' | 'section';
  showAssignmentStatus?: boolean;
  onAssignmentChange?: (assignment: AssignmentContext | undefined) => void;
}) {
  const [opened, setOpened] = useState<AssignmentContext>();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const currentYearId = useSelector((state: RootState) => state.globalState?.currentYear?.id);
  const permission = financePermissions.fees.structureAssign;
  const canView = hasGrantedPermission(permissions, `${permission}.View`);
  const canAssign = hasGrantedPermission(permissions, `${permission}.Add`);
  const settingPermissions = financePermissions.fees.settings.feeStructureActions;
  const canSetUp =
    hasGrantedPermission(permissions, settingPermissions.view) &&
    hasGrantedPermission(permissions, settingPermissions.create) &&
    currentYearId === student.academicYearId;
  const prerequisiteNavigation = useMemo(
    () => ({
      href: financePaths.fees.settings.feeStructure,
      open: () => setSettingsOpen(true),
      disabled: !canSetUp,
      description: unavailableEnrollmentFeeMessage(student, true),
    }),
    [canSetUp, student]
  );
  const { studentId, academicYearId } = student;
  const query = useAssignmentContextsQuery(
    { academicYearId, studentIds: [studentId], includeEditDetails: false },
    { skip: !canView || !studentId || !academicYearId, refetchOnMountOrArgChange: true }
  );
  const assignment = query.currentData?.find((item) => item.studentId === studentId);
  useEffect(() => {
    onAssignmentChange?.(canView && !query.isError ? assignment : undefined);
  }, [assignment, canView, query.isError, onAssignmentChange]);
  const status = assignment?.status;
  const assigned = status === 'Assigned';
  const active = student.currentEnrollment !== null;
  const canOpen =
    canView &&
    (variant === 'action'
      ? canAssign && active && (status === 'Selected' || status === 'Prepared')
      : assigned ||
        status === 'Prepared' ||
        status === 'NeedsAttention' ||
        (canAssign && active && (status === 'Unassigned' || status === 'Selected')));
  const label = assigned
    ? 'View fee structure'
    : status === 'Prepared'
      ? 'Review prepared fees'
      : status === 'NeedsAttention'
        ? 'Review fee assignment'
        : variant === 'section'
          ? 'Assign fee structure'
          : 'Assign fees';
  const action = canOpen && assignment && (
    <Button
      type="button"
      size="small"
      variant="outlined"
      color="inherit"
      disabled={disabled || query.isFetching || query.isError}
      startIcon={<Iconify icon={assigned ? GlobalIcons.eye : 'andrsrxn:plus-circle'} />}
      onClick={() => setOpened(assignment)}
    >
      {label}
    </Button>
  );

  if (variant === 'action' && !action && !opened) return null;

  const feeStatus = getFinanceFeeStatus(status);

  return (
    <Box onSubmit={(event) => event.stopPropagation()}>
      {variant === 'section' ? (
        <FormSectionCard
          title="Fee Structure"
          icon="mdi:file-document-outline"
          descriptionTooltip="Review this student's fee structure assignment for the current academic year."
          action={action}
        >
          {!canView ? (
            <Typography variant="body2" color="text.secondary">
              Finance access is required to review fee assignments.
            </Typography>
          ) : query.isError ? (
            <Alert
              severity="error"
              action={
                <Button size="small" color="inherit" onClick={() => query.refetch()}>
                  Retry
                </Button>
              }
            >
              Fee assignment could not be loaded.
            </Alert>
          ) : !assignment && (query.isLoading || query.isFetching) ? (
            <StudentSetupLoadingFields label="Loading fee assignment" />
          ) : showAssignmentStatus || assigned || assignment?.financeFeeAccountId ? (
            <Stack spacing={1} alignItems="flex-start">
              {showAssignmentStatus && <Label color={feeStatus.color}>{feeStatus.label}</Label>}
              <StudentEnrollmentPaymentStatus
                student={student}
                assigned={assignment ? assigned : undefined}
                hasFeeEvidence={Boolean(assignment?.financeFeeAccountId)}
              />
            </Stack>
          ) : null}
        </FormSectionCard>
      ) : (
        action
      )}
      {opened && canView && !settingsOpen && (
        <FormPrerequisiteNavigationContext.Provider value={prerequisiteNavigation}>
          <AssignmentDrawer
            academicYearId={academicYearId}
            academicYearName={student.academicYearName}
            students={[
              {
                id: studentId,
                studentId,
                studentName: student.studentName,
                grNumber: student.grNumber ?? undefined,
                rollNumber: student.rollNumber,
                isActive: active,
                isFeeStructureAssigned: opened.status === 'Assigned',
                assignmentState: opened.status,
                assignmentSource: opened.source,
              },
            ]}
            onClose={() => setOpened(undefined)}
          />
        </FormPrerequisiteNavigationContext.Provider>
      )}
      {opened && settingsOpen && canView && canSetUp && (
        <StudentFeeStructureSettingsDrawer onClose={() => setSettingsOpen(false)} />
      )}
    </Box>
  );
}
