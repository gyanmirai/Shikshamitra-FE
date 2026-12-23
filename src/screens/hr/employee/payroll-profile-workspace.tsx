import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';
import type { PayrollProfileDetails } from 'src/redux/hr/employee-payroll-profile-api';

import dayjs from 'dayjs';
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { fDate } from 'src/utils/format-time';
import { formatCurrency } from 'src/utils/cureencyFormater';
import { hasGrantedPermission } from 'src/utils/permissions';
import { HrNotice } from 'src/screens/hr/components/hr-notice';
import { RouterLink } from 'src/routes/components/router-link';
import { hrPaths, hrPermissions } from 'src/constants/hr-menus';
import { toDateOnly, formatDateOnly } from 'src/utils/date-only';
import { useGetBankDetailsQuery } from 'src/redux/hr/employeeApi';
import { FormSectionCard } from 'src/components/form-section-card';
import { useGetSalaryTemplateQuery } from 'src/redux/hr/salary-template-api';
import { hrLeavePolicyPermissions } from 'src/constants/hr-policy-permissions';
import { useGetPolicyAssignmentPreviewQuery } from 'src/redux/hr/hr-policy-api';
import { Box, Link, Alert, Stack, Button, Divider, Skeleton, Typography } from '@mui/material';
import {
  useGetCompensationRevisionsQuery,
  useGetEffectiveCompensationRevisionQuery,
} from 'src/redux/hr/compensation-revision-api';

import { staffSalaryEditorHref } from './payroll-profile-utils';
import { StatutoryProfileEditor } from './statutory-profile-editor';
import { EmployeeEsiDetails } from '../payroll/setting/employee-esi-details';
import { PayrollProfilePolicyEditor } from './payroll-profile-policy-editor';
import { PayrollProfileDetailsEditor } from './payroll-profile-details-editor';
import { useSalaryEditorPrefetch } from '../payroll/structure/use-salary-editor-prefetch';
import {
  DetailRows,
  SalarySummary,
  SalarySkeleton,
  SalaryBreakdown,
  DetailRowsSkeleton,
} from './payroll-profile-details';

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
  const prefetchSalaryEditor = useSalaryEditorPrefetch(employeeId);
  const academicYear = useSelector((state: RootState) => state.globalState.currentYear);
  const academicYearId = academicYear?.id;
  const can = (permission: string) => hasGrantedPermission(permissions, permission);
  const canManageSalary = can(hrPermissions.payroll.compensationRevisionActions.manage);
  const canReadSalary =
    canManageSalary || can(hrPermissions.payroll.compensationRevisionActions.view);
  const canReadPolicies = can(hrPermissions.policyActions.view);
  const canAssignPolicies =
    can(hrPermissions.policyActions.assign) && can(hrPermissions.policyActions.previewImpact);
  const canEditDetails =
    can(`${hrPermissions.employee.list}.Edit`) &&
    can(hrPermissions.payroll.payrollStructureActions.add);
  const [editor, setEditor] = useState<'details' | 'policies' | null>(null);
  const today = dayjs();
  const month = today.format('YYYY-MM');
  const todayDate = today.format('YYYY-MM-DD');
  const yearStart = toDateOnly(academicYear?.startDate);
  const yearEnd = toDateOnly(academicYear?.endDate);
  const policyDate = yearStart && todayDate < yearStart ? yearStart : todayDate;
  const resolvedPolicyDate = yearEnd && policyDate > yearEnd ? yearEnd : policyDate;
  const queryOptions = { skip: !employeeId, refetchOnMountOrArgChange: true, refetchOnFocus: true };
  const details = useGetBankDetailsQuery(employeeId, queryOptions);
  const salary = useGetEffectiveCompensationRevisionQuery(
    { employeeId, month },
    { ...queryOptions, skip: !employeeId || !canReadSalary }
  );
  const revisions = useGetCompensationRevisionsQuery(employeeId, {
    ...queryOptions,
    skip: !employeeId || !canReadSalary,
  });
  const policies = useGetPolicyAssignmentPreviewQuery(
    { employeeId, academicYearId, date: resolvedPolicyDate },
    { ...queryOptions, skip: !employeeId || !academicYearId || !canReadPolicies }
  );
  const templateId = salary.data?.sourceSalaryTemplateId || '';
  const template = useGetSalaryTemplateQuery(templateId, {
    skip: !templateId || !can(hrPermissions.payroll.settings.salaryTemplateActions.view),
  });
  const scheduled = (revisions.data?.items || [])
    .filter((item) => item.isScheduled && item.status !== 'SUPERSEDED')
    .sort((a, b) => a.effectiveMonth.localeCompare(b.effectiveMonth));
  const bank = details.data?.bankDetails;
  const identifiers = details.data?.salaryDetails;
  const initialDetails: PayrollProfileDetails = {
    bankDetails: {
      bankName: bank?.bankName || '',
      branchName: bank?.branchName || '',
      accountHolderName: bank?.accountHolderName || '',
      accountNumber: bank?.accountNumber || '',
      ifscCode: bank?.ifscCode || '',
    },
    statutoryIdentifiers: {
      epfNumber: identifiers?.epfNumber || '',
      uanNumber: identifiers?.uanNumber || '',
    },
    attendanceIntegration: {
      punchId: identifiers?.punchId || '',
      totalWorkingHourPerMonth: identifiers?.totalWorkingHourPerMonth ?? null,
    },
  };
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
              {salary.data ? 'Change salary' : 'Set up salary'}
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
        ) : salary.data ? (
          <>
            <SalarySummary revision={salary.data} />
            <DetailRows
              rows={[
                ['Effective from', fDate(salary.data.effectiveMonth, 'MMM YYYY')],
                [
                  'Salary template',
                  templateId
                    ? `${template.data?.name || 'Assigned template'}${salary.data.sourceSalaryTemplateVersion ? ` · Version ${salary.data.sourceSalaryTemplateVersion}` : ''}`
                    : 'No template reference',
                ],
              ]}
            />
            <Typography variant="caption" color="text.secondary">
              Payroll uses current registration, rules, attendance and adjustments. This saved net
              estimate excludes monthly attendance effects and one-time adjustments.
            </Typography>
            <Divider />
            <SalaryBreakdown revision={salary.data} />
          </>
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
      {(canReadSalary || can(hrPermissions.payroll.settings.statutorySchemes)) && (
        <FormSectionCard
          icon="mdi:shield-check-outline"
          title="PF and ESIC"
          action={<EmployeeEsiDetails employeeId={employeeId} employeeName={employeeName} />}
        >
          <StatutoryProfileEditor
            employeeId={employeeId}
            grossSalary={salary.data?.grossSalary}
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
          <>
            <Typography variant="body2">
              {effective.policySource === 'employee'
                ? 'Employee-specific assignment'
                : 'Organization policies'}
              {effective.matchedTargetDisplayName ? ` · ${effective.matchedTargetDisplayName}` : ''}
            </Typography>
            <DetailRows
              rows={[
                ['Resolved for', formatDateOnly(effective.date, 'DD MMM YYYY')],
                ...(effective.assignment?.effectiveFrom
                  ? [
                      [
                        'Assignment effective from',
                        formatDateOnly(effective.assignment.effectiveFrom, 'DD MMM YYYY'),
                      ] satisfies [string, string],
                    ]
                  : []),
                ['Payroll policy', effective.payrollPolicy?.name || 'Not assigned'],
                ['Attendance policy', effective.attendancePolicy?.name || 'Not assigned'],
                [
                  'Leave policy',
                  effective.leavePolicy?.policyTitle ||
                    effective.leavePolicy?.name ||
                    'Not assigned',
                ],
                ['Payroll calendar', effective.payrollWorkCalendarPolicy?.name || 'Not assigned'],
                [
                  'Attendance calendar',
                  effective.attendanceWorkCalendarPolicy?.name || 'Not assigned',
                ],
              ]}
            />
          </>
        ) : (
          <Typography variant="body2">No applicable policies found.</Typography>
        )}
      </FormSectionCard>
      {detailsContent && details.isError && details.data && (
        <Alert severity="warning">Unable to refresh details. Your edits are preserved.</Alert>
      )}
      {details.isLoading ? (
        <>
          <FormSectionCard icon="mdi:bank-outline" title="Bank details">
            <DetailRowsSkeleton label="Loading bank details" rows={5} />
          </FormSectionCard>
          <FormSectionCard icon="mdi:clock-outline" title="Attendance integration">
            <DetailRowsSkeleton label="Loading attendance integration" rows={2} />
          </FormSectionCard>
        </>
      ) : details.isError && (!detailsContent || !details.data) ? (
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
      ) : detailsContent ? (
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
