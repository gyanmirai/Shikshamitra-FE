'use client';

import type { PayrollCycle } from 'src/redux/hr/hrOperationalDashboardApi';

import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import { PAYROLL_ISSUE_LABELS } from 'src/constants/payroll-issues';
import { Box, Link, Stack, Button, Typography } from '@mui/material';
import {
  plural,
  formatCount,
  issuedPayslips,
  DashboardSection,
} from 'src/screens/hr/components/dashboard';

export type PayrollFixLinks = {
  attendance?: string;
  salaryStructure?: string;
  policies?: string;
  /** Opens the register filtered to one issue. Omitted when the register is not available. */
  registerForIssue?: (code: string) => string;
};

const describeIssue = (code: string) => {
  const issue = Object.hasOwn(PAYROLL_ISSUE_LABELS, code) ? PAYROLL_ISSUE_LABELS[code] : undefined;
  return issue
    ? { label: issue.label.replace(/[.!?]$/, ''), guidance: issue.guidance }
    : {
        label: 'Another payroll setup issue',
        guidance: 'Open the register to see the affected staff.',
      };
};

// The shared labels for these read as instructions, which would mislead on a link to staff.
const staffLinkLabels: Record<string, string> = {
  NO_ATTENDANCE: 'No attendance recorded',
  PAYROLL_DAY_COVERAGE_REQUIRED: 'Some days not covered',
};

/** Opens the affected staff. A cause made of several issues names each one. */
function CauseStaffLinks({
  title,
  issues,
  registerForIssue,
}: {
  title: string;
  issues: PayrollCycle['blockingIssues'];
  registerForIssue: PayrollFixLinks['registerForIssue'];
}) {
  if (!registerForIssue || issues.length === 0) return null;
  return (
    <Stack direction="row" flexWrap="wrap" columnGap={2}>
      {issues.map(({ code, count }) => (
        <Link
          key={code}
          component={RouterLink}
          href={registerForIssue(code)}
          variant="body2"
          color="inherit"
          underline="always"
          aria-label={issues.length === 1 ? `See staff: ${title}` : undefined}
          sx={{ py: { xs: 1, md: 0.25 }, display: 'inline-block' }}
        >
          {issues.length === 1
            ? 'See staff'
            : `${staffLinkLabels[code] ?? describeIssue(code).label} (${formatCount(count)})`}
        </Link>
      ))}
    </Stack>
  );
}

/** Groups what stops a payslip from being locked by where it gets fixed. */
export function PayrollIssuesCard({
  cycle,
  links,
}: {
  cycle: PayrollCycle;
  links: PayrollFixLinks;
}) {
  const causes = [
    {
      key: 'attendance',
      codes: ['NO_ATTENDANCE', 'PAYROLL_DAY_COVERAGE_REQUIRED'],
      count: cycle.missingAttendanceCount,
      icon: 'mdi:calendar-alert-outline',
      title: 'Attendance is incomplete',
      detail: 'Mark each scheduled day or record approved leave.',
      action: 'Review attendance',
      href: links.attendance,
    },
    {
      key: 'salary',
      codes: ['MISSING_SALARY_STRUCTURE'],
      count: cycle.missingSalaryStructureCount,
      icon: 'mdi:wallet-outline',
      title: 'No salary structure',
      detail: 'Complete salary setup before calculating again.',
      action: 'Review salary setup',
      href: links.salaryStructure,
    },
    {
      key: 'policy',
      codes: [
        'ESI_POLICY_REQUIRED',
        'PAYROLL_POLICY_CONFIGURATION',
        'ATTENDANCE_SALARY_DEDUCTION_CONFIGURATION',
      ],
      count: cycle.policyConfigurationIssueCount,
      icon: 'mdi:cog-outline',
      title: 'Payroll policy needs setup',
      detail: 'Check the policy and which staff it is assigned to.',
      action: 'Review payroll policies',
      href: links.policies,
    },
  ].filter((cause) => cause.count > 0);
  const issuesFor = (codes: string[]) =>
    cycle.blockingIssues.filter(({ code }) => codes.includes(code));
  const coveredCodes = causes.flatMap(({ codes }) => codes);
  // A cause already states these, so listing them again would count the same staff twice.
  const otherIssues = cycle.blockingIssues.filter(({ code }) => !coveredCodes.includes(code));
  const settled = cycle.runState === 'Current' || issuedPayslips(cycle) === cycle.staffCount;
  const clear = causes.length === 0 && cycle.blockingIssues.length === 0;

  return (
    <DashboardSection
      icon="mdi:clipboard-alert-outline"
      title="What’s Blocking Payslips"
      description={
        cycle.blockedCount > 0
          ? `${plural(cycle.blockedCount, 'staff member')} cannot be locked yet`
          : undefined
      }
    >
      {clear ? (
        <Typography variant="body2" color="text.secondary">
          {cycle.staffCount === 0
            ? 'There is nobody to pay this month.'
            : cycle.underReview > 0
              ? 'Open Salary payments and select Under review. Do not repeat a disputed transfer.'
              : settled
                ? 'Nothing is blocking this month.'
                : 'Issues appear here once payroll is calculated with the latest records.'}
        </Typography>
      ) : (
        <Stack spacing={1.5}>
          {causes.map((cause) => (
            <Stack
              key={cause.key}
              direction="row"
              gap={1.5}
              sx={{ '& + &': { pt: 1.5, borderTop: 1, borderColor: 'divider' } }}
              alignItems="flex-start"
              flexWrap={{ xs: 'wrap', sm: 'nowrap' }}
            >
              <Iconify
                aria-hidden
                icon={cause.icon}
                width={20}
                sx={{ mt: 0.25, flexShrink: 0, color: 'text.secondary' }}
              />
              <Box sx={{ minWidth: 0, flex: { xs: '1 1 calc(100% - 32px)', sm: 1 } }}>
                <Typography variant="subtitle2">
                  {cause.title} ({formatCount(cause.count)})
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {cause.detail}
                </Typography>
                <CauseStaffLinks
                  title={cause.title}
                  issues={issuesFor(cause.codes)}
                  registerForIssue={links.registerForIssue}
                />
              </Box>
              {cause.href && (
                <Button
                  component={RouterLink}
                  href={cause.href}
                  size="small"
                  variant="outlined"
                  sx={{ flexShrink: 0, ml: { xs: 4, sm: 0 } }}
                >
                  {cause.action}
                </Button>
              )}
            </Stack>
          ))}
          {otherIssues.length > 0 && (
            <Box component="ul" aria-label="Other issues" sx={{ p: 0, m: 0, listStyle: 'none' }}>
              {otherIssues.map(({ code, count }) => {
                const { label, guidance } = describeIssue(code);
                return (
                  <Box
                    component="li"
                    key={code}
                    sx={{
                      py: 1,
                      gap: 2,
                      display: 'flex',
                      justifyContent: 'space-between',
                      borderTop: 1,
                      borderColor: 'divider',
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      {links.registerForIssue ? (
                        <Link
                          component={RouterLink}
                          href={links.registerForIssue(code)}
                          variant="body2"
                          color="inherit"
                          underline="always"
                          sx={{ py: { xs: 1, md: 0 }, display: 'inline-block' }}
                        >
                          {label}
                        </Link>
                      ) : (
                        <Typography variant="body2">{label}</Typography>
                      )}
                      {guidance && (
                        <Typography variant="body2" color="text.secondary">
                          {guidance}
                        </Typography>
                      )}
                    </Box>
                    <Typography variant="subtitle2" sx={{ flexShrink: 0 }}>
                      {formatCount(count)}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          )}
        </Stack>
      )}
    </DashboardSection>
  );
}
