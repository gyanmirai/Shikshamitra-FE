/* eslint-disable import/no-extraneous-dependencies, no-await-in-loop, no-restricted-syntax */
import type { EsiPolicy, EsiPolicyVersionInput } from 'src/redux/hr/esi-policy-api';

import { test, expect, type Page } from '@playwright/test';
import { defaultToastPreferences } from 'src/components/toast/toast-preferences';

const statutorySettings = '/hr/payroll/setting/statutory-schemes';
const esiPoliciesEndpoint = '/payroll/statutory-schemes/esi/policies';
const esiBasicComponent = '22222222-2222-2222-2222-222222222222';
const defaultEsiPolicy: EsiPolicy = {
  id: 'default-esic',
  name: 'Standard ESIC',
  code: 'STANDARD_ESIC',
  isDefault: true,
  isArchived: false,
  concurrencyStamp: 'policy-stamp',
  versions: [
    {
      id: 'default-esic-v1',
      schemeCode: 'ESI',
      jurisdictionCode: 'IN',
      version: 1,
      effectiveFrom: '2026-10-01T00:00:00Z',
      employeePercentage: 0.75,
      employerPercentage: 3.25,
      standardWageCeiling: 21000,
      disabilityWageCeiling: 25000,
      employeeShareDailyWageExemption: 176,
      establishmentThreshold: 10,
      exclusionCapPercentage: 50,
      inKindCapPercentage: 15,
      roundingPolicy: 'NextHigherRupee',
      sourceUrl: 'https://example.test/esic',
      sourceVerifiedOn: '2026-10-01',
    },
  ],
};

const year = {
  id: '11111111-1111-1111-1111-111111111111',
  name: '2026-27',
  startDate: '2026-06-01',
  endDate: '2027-05-31',
};
const permissions = [
  'ShikshaMitra.Module.HR',
  'ShikshaMitra.Module.HR.Payroll',
  'ShikshaMitra.Module.HR.Payroll.Settings',
  'HR.PayrollManagement.Overview',
  'HR.PayrollManagement.Dashboard',
  'HR.PayrollManagement.RunPayroll',
  'HR.PayrollManagement.GenerateSalarySlip',
  'HR.PayrollManagement.PayrollStructure',
  'HR.PayrollManagement.Settings.EarningComponents',
  'HR.PayrollManagement.Settings.DeductionComponents',
  'HR.PayrollManagement.Settings.PfRule',
  'HR.PayrollManagement.Settings.ProfessionalTax',
  'HR.PayrollManagement.Settings.SalaryTemplates',
  'HR.PayrollManagement.Settings.StatutorySchemes',
  'HR.PayrollManagement.Settings.StatutorySchemes.Edit',
  'HR.PayrollManagement.Settings.StatutorySchemes.Activate',
  'HR.PayrollManagement.Settings.SalaryTemplates.Add',
].flatMap((name) => [name, `${name}.View`, `${name}.Add`, `${name}.Edit`]);
permissions.push(
  'HR.Dashboard.View',
  'HR.PayrollManagement.CompensationRevisions.View',
  'ShikshaMitra.Module.HR.Policies',
  'HR.Policies.Payroll',
  'HR.Policies.View',
  'HR.PayrollManagement.RunPayroll.Adjustments',
  'HR.PayrollManagement.RunPayroll.Lock',
  'HR.PayrollManagement.RunPayroll.ViewAudit'
);
permissions.push('HR.PayrollManagement.Settings.StatutorySchemes.ConfigureCalculation');
const readiness = {
  month: '2026-10',
  employeeCount: 3,
  snapshotCount: 3,
  reviewedCount: 1,
  lockedCount: 0,
  attendanceFoundCount: 3,
  missingAttendanceCount: 0,
  missingSalaryStructureCount: 2,
  policyConfigurationIssueCount: 1,
  canPreview: true,
  canLock: false,
  netPayTotal: 45000,
  blockingIssues: ['Two staff need salary setup.'],
  recommendedActions: [],
};

async function mockPayroll(
  page: Page,
  options: {
    failReadiness?: boolean;
    delayDashboard?: boolean;
    zeroTaxRange?: boolean;
    missingPfBasis?: boolean;
    needsManualTds?: boolean;
    salaryPayments?: boolean;
    pendingReview?: boolean;
    withAdjustment?: boolean;
    esiEnabled?: boolean;
    denyCalculation?: boolean;
    academicYearResponse?: Promise<void>;
  } = {}
) {
  const grants = options.salaryPayments
    ? [...permissions, 'HR.Employee.EmployeeList.Edit', 'Finance.Accounts.Reconciliation.View', 'Finance.Accounts.Reconciliation.Add']
    : permissions;
  const previewMonth = options.needsManualTds ? '2027-04' : readiness.month;
  let esiVersion = {
    id: 'ui-esic',
    enabled: Boolean(options.esiEnabled),
    registrationNumber: null,
    coveredSince: null,
    effectiveMonth: '2026-10',
    concurrencyStamp: 'ui-stamp',
    isCancelled: false,
    calculationSettings: {
      eligibilityBasis: 'CLASSIFIED_EARNINGS',
      calculationBasis: 'CLASSIFIED_EARNINGS',
    },
  };
  const esiPolicies = [defaultEsiPolicy];
  const reviewed = new Set<string>();
  const activity: {
    id: string;
    actionLabel: string;
    summary: string;
    actorDisplayName: string;
    occurredAt: string;
  }[] = [];
  await page.clock.setFixedTime(new Date('2026-10-09T04:00:00Z'));
  await page.addInitScript((academicYear) => {
    localStorage.setItem(
      'persist:root',
      JSON.stringify({
        globalState: JSON.stringify({
          currentYear: academicYear ?? {},
          currentBoard: {},
          currentMedium: {},
        }),
        _persist: JSON.stringify({ version: -1, rehydrated: true }),
      })
    );
    localStorage.setItem('onboarding_completed', 'true');
  }, options.academicYearResponse ? null : year);
  await page.route('**/api/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    let body: unknown = { items: [], totalCount: 0 };
    let status = 200;
    if (path.endsWith('/auth/session'))
      body = {
        accessToken: 'payroll-ui-e2e-only',
        expires: '2099-01-01T00:00:00Z',
        profile: { sub: 'payroll-ui-reviewer', name: 'Payroll UI Reviewer', role: 'admin' },
      };
    else if (path.endsWith('/me/preferences')) body = { toast: defaultToastPreferences };
    else if (path.endsWith('/host/session-context'))
      body = {
        permissions: grants.map((name) => ({
          name,
          isGranted: !(options.denyCalculation && name.endsWith('.ConfigureCalculation')),
        })),
        accountMode: 'tenant',
        tenantId: '11111111-1111-1111-1111-111111111111',
        setupCompleted: true,
        canManageSetup: false,
        canViewTenants: false,
        canCreateTenants: false,
        canUpdateTenants: false,
        canManageTenantStatus: false,
      };
    else if (path.includes('academic-year')) {
      await options.academicYearResponse;
      body = { items: [year], totalCount: 1 };
    }
    else if (path.endsWith('/hr/setup-readiness')) body = { isReady: true, checks: [] };
    else if (path.includes('user-scope-hierarchy'))
      body = { userId: 'payroll-ui-reviewer', isAdmin: true, accessibleHierarchy: [] };
    else if (path.endsWith('/payroll/run/overview')) {
      if (options.delayDashboard) await new Promise((resolve) => setTimeout(resolve, 1500));
      if (options.failReadiness) status = 500;
      const month = new URL(route.request().url()).searchParams.get('month');
      body = options.failReadiness
        ? { error: { message: 'Payroll could not be loaded.' } }
        : {
            month,
            generatedAt: '2026-10-09T04:00:00Z',
            capabilities: {
              canViewCycle: true,
              canViewWorkingAmounts: true,
              canViewIssuedAmounts: true,
            },
            cycle: {
              staffCount: 3,
              notCalculated: 0,
              toReview: 2,
              reviewed: 1,
              submitted: 0,
              issued: 0,
              paid: 0,
              underReview: 0,
              blockedCount: 3,
              missingAttendanceCount: 0,
              missingSalaryStructureCount: readiness.missingSalaryStructureCount,
              policyConfigurationIssueCount: readiness.policyConfigurationIssueCount,
              blockingIssues: [],
              runState: 'Current',
              lastCalculatedAt: '2026-10-09T03:30:00Z',
            },
            amounts: { workingNetPay: readiness.netPayTotal, issuedNetPay: 0, paidNetPay: 0, underReviewNetPay: 0 },
            trend: [{ month, staffCount: 0, netPay: 0 }],
          };
    } else if (path.endsWith('/payroll/run/funding-options')) {
      body = [
        {
          id: 'fixture-payroll-bank',
          name: 'School payroll bank',
          isDefault: true,
          openingBalance: 1_000_000,
          credits: 0,
          debits: 0,
          availableBalance: 1_000_000,
        },
      ];
    } else if (path.endsWith('/payroll/run/adjustments/earning-options')) {
      body = [{ id: 'bonus', name: 'Performance bonus' }];
    } else if (path.endsWith('/payroll/run/reviews')) {
      const selected = route.request().postDataJSON().employeeIds as string[];
      const mark = route.request().method() === 'POST';
      selected.forEach((id) => {
        if (mark) reviewed.add(id);
        else reviewed.delete(id);
      });
      const message = mark
        ? `Marked ${selected.length} as reviewed.`
        : `Removed review from ${selected.length} staff.`;
      activity.unshift({
        id: String(activity.length + 1),
        actionLabel: mark ? 'Reviewed' : 'Review removed',
        summary: message,
        actorDisplayName: 'Payroll UI Reviewer',
        occurredAt: '2026-10-09T04:00:00Z',
      });
      body = { message, employeesProcessed: selected.length };
    } else if (path.endsWith('/hr/audit-events')) {
      body = { items: activity, totalCount: activity.length };
    } else if (path.endsWith('/payroll/statutory-profile/readiness')) {
      body = {
        items: [
          {
            employeeId: 'pf-staff',
            employeeCode: 'PF001',
            employeeName: 'PF Test Staff',
            applyPf: true,
            applyEsic: true,
            pfNumberPresent: false,
            esicNumberPresent: true,
          },
        ],
        totalCount: 1,
      };
    } else if (path.endsWith('/payroll/run/approval-settings')) {
      body = { mode: 'Legacy', version: 0, approverId: null, allowSelfFinalization: false };
    } else if (path.endsWith('/payroll/run/submissions/summary')) {
      body = { totalCount: 0, pendingSections: 0, pendingApprovals: 0, hasCorrections: false };
    } else if (path.endsWith('/payroll/run/submissions') || path.endsWith('/undecided-leave')) {
      body = [];
    } else if (path.endsWith('/payroll/pf-rules/coverage')) {
      body = { hasSchoolWideScope: true, history: [] };
    } else if (path.includes('/payroll/run/previews') || path.endsWith('/payroll/run/register')) {
      if (options.failReadiness) {
        status = 500;
        body = { error: { message: 'Readiness could not be loaded.' } };
      } else if (path.endsWith('/employees') || path.endsWith('/register'))
        body = {
          previewLookup: {
            currentRun: new URL(route.request().url()).searchParams.get('month') === previewMonth
              ? {
                  id: 'ui-preview',
                  month: previewMonth,
                  academicYearId: year.id,
                  status: 'SUCCEEDED',
                  employeeCount: 3,
                  completedEmployees: 3,
                  isCurrent: true,
                }
              : null,
          },
          previewRunId: 'ui-preview',
          isCurrent: true,
          isGenerated: false,
          totalCount: options.missingPfBasis ? 2 : 0,
          currentPage: 0,
          pageSize: 25,
          items: options.missingPfBasis
            ? [
                {
                  employeeId: 'ready-staff',
                  payrollAdjustments: options.withAdjustment
                    ? [{ id: 'bonus', name: 'Bonus', amount: 100, isEarning: true, reason: 'Shift' }]
                    : [],
                  employeeName: 'Ready Test Staff',
                  employeeIdentifier: 'READY001',
                  totalWorkingDays: 22,
                  payableDays: 22,
                  fullGrossSalary: 10000,
                  grossSalary: 10000,
                  totalEarnings: 10000,
                  netPay: 10000,
                  reviewStatus:
                    !options.pendingReview || reviewed.has('ready-staff') ? 'REVIEWED' : 'PENDING',
                  issueCodes: options.needsManualTds ? ['TDS_RULES_UNAVAILABLE'] : [],
                },
                {
                  employeeId: 'pf-staff',
                  employeeName: 'PF Test Staff',
                  employeeIdentifier: 'PF001',
                  totalWorkingDays: 22,
                  payableDays: 22,
                  fullGrossSalary: 10000,
                  grossSalary: 10000,
                  totalEarnings: 10000,
                  netPay: 10000,
                  reviewStatus:
                    !options.pendingReview || reviewed.has('pf-staff') ? 'REVIEWED' : 'PENDING',
                  issueCodes: ['PF_WAGE_BASIS_REQUIRED'],
                },
              ]
            : [],
          readiness: options.missingPfBasis
            ? { ...readiness, blockingIssues: ['PF_WAGE_BASIS_REQUIRED'] }
            : readiness,
        };
      else
        body = {
          id: 'ui-preview',
          month: previewMonth,
          academicYearId: year.id,
          status: 'SUCCEEDED',
          employeeCount: 3,
          completedEmployees: 3,
          isCurrent: true,
          errorCode: null,
          errorMessage: null,
        };
    } else if (path.includes('/esi/configuration')) {
      if (route.request().method() === 'PUT') {
        esiVersion = {
          ...esiVersion,
          ...route.request().postDataJSON(),
          concurrencyStamp: 'saved-stamp',
        };
      }
      body = {
        hasSchoolWideScope: true,
        suggestedEffectiveMonth: '2026-10',
        history: [esiVersion],
        current: esiVersion,
      };
    } else if (path.endsWith(`${esiPoliciesEndpoint}/options`)) {
      body = esiPolicies.filter((policy) => !policy.isArchived);
    } else if (path.endsWith(esiPoliciesEndpoint)) {
      if (route.request().method() === 'POST') {
        const payload = route.request().postDataJSON() as EsiPolicyVersionInput & {
          name: string;
          code: string;
        };
        const policy: EsiPolicy = {
          id: 'created-esic',
          name: payload.name,
          code: payload.code,
          isDefault: false,
          isArchived: false,
          concurrencyStamp: 'created-policy-stamp',
          versions: [
            {
              ...payload,
              id: 'created-esic-v1',
              schemeCode: 'ESI',
              jurisdictionCode: 'IN',
              version: 1,
            },
          ],
        };
        esiPolicies.push(policy);
        body = policy;
      } else body = esiPolicies;
    } else if (path.endsWith('/esi/rule'))
      body = { employeePercentage: 0.75, employerPercentage: 3.25 };
    else if (path.endsWith('/esi/component-treatments'))
      body = [
        {
          componentId: esiBasicComponent,
          componentName: 'School Basic',
          treatment: 'Included',
        },
      ];
    else if (path.endsWith('/esi/attention'))
      body = { employeesNeedingAttention: 0, hasEarningClassificationIssue: false };
    else if (path.endsWith('/esi/impact-preview'))
      body = {
        items: [],
        totalCount: 0,
        summary: {
          employeeCount: 0,
          employeesNeedingAttention: 0,
          coveredEmployeeCount: 0,
          employeeContributionTotal: 0,
          employerContributionTotal: 0,
          canActivate: true,
          blockingIssues: [],
        },
      };
    else if (path.includes('professional-taxes'))
      body = {
        items: [
          {
            id: 'ui-tax',
            jurisdictionCode: 'IN-GJ',
            effectiveFrom: '2026-04-01',
            fromSalary: options.zeroTaxRange ? 0 : 12000,
            toSalary: options.zeroTaxRange ? 12000 : null,
            taxAmount: options.zeroTaxRange ? 0 : 200,
            isActive: true,
            deductInCessationMonth: true,
          },
        ],
        totalCount: 1,
      };
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });
}

async function expectCompactActions(page: Page, root = 'main', hasActions = true) {
  const buttons = page.locator(`${root} .MuiButton-root`);
  if (hasActions) await expect(buttons.first()).toBeVisible();
  await expect(async () => {
    const measured = await buttons.evaluateAll((elements) =>
      elements
        .map((element) => ({
          label: element.textContent?.trim(),
          height: element.getBoundingClientRect().height,
        }))
        .filter((button) => button.height > 0)
    );
    if (hasActions) expect(measured.length).toBeGreaterThan(0);
    for (const button of measured)
      expect(button.height, `${button.label} height`).toBeCloseTo(30, 0);
  }).toPass({ timeout: 15000 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
  ).toBe(true);
}

test('changing ESIC coverage reloads only matching staff rows', async ({ page }) => {
  await mockPayroll(page, { esiEnabled: true });
  const filtered = Promise.withResolvers<void>();
  let previewCalls = 0;
  await page.route('**/api/payroll/statutory-schemes/esi/impact-preview', async (route) => {
    previewCalls += 1;
    const { coverage } = route.request().postDataJSON();
    if (!coverage) return route.fallback();
    if (coverage === 'covered') {
      await filtered.promise;
      return route.fallback();
    }
    return route.fulfill({
      json: {
        items: [
          {
            employeeId: 'example',
            employeeName: 'Excluded staff',
            issues: [],
            isCovered: false,
            enrollmentStatus: 'NotCovered',
            statutoryWages: 0,
            employeeContribution: 0,
            employerContribution: 0,
          },
        ],
        totalCount: 1,
        summary: { employeesNeedingAttention: 0 },
      },
    });
  });
  const attention = page.waitForRequest('**/api/payroll/statutory-schemes/esi/attention?*');
  await page.goto(statutorySettings);
  const status = await attention;
  expect(status.method()).toBe('GET');
  expect(new URL(status.url()).searchParams.get('monthYear')).toBe('10-2026');
  await expect(page.getByText('No staff issues found for this payroll month.')).toBeVisible();
  expect(previewCalls).toBe(0);
  await page.getByRole('button', { name: 'Review Staff' }).click();
  const table = page.getByRole('table', { name: 'ESI staff impact table' });
  await expect(table.getByText('Excluded staff')).toBeVisible();
  expect(previewCalls).toBe(1);
  try {
    await page.getByText('All coverage decisions').click();
    await page.getByRole('option', { name: 'Covered', exact: true }).click();
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.getByText('Excluded staff')).toHaveCount(0);
    await expect(table.getByRole('columnheader').filter({ hasText: 'Enrollment' })).toBeVisible();
  } finally {
    filtered.resolve();
  }
  await expect(table).not.toHaveAttribute('aria-busy', 'true');
  await expect(table.getByText('Excluded staff')).toHaveCount(0);
});

test('searching registrations keeps the headings without a premature empty result', async ({
  page,
}) => {
  await mockPayroll(page, { missingPfBasis: true });
  const search = Promise.withResolvers<void>();
  await page.route('**/api/payroll/statutory-profile/readiness?*', async (route) => {
    if (!new URL(route.request().url()).searchParams.get('search')) return route.fallback();
    await search.promise;
    return route.fulfill({ json: { items: [], totalCount: 0 } });
  });
  await page.goto('/hr/payroll/run-payroll?month=2026-10&previewRunId=ui-preview');
  await expect(page.getByRole('row', { name: /PF Test Staff/ })).toBeVisible();
  await page.getByRole('button', { name: 'Payroll checks' }).click();
  await page.getByRole('button', { name: 'View registrations' }).click();
  const drawer = page.getByRole('dialog', { name: 'PF and ESIC Registration' });
  const table = drawer.getByRole('table');
  await expect(table.getByText('Number missing')).toBeVisible();
  try {
    await drawer.getByRole('textbox').fill('no match');
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.getByRole('columnheader').filter({ hasText: 'Staff name' })).toBeVisible();
    await expect(table.getByText(/No editable staff/)).toHaveCount(0);
  } finally {
    search.resolve();
  }
  await expect(table).not.toHaveAttribute('aria-busy', 'true');
  await expect(table.getByText('Number missing')).toHaveCount(0);
});

test.describe('Payroll settings recovery', () => {
  const unavailable = {
    status: 503,
    json: { error: { message: 'System.InvalidOperationException: SyntheticDiagnosticMarker' } },
  };

  test.beforeEach(async ({ page, baseURL }) => {
    const { origin } = new URL(baseURL!);
    await page.route('**/*', (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
    );
    await mockPayroll(page, { esiEnabled: true });
  });

  test('new professional tax rules require an explicit state or union territory', async ({
    page,
  }) => {
    await page.goto('/hr/payroll/setting/professional-tax');
    await page.getByRole('button', { name: 'Add tax range' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Add Tax Range' });
    const region = dialog.getByRole('combobox', { name: /Professional tax state/ });
    await expect(region).toBeEnabled();
    await expect(region).not.toHaveText(/Gujarat/);
    await region.click();
    await page.getByPlaceholder('Search state or union territory').fill('Karnataka');
    await page.getByRole('option', { name: /Karnataka/ }).click();
    await expect(region).toContainText('Karnataka');
  });

  test('reversed tax range blocks submission and a failed correction keeps the draft', async ({
    page,
  }) => {
    const writes: unknown[] = [];
    await page.route('**/professional-taxes/ui-tax', async (route) => {
      writes.push(route.request().postDataJSON());
      await route.fulfill(unavailable);
    });
    await page.goto('/hr/payroll/setting/professional-tax');
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    const editor = page.getByRole('dialog', { name: 'Edit Tax Range' });
    const upper = editor.getByRole('textbox', { name: 'To salary' });
    const submit = editor.getByRole('button', { name: 'Submit' });
    const endDate = editor.getByLabel('Effective to');
    await endDate.fill('2026-03-31');
    await upper.fill('11000');
    await submit.click();
    await expect(
      editor.getByText('Effective to must be on or after Effective from.')
    ).toBeVisible();
    await expect(
      editor.getByText('To salary must be greater than or equal to From salary.')
    ).toBeVisible();
    expect(writes).toHaveLength(0);
    await endDate.fill('2026-04-01');
    await upper.fill('12000');
    await submit.click();
    await page.getByRole('button', { name: 'Dismiss error' }).click();
    expect(writes).toEqual([
      expect.objectContaining({ fromSalary: 12000, toSalary: 12000, effectiveTo: '2026-04-01' }),
    ]);
    await expect(upper).toHaveValue('₹ 12,000');
    await expect(page.locator('body')).not.toContainText('SyntheticDiagnosticMarker');
  });

  test('ESIC policy creation keeps the draft and hides server diagnostics', async ({ page }) => {
    await page.route(`**${esiPoliciesEndpoint}`, (route) =>
      route.request().method() === 'POST' ? route.fulfill(unavailable) : route.fallback()
    );
    await page.goto(statutorySettings);
    await page.getByRole('tab', { name: 'ESIC Policies' }).click();
    await page.getByRole('button', { name: 'Create policy' }).click();
    const editor = page.getByRole('dialog', { name: 'Create ESIC Policy' });
    const name = editor.getByRole('textbox', { name: 'Policy name' });
    await name.fill('Trial policy');
    await editor.getByRole('textbox', { name: 'Policy code' }).fill('TRIAL');
    await editor.getByRole('textbox', { name: 'Source URL' }).fill('https://example.test/esic');
    await editor.getByRole('button', { name: 'Submit' }).click();
    await expect(page.getByText(/We could not confirm the ESIC policy save/)).toBeVisible();
    await expect(page.locator('body')).not.toContainText('SyntheticDiagnosticMarker');
    await expect(name).toHaveValue('Trial policy');
  });

  test('ESIC archive hides server diagnostics and rechecks dependencies', async ({ page }) => {
    const policy = { ...defaultEsiPolicy, id: 'custom', name: 'Custom ESI', isDefault: false };
    await page.route(`**${esiPoliciesEndpoint}`, (route) => route.fulfill({ json: [policy] }));
    let reviews = 0;
    await page.route(`**${esiPoliciesEndpoint}/custom/archive-review`, (route) => {
      reviews += 1;
      return route.fulfill({ json: { policy, canArchive: true, templates: [] } });
    });
    await page.route(`**${esiPoliciesEndpoint}/custom/archive`, (route) =>
      route.fulfill(unavailable)
    );
    await page.goto(statutorySettings);
    await page.getByRole('tab', { name: 'ESIC Policies' }).click();
    await page.getByRole('button', { name: 'More actions for Custom ESI' }).click();
    await page.getByText('Archive', { exact: true }).click();
    await page.getByRole('button', { name: 'Archive policy' }).click();
    await expect.poll(() => reviews).toBeGreaterThan(1);
    await expect(page.getByText(/We could not confirm the archive/)).toBeVisible();
    await expect(page.locator('body')).not.toContainText('SyntheticDiagnosticMarker');
  });
});

test.describe('Payroll interface consistency', () => {
  test('ESIC policy saves independent wage bases, contribution rates, and policy source', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockPayroll(page, { esiEnabled: true });
    await page.goto(statutorySettings);
    await page.getByRole('tab', { name: 'ESIC Policies' }).click();
    await page.getByRole('button', { name: 'Create policy' }).click();
    const editor = page.getByRole('dialog', { name: 'Create ESIC Policy' });
    await editor.getByRole('textbox', { name: 'Policy name' }).fill('Reviewed ESIC');
    await editor.getByRole('textbox', { name: 'Policy code' }).fill('REVIEWED_ESIC');
    await editor.getByText('Advanced calculation settings', { exact: true }).click();
    const eligibility = editor.getByRole('combobox', { name: /^Eligibility basis/ });
    const contribution = editor.getByRole('combobox', { name: /^Contribution basis/ });
    await eligibility.click();
    await page.getByRole('option', { name: 'Gross salary', exact: true }).click();
    await expect(contribution).toHaveText('Classified earnings');
    await contribution.click();
    await page.getByRole('option', { name: 'Salary component', exact: true }).click();
    await editor.getByRole('combobox', { name: 'Contribution component' }).click();
    await page.getByRole('option', { name: 'School Basic', exact: true }).click();
    await expect(eligibility).toHaveText('Gross salary');
    await expect(editor.getByRole('combobox', { name: 'Eligibility component' })).toHaveCount(0);
    await editor.getByRole('textbox', { name: 'Source URL' }).fill('https://example.test/esic/rules');
    const saved = page.waitForRequest(
      (request) => request.method() === 'POST' && request.url().endsWith(esiPoliciesEndpoint)
    );
    await editor.getByRole('button', { name: 'Submit', exact: true }).click();
    const input = (await saved).postDataJSON();
    expect(input).toMatchObject({
      name: 'Reviewed ESIC',
      code: 'REVIEWED_ESIC',
      effectiveFrom: '2026-11-01T00:00:00.000Z',
      sourceUrl: 'https://example.test/esic/rules',
      employeePercentage: 0.75,
      employerPercentage: 3.25,
    });
    expect(input.calculationSettings).toEqual({
      eligibilityBasis: 'GROSS',
      calculationBasis: 'COMPONENT',
      eligibilityComponentId: null,
      calculationComponentId: esiBasicComponent,
    });
    await expect(editor).toHaveCount(0);
    await expect(page.getByRole('row', { name: /Reviewed ESIC/ })).toContainText('0.75%');
  });

  test('ESIC school and policy edits require ConfigureCalculation even for an administrator', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockPayroll(page, { esiEnabled: true, denyCalculation: true });
    await page.goto(statutorySettings);
    const school = page.getByRole('tabpanel', { name: 'ESIC Setup' });
    await expect(school.getByRole('radio', { name: 'Calculate in ShikshaMitra' })).toBeDisabled();
    await expect(school.getByLabel('Changes effective from')).toBeDisabled();
    await expect(school.getByLabel('ESIC registration number')).toBeDisabled();
    await expect(school.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
    await page.getByRole('tab', { name: 'ESIC Policies' }).click();
    const policies = page.getByRole('tabpanel', { name: 'ESIC Policies' });
    await expect(policies.getByRole('button', { name: 'Create policy' })).toHaveCount(0);
    await expect(policies.getByRole('button', { name: 'New version of Standard ESIC' })).toHaveCount(0);
    await policies.getByRole('button', { name: 'Standard ESIC', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText('Standard ESIC');
  });

  for (const width of [390, 768, 1440]) {
    test(`ESIC school settings save the calculation mode at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await mockPayroll(page, { esiEnabled: true });
      await page.goto(statutorySettings);
      const enabled = page.getByRole('radio', { name: 'Calculate in ShikshaMitra' });
      await expect(enabled).toHaveAccessibleDescription(
        'Automatically calculate contributions for eligible staff.'
      );
      await expect(enabled).toBeChecked();
      await expect(page.getByText('Employee share 0.75%')).toBeVisible();
      await expect(page.getByText('School share 3.25%')).toBeVisible();
      await expect(page.getByLabel('ESIC registration number')).toBeVisible();
      const external = page.getByRole('radio', { name: 'Handle externally' });
      await external.check();
      await expect(page.getByText('Unsaved changes', { exact: true })).toBeVisible();
      await expect(page.getByLabel('ESIC registration number')).toHaveCount(0);
      const saved = page.waitForRequest(
        (request) => request.method() === 'PUT' && request.url().includes('/esi/configuration')
      );
      const save = page.getByRole('button', { name: 'Save', exact: true });
      await save.scrollIntoViewIfNeeded();
      await expect(save).toBeInViewport();
      await save.click();
      const input = (await saved).postDataJSON();
      expect(input).toMatchObject({ enabled: false, concurrencyStamp: 'ui-stamp' });
      expect(input.calculationSettings).toEqual({
        eligibilityBasis: 'CLASSIFIED_EARNINGS',
        calculationBasis: 'CLASSIFIED_EARNINGS',
      });
      await expect(page.getByText('Unsaved changes', { exact: true })).toHaveCount(0);
      await page.reload();
      await expect(enabled).not.toBeChecked();
      await expect(external).toBeChecked();
      await expectCompactActions(page);
    });
  }

  test.use({ storageState: { cookies: [], origins: [] } });
  const screens = [
    ['/hr/payroll', 'Payroll Overview'],
    ['/hr/payroll/dashboard', 'Payroll Overview'],
    ['/hr/payroll/run-payroll', 'Run Payroll'],
    ['/hr/payroll/payslip-generation', 'Monthly Payslips'],
    ['/hr/payroll/structure', 'Staff Salaries'],
    ['/hr/payroll/setting/earning-component', 'Earning Component'],
    ['/hr/payroll/setting/deduction-component', 'Deduction Component'],
    ['/hr/payroll/setting/pf', 'PF Rule'],
    ['/hr/payroll/setting/professional-tax', 'Professional tax'],
    ['/hr/payroll/setting/salary-templates', 'Salary Templates'],
    ['/hr/payroll/setting/salary-templates/new', 'Create Salary Template'],
    ['/hr/payroll/setting/statutory-schemes', 'Statutory Schemes'],
  ];
  for (const width of [390, 768, 1440]) {
    for (const mode of ['light', 'dark']) {
      test(`${mode} payroll actions and layouts at ${width}px @visual`, async ({ page }) => {
        test.setTimeout(240000);
        await page.setViewportSize({ width, height: width === 1440 ? 900 : 1024 });
        await page.addInitScript((colorScheme) => {
          localStorage.setItem('theme-mode', colorScheme);
          localStorage.setItem('app-settings', JSON.stringify({ colorScheme }));
        }, mode);
        await mockPayroll(page);
        for (const [path, heading] of screens) {
          await page.goto(path);
          await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
          if (path === '/hr/payroll' || path === '/hr/payroll/dashboard')
            await expect(page.getByText('No salary structure (2)')).toBeVisible();
          if (path.endsWith('/professional-tax'))
            await expect(page.getByText('No upper limit', { exact: true })).toBeVisible();
          await expectCompactActions(page, 'main', !path.endsWith('/structure'));
          await expect(page.locator('html')).toHaveAttribute('data-mui-color-scheme', mode);
          await page.screenshot({
            path: `.artifacts/payroll-ui/${mode}-${width}-${path.split('/').pop() || 'overview'}.png`,
            fullPage: true,
          });
        }
      });
    }
  }

  test('desktop payroll overview keeps one navigation action and a single-line refresh', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await mockPayroll(page);
    await page.goto('/hr/payroll');
    const main = page.getByRole('main');
    await expect(main.getByText('No salary structure (2)')).toBeVisible();
    await expect(main.getByRole('link', { name: 'Open payroll', exact: true })).toHaveCount(1);
    const refresh = main.getByRole('button', { name: 'Refresh', exact: true });
    await expect(refresh).toBeVisible();
    expect(await refresh.evaluate((button) => button.scrollHeight <= button.clientHeight)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('overview-1280.png'), animations: 'disabled' });
  });

  test('readiness blockers lead to salary setup and payroll policy workflows', async ({ page }) => {
    await mockPayroll(page);
    await page.goto(`/hr/payroll?month=${readiness.month}`);
    await expect(page.getByText('No salary structure (2)')).toBeVisible();
    await expect(page.getByText('Payroll policy needs setup (1)')).toBeVisible();
    const salarySetup = page.getByRole('link', { name: 'Review salary setup' });
    await expect(salarySetup).toHaveAttribute('href', `/hr/payroll/structure?month=${readiness.month}`);
    await expect(page.getByRole('link', { name: 'Review payroll policies' })).toHaveAttribute(
      'href',
      '/hr/payrollPolicies'
    );
    await salarySetup.click();
    await expect(page).toHaveURL(`/hr/payroll/structure?month=${readiness.month}`);
    await expect(page.getByRole('heading', { name: 'Staff Salaries' })).toBeVisible();
  });

  test('reviews 500 explicitly selected pending rows in one request across five pages', async ({
    page,
  }) => {
    await mockPayroll(page, { pendingReview: true });
    const writes: string[][] = [];
    await page.route('**/api/payroll/run/reviews', async (route) => {
      writes.push(route.request().postDataJSON().employeeIds);
      await route.fulfill({ json: { employeesProcessed: 500 } });
    });
    await page.route('**/api/payroll/run/register?*', async (route) => {
      const params = new URL(route.request().url()).searchParams;
      const offset = Number(params.get('page')) * Number(params.get('pageSize'));
      const items = Array.from({ length: Number(params.get('pageSize')) }, (_, index) => ({
        employeeId: `staff-${  offset + index}`,
        employeeName: `Employee ${  offset + index}`,
        employeeIdentifier: `ID${  offset + index}`,
        reviewStatus: 'PENDING',
        issueCodes: [],
        totalWorkingDays: 22,
        payableDays: 22,
        netPay: 15000,
      }));
      await route.fulfill({
        json: {
          previewRunId: 'ui-preview',
          isCurrent: true,
          totalCount: 1000,
          pageSize: items.length,
          currentPage: Number(params.get('page')),
          items,
          readiness: { ...readiness, employeeCount: 1000 },
        },
      });
    });
    await page.goto('/hr/payroll/run-payroll?month=2026-10&previewRunId=ui-preview&pageSize=100');
    const select = page.getByRole('checkbox', {
      name: 'Select all eligible payroll rows on this page',
    });
    for (let i = 0; i < 5; i += 1) {
      await expect(
        page.getByRole('checkbox', {
          name: `Select payroll for Employee ${  i * 100 + 99}`,
          exact: true,
        })
      ).toBeVisible();
      await select.check();
      if (i < 4) await page.getByRole('button', { name: /next page/i }).click();
    }
    await expect(page.getByText(/500 pending selected across pages/)).toBeVisible();
    await page.getByRole('button', { name: 'Mark Reviewed', exact: true }).click();
    await expect.poll(() => writes.length).toBe(1);
    expect(writes[0].sort()).toEqual(Array.from({ length: 500 }, (_, i) => `staff-${  i}`).sort());
    await expect(page.getByText(/pending selected across pages/)).toHaveCount(0);
  });

  test('payroll starts approval settings while the combined register is pending', async ({
    page,
  }) => {
    await mockPayroll(page, { missingPfBasis: true, pendingReview: true });
    const release = Promise.withResolvers<void>();
    const requests: string[] = [];
    page.on('request', (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.includes('/payroll/run/')) requests.push(pathname);
    });
    await page.route('**/api/payroll/run/register?*', async (route) => {
      await release.promise;
      await route.fallback();
    });
    try {
      await page.goto('/hr/payroll/run-payroll?month=2026-10');
      await expect.poll(() => requests.filter((path) => path.endsWith('/register')).length).toBe(1);
      await expect.poll(() => requests).toEqual(expect.arrayContaining([
        '/api/payroll/run/approval-settings',
      ]));
      expect(requests).not.toContain('/api/payroll/run/previews/current');
      await expect(page.locator('main thead th').first()).toBeVisible();
      await expect(page.getByRole('checkbox', { name: /Select payroll for/ })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Lock Reviewed' })).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Generate payroll', exact: true })).toBeDisabled();
      await expect(page.getByRole('checkbox', { name: /Select all eligible payroll/ })).toBeDisabled();
    } finally {
      release.resolve();
    }
    await expect(page.getByRole('checkbox', { name: 'Select payroll for Ready Test Staff' })).toBeVisible();
  });

  test('review enables locking for a clean row and keeps a blocked row ineligible', async ({
    page,
  }) => {
    await mockPayroll(page, { missingPfBasis: true, pendingReview: true });
    await page.goto('/hr/payroll/run-payroll?month=2026-10&previewRunId=ui-preview');
    const lock = page.getByRole('button', { name: 'Lock Reviewed', exact: true });
    const clean = page.getByRole('checkbox', { name: 'Select payroll for Ready Test Staff' });
    const blocked = page.getByRole('checkbox', { name: 'Select payroll for PF Test Staff' });
    const review = page.getByRole('button', { name: 'Mark Reviewed', exact: true });

    const previewStarts: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/payroll/run/previews'))
        previewStarts.push(request.url());
    });
    await blocked.check();
    await review.click();
    await expect(
      page
        .getByRole('row', { name: /PF Test Staff/ })
        .getByRole('cell', { name: 'Reviewed', exact: true })
    ).toBeVisible();
    await expect(lock).toBeDisabled();
    await blocked.uncheck();
    await clean.check();
    await expect(lock).toBeDisabled();
    await review.click();
    await expect(lock).toBeEnabled();
    expect(previewStarts).toHaveLength(0);
    await page.getByRole('button', { name: 'Unmark', exact: true }).click();
    await expect(lock).toBeDisabled();
    await page.getByRole('button', { name: 'Payroll activity' }).click();
    const history = page.getByRole('dialog', { name: 'Payroll Activity' });
    await expect(history.getByText('Removed review from 1 staff.')).toBeVisible();
    await expect(history.getByText('Marked 1 as reviewed.')).toHaveCount(2);
  });

  test('payroll checks wait for the academic year and open for the corrected month', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    let releaseAcademicYear = () => {};
    const academicYearResponse = new Promise<void>((resolve) => {
      releaseAcademicYear = resolve;
    });
    await mockPayroll(page, { academicYearResponse });
    const checks = page.getByRole('button', { name: 'Payroll checks' });
    try {
      await page.goto('/hr/payroll/run-payroll?month=2026-04');
      await expect(checks).toBeDisabled();
      await expect(checks).toHaveAccessibleDescription('Loading academic year…');
      await expect(page.getByRole('columnheader').filter({ hasText: 'Payable days' })).toBeVisible();
      await expect(page.getByText('Select an academic year.', { exact: true })).toHaveCount(0);
    } finally {
      releaseAcademicYear();
    }
    await checks.click();
    await expect(page).toHaveURL((url) => url.searchParams.get('month') === readiness.month);
    const drawer = page.getByRole('dialog', { name: 'Payroll Checks' });
    await expect(drawer.getByText(/October 2026.*2026-27/)).toBeVisible();
    await expect(drawer.getByRole('button', { name: 'View registrations' })).toBeEnabled();
  });

  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    for (const scheme of ['light', 'dark']) {
      test(`payroll drawer and registration layout at ${width}px in ${scheme}`, async ({
        page,
      }, testInfo) => {
        await page.setViewportSize({ width, height });
        await page.addInitScript((colorScheme) => {
          localStorage.setItem('theme-mode', colorScheme);
          localStorage.setItem('app-settings', JSON.stringify({ colorScheme }));
        }, scheme);
        await mockPayroll(page, { missingPfBasis: true });
        await page.goto('/hr/payroll/run-payroll?month=2026-10&previewRunId=ui-preview');
        const staffRow = page.getByRole('row', { name: /PF Test Staff/ });
        await expect(staffRow).toBeVisible();
        const registrations = page.getByRole('button', { name: 'View registrations' });
        await expect(registrations).toHaveCount(0);
        await page.getByRole('button', { name: 'Payroll checks' }).click();
        await registrations.click();
        await expect(
          page.getByRole('dialog', { name: 'PF and ESIC Registration' }).getByText('Number missing')
        ).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(registrations).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog', { name: 'Payroll Checks' })).toHaveCount(0);
        await staffRow.getByRole('button', { name: 'View', exact: true }).click();
        const drawer = page.getByRole('dialog', { name: 'Staff Payroll Details' });
        await expect(drawer.getByText('Blocks locking')).toBeVisible();
        await expect(async () => {
          const bounds = await drawer.boundingBox();
          expect(bounds?.width).toBeCloseTo(width === 390 ? width : Math.min(760, width * 0.92), 0);
          expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeCloseTo(width, 0);
        }).toPass();
        await expect(page.locator('html')).toHaveAttribute('data-mui-color-scheme', scheme);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
        ).toBe(true);
        await page.screenshot({ path: testInfo.outputPath('staff-payroll.png') });
      });
    }
  }

  test('salary TDS uses the current server preview and requires fresh confirmation after edits', async ({ page }) => {
    await mockPayroll(page, { missingPfBasis: true });
    const writes: unknown[] = [];
    await page.route('**/payroll/run/tds-availability?*', (route) => route.fulfill({ json: true }));
    await page.route('**/payroll/run/tds-preview', async (route) => {
      const { annualSalary } = route.request().postDataJSON();
      const changed = annualSalary === 1800000;
      await route.fulfill({
        json: {
          status: 'CALCULATED',
          ruleId: changed ? 'revision-2' : 'revision-1',
          annualTax: changed ? 120000 : 90000,
          monthlyTax: changed ? 20000 : 15000,
          remainingMonths: 6,
        },
      });
    });
    await page.route('**/payroll/run/adjustments', async (route) => {
      writes.push(route.request().postDataJSON());
      await route.fulfill({ json: { id: 'adjustment' } });
    });
    await page.goto('/hr/payroll/run-payroll?month=2026-10&previewRunId=ui-preview');
    await page.getByRole('checkbox', { name: 'Select payroll for Ready Test Staff' }).check();
    await page.getByRole('row', { name: /Ready Test Staff/ }).getByRole('button', { name: 'View', exact: true }).click();
    const drawer = page.getByRole('dialog');
    await drawer.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'Salary TDS', exact: true }).click();
    const salary = drawer.getByLabel('Projected annual salary');
    await salary.fill('1675000');
    await drawer.getByLabel('Prior TDS').fill('0');
    const confirm = drawer.getByRole('checkbox', { name: /I verified resident/ });
    const submit = drawer.getByRole('button', { name: 'Add adjustment' });
    await expect(drawer.getByRole('status')).toContainText('15,000');
    await confirm.check();
    await expect(submit).toBeEnabled();
    await salary.fill('1800000');
    await expect(confirm).not.toBeChecked();
    await expect(submit).toBeDisabled();
    await expect(drawer.getByRole('status')).toContainText('20,000');
    await confirm.check();
    await submit.click();
    await expect.poll(() => writes).toEqual([expect.objectContaining({
      amount: 20000,
      salaryTds: { annualSalary: 1800000, priorWithholding: 0, confirmedResidentSalaryOnly: true, ruleId: 'revision-2' },
    })]);
  });

  test('payroll adjustments reject sub-paise amounts and preserve the corrected value', async ({
    page,
  }) => {
    await mockPayroll(page, { missingPfBasis: true });
    const writes: unknown[] = [];
    await page.route('**/payroll/run/adjustments', async (route) => {
      writes.push(route.request().postDataJSON());
      await route.fulfill({ json: { id: 'adjustment' } });
    });
    await page.goto('/hr/payroll/run-payroll?month=2026-10&previewRunId=ui-preview');
    await page.getByRole('checkbox', { name: 'Select payroll for Ready Test Staff' }).check();
    await expect(page.getByRole('button', { name: 'Lock Reviewed', exact: true })).toBeEnabled();
    await page
      .getByRole('row', { name: /Ready Test Staff/ })
      .getByRole('button', { name: 'View', exact: true })
      .click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await drawer.getByLabel('Name', { exact: true }).fill('Bonus');
    await drawer.getByLabel('Reason').fill('Extra shift');
    const amount = drawer.getByLabel(/^Amount/);
    const add = drawer.getByRole('button', { name: 'Add adjustment' });
    for (const invalid of ['0.001', '10.123', '-50']) {
      await amount.fill(invalid);
      await add.click();
      await expect(drawer.getByText(/Enter a positive amount/)).toBeVisible();
      expect(writes).toHaveLength(0);
    }
    await amount.fill('1234.56');
    await add.click();
    await expect
      .poll(() => writes)
      .toEqual([
        expect.objectContaining({
          employeeId: 'ready-staff',
          amount: 1234.56,
          name: 'Bonus',
          reason: 'Extra shift',
        }),
      ]);
  });

  test('an interrupted payroll lock checks its receipt and retries the exact request', async ({
    page,
  }) => {
    await mockPayroll(page, { missingPfBasis: true });
    const writes: { operationId: string; employeeIds: string[]; bankAccountId: string }[] = [];
    const lookups: string[] = [];
    await page.route('**/payroll/run', async (route) => {
      writes.push(route.request().postDataJSON());
      if (writes.length === 1) await route.fulfill({ status: 503, json: {} });
      else await route.fulfill({ json: { employeesProcessed: 1, employeesFailed: 0 } });
    });
    await page.route('**/payroll/run/locks/*', async (route) => {
      lookups.push(new URL(route.request().url()).pathname);
      await route.fulfill({ status: 404, json: {} });
    });
    await page.goto('/hr/payroll/run-payroll?month=2026-10&previewRunId=ui-preview');
    const ready = page.getByRole('checkbox', { name: 'Select payroll for Ready Test Staff' });
    await ready.check();
    await page.getByRole('button', { name: 'Lock Reviewed', exact: true }).click();
    await page.getByRole('button', { name: 'Yes, lock reviewed' }).click();
    await page.getByRole('button', { name: 'Dismiss error' }).click();
    const retry = page.getByRole('button', { name: 'Retry same lock' });
    await expect(retry).toBeEnabled();
    expect(writes).toHaveLength(1);
    expect(writes[0].employeeIds).toEqual(['ready-staff']);
    expect(writes[0].bankAccountId).toBe('fixture-payroll-bank');
    expect(lookups).toEqual([
      expect.stringContaining(`/payroll/run/locks/${writes[0].operationId}`),
    ]);
    await ready.uncheck();
    await retry.click();
    await expect(retry).toBeHidden();
    expect(writes).toEqual([writes[0], writes[0]]);
  });

  test('an adjusted row blocks Unmark without blocking lock or other reviews', async ({ page }) => {
    await mockPayroll(page, { missingPfBasis: true, withAdjustment: true });
    await page.goto('/hr/payroll/run-payroll?month=2026-10&previewRunId=ui-preview');
    const adjusted = page.getByRole('checkbox', { name: 'Select payroll for Ready Test Staff' });
    const unmark = page.getByRole('button', { name: 'Unmark', exact: true });
    await adjusted.check();
    await expect(unmark).toBeDisabled();
    await expect(page.getByText(/Deselect rows with payroll adjustments/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Lock Reviewed', exact: true })).toBeEnabled();
    await page.getByRole('checkbox', { name: 'Select payroll for PF Test Staff' }).check();
    await expect(unmark).toBeDisabled();
    await adjusted.uncheck();
    await expect(unmark).toBeEnabled();
  });

  test('an unsupported TDS year blocks lock and offers a manual decision', async ({ page }) => {
    await mockPayroll(page, { missingPfBasis: true, needsManualTds: true });
    await page.goto('/hr/payroll/run-payroll?month=2027-04&previewRunId=ui-preview');
    await page.getByRole('checkbox', { name: 'Select payroll for Ready Test Staff' }).check();
    await expect(page.getByRole('button', { name: 'Lock Reviewed', exact: true })).toBeDisabled();
    await page.getByRole('row', { name: /Ready Test Staff/ })
      .getByRole('button', { name: 'View', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Blocks locking', { exact: true })).toBeVisible();
    await expect(dialog.getByText(/April 2027 to March 2028/)).toBeVisible();
    await expect(dialog.getByLabel('Reason no TDS is due')).toBeVisible();
  });

  test('changed bank details require review before a salary sheet download', async ({ page }) => {
    await mockPayroll(page, { salaryPayments: true });
    await page.route('**/api/payroll/salary-payments?*', (route) =>
      route.fulfill({ json: { monthYear: '2026-10', totalCount: 1,
        summary: {unpaid:1,paid:0,review:0,unpaidNetPay:12500,paidNetPay:0,reviewNetPay:0},items: [{
        employeeName: 'Salary Test Staff', employeeId: 'employee', documentId: 'slip',
        netPay: 12500, bankName: 'Example Bank', maskedAccountNumber: 'XXXX4321',
        bankDetailsChanged: true, bankRevision: 'revision-1', isPaid: false,
        sheetIssue:null, paymentException:null, paymentReference:null, paidAt:null,
        employeeCode:null, ifscCode:'SBIN0001234',
        canOpenException: true, correctionPending: false, isOwnPayslip: false,
      }] } })
    );
    await page.goto('/hr/payroll/payslip-generation?month=2026-10&view=payments');
    await page.getByRole('checkbox', { name: 'Select salary payment for Salary Test Staff' }).check();
    await page.getByRole('button', { name: 'Download bank sheet (1)' }).click();
    const dialog = page.getByRole('dialog');
    const download = dialog.getByRole('button', { name: 'Download', exact: true });
    await expect(download).toBeDisabled();
    await expect(dialog.getByText(/XXXX4321/)).toBeVisible();
    await dialog.getByRole('checkbox', { name: /I verified/ }).check();
    await expect(download).toBeEnabled();
  });

  for (const width of [390, 1366]) {
    test(`a Finance reviewer resolves an unpaid payment exception at ${width}px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height: 844 });
      await mockPayroll(page, { salaryPayments: true });
      const staff = {
        employeeName: 'Salary Test Staff', employeeId: 'employee', documentId: 'slip',
        netPay: 12500, isPaid: false, correctionPending: false, isOwnPayslip: false,
        employeeCode:null, bankDetailsChanged:false, bankRevision:null, bankName:null, ifscCode:null,
        maskedAccountNumber:null, paymentReference:null, paidAt:null,
      };
      const issue = {
        id: 'exception', kind: 'UNKNOWN', reason: 'No bank receipt', canResolve: true, resolution: null,
        openedAt:'2026-10-31T06:00:00Z',resolutionNote:null,resolvedAt:null,reference:null,
      };
      let resolved = false;
      const confirmed={...issue,resolution:'UNPAID',canResolve:false,reference:'•••• 104',
        resolvedAt:'2026-10-31T07:00:00Z',resolutionNote:'No transfer found'};
      await page.route('**/api/payroll/salary-payments?*', (route) => {
        const status=new URL(route.request().url()).searchParams.get('status');
        const items=status===(resolved?'unpaid':'review')?[{
          ...staff,canOpenException:resolved,sheetIssue:resolved?'BANK_DETAILS_MISSING':'EXCEPTION_PENDING',
          paymentException:resolved?confirmed:issue,
        }]:[];
        return route.fulfill({json:{monthYear:'2026-10',items,totalCount:items.length,summary:{
          unpaid:resolved?1:0,paid:0,review:resolved?0:1,
          unpaidNetPay:resolved?12500:0,paidNetPay:0,reviewNetPay:resolved?0:12500,
        }}});
      });
      await page.route('**/api/payroll/salary-payments/exceptions/exception/resolve', (route) => {
        const body = route.request().postDataJSON();
        expect(body).toEqual({
          documentId: 'slip', idempotencyKey: expect.any(String), resolution: 'UNPAID',
          reference: 'Case 104', resolutionNote: 'No transfer found',
        });
        resolved = true;
        return route.fulfill({ json: confirmed });
      });
      await page.goto('/hr/payroll/payslip-generation?month=2026-10&view=payments');
      await page.getByRole('tab', { name: 'Under review (1)' }).click();
      await page.getByRole('button', { name: 'Resolve for Salary Test Staff' }).click();
      const dialog = page.getByRole('dialog');
      await expect(dialog.getByText('No bank receipt')).toBeVisible();
      await dialog.getByRole('combobox', { name: /Verified outcome/ }).click();
      await page.getByRole('option', { name: 'No payment made' }).click();
      await dialog.getByRole('textbox', { name: /Payment reference/ }).fill('Case 104');
      await dialog.getByRole('textbox', { name: /Resolution note/ }).fill('No transfer found');
      const overflow = await dialog.evaluate((element) => element.scrollWidth - element.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      await page.screenshot({ path: testInfo.outputPath('payment-review.png') });
      await dialog.getByRole('button', { name: 'Confirm unpaid' }).click();
      await expect(dialog).toHaveCount(0);
      await page.getByRole('tab', { name: 'Unpaid (1)' }).click();
      await expect(page.getByText('Confirmed unpaid')).toBeVisible();
    });
  }

  test('missing PF basis stays critical and fully readable in a narrow staff drawer', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockPayroll(page, { missingPfBasis: true });
    await page.goto('/hr/payroll/run-payroll?month=2026-10&previewRunId=ui-preview');
    const lockReviewed = page.getByRole('button', { name: 'Lock Reviewed', exact: true });
    const readyStaff = page.getByRole('checkbox', { name: 'Select payroll for Ready Test Staff' });
    await readyStaff.check();
    await expect(lockReviewed).toBeEnabled();
    await readyStaff.uncheck();
    await page.getByRole('checkbox', { name: 'Select payroll for PF Test Staff' }).check();
    await expect(lockReviewed).toBeDisabled();
    await page
      .getByRole('row', { name: /PF Test Staff/ })
      .getByRole('button', { name: 'View', exact: true })
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Blocks locking', { exact: true })).toBeVisible();
    const warning = dialog.getByText(
      'PF wage basis required. Update the salary structure to match the assigned PF rule.',
      { exact: true }
    );
    await expect(warning).toBeVisible();
    const dimensions = await warning.evaluate((element) => ({
      width: element.clientWidth,
      contentWidth: element.scrollWidth,
      height: element.clientHeight,
      contentHeight: element.scrollHeight,
    }));
    expect(dimensions.contentWidth).toBeLessThanOrEqual(dimensions.width + 1);
    expect(dimensions.contentHeight).toBeLessThanOrEqual(dimensions.height + 1);
    await page.getByRole('button', { name: 'close', exact: true }).click();
    await page.getByRole('button', { name: 'Payroll checks', exact: true }).click();
    await expect(
      page
        .getByRole('dialog')
        .getByText(
          'PF wage basis required. Update the salary structure to match the assigned PF rule.',
          { exact: true }
        )
    ).toBeVisible();
  });

  test('failed readiness does not show zero counts or a clear cycle', async ({ page }) => {
    await mockPayroll(page, { failReadiness: true });
    await page.goto('/hr/payroll');
    await expect(page.getByText(/Payroll could not be loaded for this month/)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Payroll Progress' })).toHaveCount(0);
    await expect(page.getByText('Nothing is blocking this month.')).toHaveCount(0);
  });

  test('dashboard retains one header while loading and after readiness arrives', async ({
    page,
  }) => {
    await mockPayroll(page, { delayDashboard: true });
    await page.goto('/hr/payroll/dashboard');
    await expect(page.getByRole('heading', { name: 'Payroll Overview', exact: true })).toHaveCount(
      1
    );
    await expect(page.locator('main [data-layout="inline"]')).toHaveCount(1);
    await expect(page.getByText('No salary structure (2)')).toBeVisible();
    await expect(page.locator('main [data-layout="inline"]')).toHaveCount(1);
  });

  test('professional tax shows an open upper bound and compact dialog actions', async ({
    page,
  }) => {
    await mockPayroll(page);
    await page.goto('/hr/payroll/setting/professional-tax');
    await expect(page.getByText('No upper limit', { exact: true })).toBeVisible();
    await expect(page.getByText(/NaN/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Add tax range', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectCompactActions(page, '[role="dialog"]');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });

  test('editing professional tax retains zero salary and zero tax amounts', async ({ page }) => {
    await mockPayroll(page, { zeroTaxRange: true });
    await page.goto('/hr/payroll/setting/professional-tax');
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    const editor = page.getByRole('dialog', { name: 'Edit Tax Range' });
    await expect(editor.getByRole('textbox', { name: 'From salary', exact: true })).toHaveValue('₹ 0');
    await expect(editor.getByRole('textbox', { name: 'Tax amount', exact: true })).toHaveValue('₹ 0');
    const update = page.waitForRequest(
      (request) => request.method() === 'PUT' && request.url().endsWith('/professional-taxes/ui-tax')
    );
    await editor.getByRole('button', { name: 'Submit', exact: true }).click();
    expect((await update).postDataJSON()).toMatchObject({
      fromSalary: 0,
      toSalary: 12000,
      taxAmount: 0,
    });
    await expect(editor).not.toBeVisible();
  });
});
