import type { EffectiveEmployeePolicies } from 'src/redux/hr/hr-policy-contracts';
import type { CompensationRevision } from 'src/redux/hr/compensation-revision-api';
import type { PayrollProfileDetails } from 'src/redux/hr/employee-payroll-profile-api';

import { fDate } from 'src/utils/format-time';
import { Divider, Typography } from '@mui/material';
import { formatDateOnly } from 'src/utils/date-only';

import { DetailRows, SalarySummary, SalaryBreakdown } from './payroll-profile-details';

export function EffectiveSalary({
  revision,
  templateName,
}: {
  revision: CompensationRevision;
  templateName?: string | null;
}) {
  return (
    <>
      <SalarySummary revision={revision} />
      <DetailRows
        rows={[
          ['Effective from', fDate(revision.effectiveMonth, 'MMM YYYY')],
          [
            'Salary template',
            revision.sourceSalaryTemplateId
              ? `${templateName || 'Assigned template'}${revision.sourceSalaryTemplateVersion ? ` · Version ${revision.sourceSalaryTemplateVersion}` : ''}`
              : 'No template reference',
          ],
        ]}
      />
      <Typography variant="caption" color="text.secondary">
        Payroll uses current registration, rules, attendance and adjustments. This saved net
        estimate excludes monthly attendance effects and one-time adjustments.
      </Typography>
      <Divider />
      <SalaryBreakdown revision={revision} />
    </>
  );
}

export function AssignedPolicies({ effective }: { effective: EffectiveEmployeePolicies }) {
  return (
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
            effective.leavePolicy?.policyTitle || effective.leavePolicy?.name || 'Not assigned',
          ],
          ['Payroll calendar', effective.payrollWorkCalendarPolicy?.name || 'Not assigned'],
          ['Attendance calendar', effective.attendanceWorkCalendarPolicy?.name || 'Not assigned'],
        ]}
      />
    </>
  );
}

export function payrollProfileInitialValues(
  bank?: Partial<PayrollProfileDetails['bankDetails']> | null,
  identifiers?: Partial<
    PayrollProfileDetails['statutoryIdentifiers'] & PayrollProfileDetails['attendanceIntegration']
  > | null
): PayrollProfileDetails {
  return {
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
}
