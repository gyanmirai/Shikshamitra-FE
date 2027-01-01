import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { CompensationRevision } from 'src/redux/hr/compensation-revision-api';
import type { PayrollProfileDetails } from 'src/redux/hr/employee-payroll-profile-api';

import dayjs from 'dayjs';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { fDate } from 'src/utils/format-time';
import { toDateOnly } from 'src/utils/date-only';
import { formatCurrency } from 'src/utils/cureencyFormater';
import { hasGrantedPermission } from 'src/utils/permissions';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { RouterLink } from 'src/routes/components/router-link';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { useGetBankDetailsQuery } from 'src/redux/hr/employeeApi';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetSalaryTemplateQuery } from 'src/redux/hr/salary-template-api';
import { hrLeavePolicyPermissions } from 'src/constants/hr-policy-permissions';
import { useGetPolicyAssignmentPreviewQuery } from 'src/redux/hr/hr-policy-api';
import { Box, Link, Alert, Stack, Button, Skeleton, Typography } from '@mui/material';
import {
  useGetCompensationRevisionsQuery,
  useGetEffectiveCompensationRevisionQuery,
} from 'src/redux/hr/compensation-revision-api';

import { StatutoryProfileEditor } from './statutory-profile-editor';
import { EmployeeEsiDetails } from '../payroll/setting/employee-esi-details';
import { PayrollProfilePolicyEditor } from './payroll-profile-policy-editor';
import { PayrollBankReview } from './payroll-bank-review';
import { PayrollProfileDetailsEditor } from './payroll-profile-details-editor';
import { payrollDetailsAccess, staffSalaryEditorHref } from './payroll-profile-utils';
import { useSalaryEditorPrefetch } from '../payroll/structure/use-salary-editor-prefetch';
import { DetailRows, SalarySkeleton, DetailRowsSkeleton } from './payroll-profile-details';
import {
  EffectiveSalary,
  AssignedPolicies,
  payrollProfileInitialValues,
} from './payroll-profile-sections';

export function PayrollProfileWorkspace({
  employeeId,
  employeeName = 'Staff',
  origin = 'staff-profile',
  detailsContent,
  actionsDisabled = false,
  statutoryEditorRef,
  onStatutoryStateChange,
}: {
  employeeId: string;
  employeeName?: string;
  origin?: 'staff-profile' | 'staff-edit';
  detailsContent?: (values: PayrollProfileDetails, canEdit: boolean) => ReactNode;
  actionsDisabled?: boolean;
  statutoryEditorRef?: React.Ref<import('./statutory-profile-editor').StatutoryProfileEditHandle>;
  onStatutoryStateChange?: (state: { dirty: boolean; busy: boolean }) => void;
}) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const academicYear = useSelector((state: RootState) => state.globalState.currentYear);
  const academicYearId = academicYear?.id;
  const can = (permission: string) => hasGrantedPermission(permissions, permission);
  const canManageSalary = can(hrPermissions.payroll.compensationRevisionActions.manage);
  const canReadSalary =
    canManageSalary || can(hrPermissions.payroll.compensationRevisionActions.view);
  const canReadPolicies = can(hrPermissions.policyActions.view);
  const canAssignPolicies =
    can(hrPermissions.policyActions.assign) && can(hrPermissions.policyActions.previewImpact);
  const { canRead: canReadDetails, canEdit: canEditDetails } = payrollDetailsAccess(permissions);
  const [editor, setEditor] = useState<'details' | 'policies' | null>(null);
  const today = dayjs();
  const month = today.format('YYYY-MM');
  const todayDate = today.format('YYYY-MM-DD');
  const yearStart = toDateOnly(academicYear?.startDate);
  const yearEnd = toDateOnly(academicYear?.endDate);
  const policyDate = yearStart && todayDate < yearStart ? yearStart : todayDate;
  const resolvedPolicyDate = yearEnd && policyDate > yearEnd ? yearEnd : policyDate;
  const queryOptions = { skip: !employeeId, refetchOnMountOrArgChange: true, refetchOnFocus: true };
  const details = useGetBankDetailsQuery(
    { employeeId, editable: canEditDetails },
    { ...queryOptions, skip: !employeeId || !canReadDetails }
  );
  const salary = useGetEffectiveCompensationRevisionQuery(
    { employeeId, month },
    { ...queryOptions, skip: !employeeId || !canReadSalary }
  );
  const policies = useGetPolicyAssignmentPreviewQuery(
    { employeeId, academicYearId, date: resolvedPolicyDate },
    { ...queryOptions, skip: !employeeId || !academicYearId || !canReadPolicies }
  );
  const bank = details.currentData?.bankDetails;
  const identifiers = details.currentData?.salaryDetails;
  const initialDetails = payrollProfileInitialValues(bank, identifiers);
  const effective = policies.currentData;
  if (!employeeId)
    return (
      <HrNotice role="alert" severity="info">
        Save staff information before setting up payroll.
      </HrNotice>
    );
  return (
    <Stack
      spacing={2}
      sx={{
        minWidth: 0,
        '@media (prefers-reduced-motion: reduce)': { '& .MuiSkeleton-root': { animation: 'none' } },
      }}
    >
      <StaffSalary
        employeeId={employeeId}
        origin={origin}
        salary={salary}
        month={month}
        canManageSalary={canManageSalary}
        canReadSalary={canReadSalary}
        actionsDisabled={actionsDisabled}
      />
      {(canReadSalary || can(hrPermissions.payroll.settings.statutorySchemes)) && (
        <FormSectionCard
          icon="mdi:shield-check-outline"
          title="PF and ESIC"
          action={<EmployeeEsiDetails employeeId={employeeId} employeeName={employeeName} />}
        >
          <StatutoryProfileEditor
            employeeId={employeeId}
            grossSalary={canReadSalary ? salary.currentData?.grossSalary : undefined}
            disabled={actionsDisabled}
            editorRef={statutoryEditorRef}
            onEditorStateChange={onStatutoryStateChange}
            guardNavigation={!onStatutoryStateChange}
          />
        </FormSectionCard>
      )}
      <FormSectionCard
        icon="mdi:clipboard-check-outline"
        title="Assigned policies"
        action={
          canAssignPolicies &&
          effective &&
          !policies.isFetching &&
          !policies.isError && (
            <Button
              size="small"
              variant="outlined"
              disabled={actionsDisabled}
              onClick={() => setEditor('policies')}
            >
              Change assignment
            </Button>
          )
        }
      >
        {!canReadPolicies ? (
          <Typography variant="body2" color="text.secondary">
            You do not have permission to view assigned policies.
          </Typography>
        ) : !academicYearId ? (
          <Typography variant="body2">Select an academic year to view policies.</Typography>
        ) : policies.isFetching ? (
          <DetailRowsSkeleton label="Loading assigned policies" rows={6} />
        ) : policies.isError ? (
          <Alert
            severity="error"
            action={
              <Button size="small" onClick={() => policies.refetch()}>
                Retry
              </Button>
            }
          >
            Unable to resolve policies. Retry to see the applicable assignment.
          </Alert>
        ) : effective ? (
          <AssignedPolicies effective={effective} />
        ) : (
          <Typography variant="body2">No applicable policies found.</Typography>
        )}
      </FormSectionCard>
      {canEditDetails && detailsContent && details.isError && details.currentData && (
        <Alert severity="warning">Unable to refresh details. Your edits are preserved.</Alert>
      )}
      {canReadDetails &&
        canEditDetails &&
        !details.isError &&
        details.currentData?.pendingBankReview && (
          <PayrollBankReview
            key={details.currentData.pendingBankReview.id}
            employeeId={employeeId}
            review={details.currentData.pendingBankReview}
            disabled={actionsDisabled || details.isFetching}
          />
        )}
      {!canReadDetails ? (
        <Typography variant="body2" color="text.secondary">
          You do not have permission to view bank details or attendance integration.
        </Typography>
      ) : details.isLoading ? (
        <>
          <FormSectionCard icon="mdi:bank-outline" title="Bank details">
            <DetailRowsSkeleton label="Loading bank details" rows={5} />
          </FormSectionCard>
          <FormSectionCard icon="mdi:clock-outline" title="Attendance integration">
            <DetailRowsSkeleton label="Loading attendance integration" rows={2} />
          </FormSectionCard>
        </>
      ) : details.isError && (!detailsContent || !canEditDetails || !details.currentData) ? (
        <Alert
          severity="error"
          action={
            <Button size="small" onClick={() => details.refetch()}>
              Retry
            </Button>
          }
        >
          Unable to load payroll profile details.
        </Alert>
      ) : detailsContent && canEditDetails ? (
        detailsContent(initialDetails, canEditDetails)
      ) : (
        <>
          <FormSectionCard
            icon="mdi:bank-outline"
            title="Bank details"
            action={
              canEditDetails && (
                <Button size="small" variant="outlined" onClick={() => setEditor('details')}>
                  Edit details
                </Button>
              )
            }
          >
            <DetailRows
              rows={[
                ['Bank', bank?.bankName || null],
                ['Branch', bank?.branchName || null],
                ['Account holder', bank?.accountHolderName || null],
                [
                  'Account number',
                  bank?.accountNumber ? `•••• ${bank.accountNumber.slice(-4)}` : null,
                ],
                ['IFSC code', bank?.ifscCode || null],
              ]}
            />
          </FormSectionCard>
          <FormSectionCard icon="mdi:clock-outline" title="Attendance integration">
            <DetailRows
              rows={[
                ['Punch ID', identifiers?.punchId || null],
                ['Working hours per month', identifiers?.totalWorkingHourPerMonth],
              ]}
            />
          </FormSectionCard>
        </>
      )}
      {editor === 'details' && canEditDetails && (
        <PayrollProfileDetailsEditor
          employeeId={employeeId}
          initialValues={initialDetails}
          onClose={() => setEditor(null)}
        />
      )}
      {editor === 'policies' && canAssignPolicies && academicYearId && effective && (
        <PayrollProfilePolicyEditor
          key={`${employeeId}-${academicYearId}`}
          canReadLeavePolicies={can(hrLeavePolicyPermissions.view)}
          employeeId={employeeId}
          academicYearId={academicYearId}
          preview={effective}
          onClose={() => setEditor(null)}
        />
      )}
    </Stack>
  );
}

function StaffSalary({
  employeeId,
  month,
  origin,
  salary,
  canManageSalary,
  canReadSalary,
  actionsDisabled,
}: {
  employeeId: string;
  month: string;
  origin: 'staff-profile' | 'staff-edit';
  salary: {
    currentData?: CompensationRevision | null;
    isLoading: boolean;
    isError: boolean;
    refetch: () => unknown;
  };
  canManageSalary: boolean;
  canReadSalary: boolean;
  actionsDisabled: boolean;
}) {
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const can = (permission: string) => hasGrantedPermission(permissions, permission);
  const prefetchSalaryEditor = useSalaryEditorPrefetch(employeeId);
  const revisions = useGetCompensationRevisionsQuery(employeeId, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
    skip: !employeeId || !canReadSalary,
  });
  const templateId = canReadSalary ? salary.currentData?.sourceSalaryTemplateId || '' : '';
  const template = useGetSalaryTemplateQuery(templateId, {
    skip: !templateId || !can(hrPermissions.payroll.settings.salaryTemplateActions.view),
  });
  const scheduled = (revisions.currentData?.items || [])
    .filter((item) => item.isScheduled && item.status !== 'SUPERSEDED')
    .sort((a, b) => a.effectiveMonth.localeCompare(b.effectiveMonth));

  return (
    <FormSectionCard
      icon="mdi:cash-multiple"
      title="Salary"
      action={
        canManageSalary &&
        !salary.isError &&
        !salary.isLoading && (
          <Button
            component={RouterLink}
            href={staffSalaryEditorHref(employeeId, origin)}
            target="_blank"
            rel="noopener noreferrer"
            title="Opens salary setup in a new tab. Unsaved payroll changes stay in this tab."
            onMouseEnter={actionsDisabled ? undefined : prefetchSalaryEditor}
            onFocus={actionsDisabled ? undefined : prefetchSalaryEditor}
            size="small"
            variant="outlined"
            disabled={actionsDisabled}
          >
            {salary.currentData ? 'Change salary' : 'Set up salary'}
          </Button>
        )
      }
    >
      {origin === 'staff-edit' && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          Salary setup opens in a new tab. Keep this tab open to preserve unsaved payroll changes,
          then use Save &amp; Next when you return.
        </Typography>
      )}
      {!canReadSalary ? (
        <Typography variant="body2" color="text.secondary">
          You do not have permission to view salary.
        </Typography>
      ) : salary.isLoading ? (
        <SalarySkeleton />
      ) : salary.isError ? (
        <Alert
          severity="error"
          action={
            <Button size="small" onClick={() => salary.refetch()}>
              Retry
            </Button>
          }
        >
          Unable to load salary.
        </Alert>
      ) : salary.currentData ? (
        <EffectiveSalary revision={salary.currentData} templateName={template.currentData?.name} />
      ) : (
        <Typography variant="body2" color="text.secondary">
          No salary is effective for {fDate(`${month}-01`, 'MMM YYYY')}. Set up salary before
          processing payroll.
        </Typography>
      )}
      {canReadSalary &&
        (revisions.isLoading ? (
          <Skeleton aria-label="Loading scheduled salary changes" width="45%" />
        ) : revisions.isError ? (
          <Alert
            severity="warning"
            action={
              <Button size="small" onClick={() => revisions.refetch()}>
                Retry
              </Button>
            }
          >
            Scheduled salary changes could not be loaded.
          </Alert>
        ) : (
          scheduled.length > 0 && (
            <Box>
              <Typography variant="subtitle2">Scheduled changes</Typography>
              <DetailRows
                rows={scheduled.map((revision) => [
                  `From ${fDate(revision.effectiveMonth, 'MMM YYYY')}`,
                  `Gross ${formatCurrency(revision.grossSalary)} · Estimated net ${formatCurrency(revision.netSalary)}`,
                ])}
              />
            </Box>
          )
        ))}
      {can(`${hrPermissions.payroll.runPayroll}.View`) && (
        <Link href={hrPaths.payroll.runPayroll} variant="body2">
          One-time adjustments are managed in monthly payroll
        </Link>
      )}
    </FormSectionCard>
  );
}
