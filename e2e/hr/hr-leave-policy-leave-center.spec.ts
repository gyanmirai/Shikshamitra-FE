/* eslint-disable import/no-extraneous-dependencies */
import { test, expect, type Page, type Route, type Locator } from '@playwright/test';

const academicYear = {
  id: 'year-leave-policy-center-e2e',
  name: '2026-27',
  startDate: '2026-06-01T00:00:00Z',
  endDate: '2027-05-31T23:59:59Z',
};

const employee = {
  id: 'employee-leave-policy-center-e2e',
  fullName: 'Leave Policy Teacher',
  employeeCode: 'EMP-LP-001',
  status: 0,
  employeeStatusType: 0,
};

const policy = {
  id: 'leave-policy-center-e2e',
  academicYearId: academicYear.id,
  policyTitle: 'E2E Leave Policy Matrix',
  name: 'E2E Leave Policy Matrix',
  status: 'Active',
  isDefault: true,
  effectiveFrom: academicYear.startDate,
  effectiveTo: null,
  rules: [
    {
      id: 'paid-rule-center-e2e',
      paidType: 'Paid',
      entitlementMode: 'Limited',
      leaveCount: 12,
      accruedDays: 3,
      accrualPolicyType: 'Monthly',
      maxDaysPerRequest: 3,
      minNoticeDays: 2,
      attachmentRequiredAfterDays: 2,
      requiresApproval: true,
      allowHalfDay: true,
      allowNegativeBalance: true,
      carryForward: true,
      carryForwardLimit: 5,
      encashmentAllowed: true,
      encashmentTiming: 'end_of_year',
      isActive: true,
    },
    {
      id: 'unpaid-rule-center-e2e',
      paidType: 'Unpaid',
      entitlementMode: 'Unlimited',
      leaveCount: null,
      accrualPolicyType: 'Yearly',
      requiresApproval: true,
      allowHalfDay: true,
      allowNegativeBalance: true,
      carryForward: false,
      encashmentAllowed: false,
      isUnlimited: true,
      isActive: true,
    },
  ],
};

const settlementRun = {
  id: 'settlement-run-e2e',
  academicYearId: academicYear.id,
  targetAcademicYearId: 'year-leave-policy-center-e2e-next',
  status: 'Draft',
  previewedAt: '2027-06-01T09:00:00Z',
  finalizedAt: null,
  totalItems: 2,
  finalizedItems: 0,
  blockedItems: 1,
  totalCarriedDays: 4,
  totalEncashedDays: 5,
  totalForfeitedDays: 0,
  totalEncashmentAmount: 5000,
  reviewToken: 'A'.repeat(64),
  items: [
    {
      id: 'settlement-item-clear-e2e',
      runId: 'settlement-run-e2e',
      sourceAcademicYearId: academicYear.id,
      targetAcademicYearId: 'year-leave-policy-center-e2e-next',
      employeeId: employee.id,
      employeeName: employee.fullName,
      employeeCode: employee.employeeCode,
      sourceLeavePolicyId: policy.id,
      sourceLeavePolicyRuleId: 'paid-rule-center-e2e',
      targetLeavePolicyRuleId: 'paid-rule-next-e2e',
      accruedDays: 12,
      carryInDays: 0,
      approvedUsedDays: 3,
      pendingDays: 0,
      unusedDays: 9,
      carriedDays: 4,
      encashedDays: 5,
      forfeitedDays: 0,
      payrollMonth: '2027-05',
      amount: 5000,
      status: 'Draft',
      issueCodes: [],
      payrollAdjustmentId: null,
    },
    {
      id: 'settlement-item-blocked-e2e',
      runId: 'settlement-run-e2e',
      sourceAcademicYearId: academicYear.id,
      targetAcademicYearId: 'year-leave-policy-center-e2e-next',
      employeeId: 'employee-pending-e2e',
      employeeName: 'Pending Leave Teacher',
      employeeCode: 'EMP-LP-002',
      sourceLeavePolicyId: policy.id,
      sourceLeavePolicyRuleId: 'paid-rule-center-e2e',
      targetLeavePolicyRuleId: 'paid-rule-next-e2e',
      accruedDays: 12,
      carryInDays: 0,
      approvedUsedDays: 2,
      pendingDays: 1,
      unusedDays: 10,
      carriedDays: 4,
      encashedDays: 6,
      forfeitedDays: 0,
      payrollMonth: '2027-05',
      amount: 6000,
      status: 'Blocked',
      issueCodes: ['pending_leave'],
      payrollAdjustmentId: null,
    },
  ],
};

const clearSettlementRun = {
  ...settlementRun,
  totalItems: 1,
  finalizedItems: 0,
  blockedItems: 0,
  totalCarriedDays: 4,
  totalEncashedDays: 5,
  totalEncashmentAmount: 5000,
  items: [settlementRun.items[0]],
};

const editLeavePolicy = 'HR.LeaveManagement.Setting.LeavePolicy.Edit';
const adjustPayroll = 'HR.PayrollManagement.RunPayroll.Adjustments';

const grantedPermissions = [
  'ShikshaMitra.Module.HR',
  'ShikshaMitra.Module.HR.Policies',
  'ShikshaMitra.Module.HR.AttendanceManagement',
  'ShikshaMitra.Module.HR.LeaveManagement',
  'HR.LeaveManagement.Setting.LeavePolicy',
  'HR.LeaveManagement.Setting.LeavePolicy.View',
  'HR.LeaveManagement.Setting.LeavePolicy.Add',
  editLeavePolicy,
  adjustPayroll,
  'HR.LeaveManagement.LeaveCenter',
  'HR.Policies.View',
  'HR.Policies.Create',
  'HR.Policies.Edit',
  'HR.Policies.SetDefault',
];

async function fulfillJson(route: Route, json: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(json),
  });
}

function failOnUnauthorizedApiLeak(page: Page, expectSettlementScopeDenied: boolean) {
  page.on('response', (response) => {
    const status = response.status();
    if (
      expectSettlementScopeDenied &&
      status === 403 &&
      response.request().method() === 'GET' &&
      new URL(response.url()).pathname === '/api/leave-management/year-end-settlements'
    )
      return;
    if ((status === 401 || status === 403) && response.url().includes('/api/')) {
      throw new Error(
        `Mocked Leave Center spec leaked ${status} from ${response
          .request()
          .method()} ${response.url()}`
      );
    }
  });
}

async function seedAcademicYear(page: Page, grants = grantedPermissions) {
  await page.addInitScript(
    ({ year, authEmployee, permissions }) => {
      window.localStorage.setItem(
        'persist:root',
        JSON.stringify({
          globalState: JSON.stringify({
            currentYear: year,
            currentBoard: {},
            currentMedium: {},
          }),
          auth: JSON.stringify({
            user: {
              sub: 'leave-policy-center-user-e2e',
              name: 'Leave Policy HR User',
              role: 'hr-manager',
            },
            isAuthenticated: true,
            loading: false,
            permissionsInitialized: true,
            employee: authEmployee,
            permissions,
            mainModuleVisibility: [false, false, false, false, true],
          }),
          _persist: JSON.stringify({ version: -1, rehydrated: true }),
        })
      );
      window.localStorage.setItem('onboarding_completed', 'true');
    },
    {
      year: academicYear,
      authEmployee: employee,
      permissions: grants.map((name) => ({ name, isGranted: true })),
    }
  );
}

async function installPermissionRoutes(
  page: Page,
  grants = grantedPermissions,
  expectSettlementScopeDenied = false
) {
  failOnUnauthorizedApiLeak(page, expectSettlementScopeDenied);
  await page.route('**/api/communication/notifications/me/unread-count**', (route) =>
    fulfillJson(route, { unreadCount: 0 })
  );
  await page.route('**/api/multi-tenancy/tenants/leave-policy-center-school-e2e', (route) =>
    fulfillJson(route, { id: 'leave-policy-center-school-e2e', name: 'Leave Policy Test School' })
  );
  await page.route('**/api/host/session-context**', (route) =>
    fulfillJson(route, {
      permissions: grants.map((name) => ({ name, isGranted: true })),
      accountMode: 'tenant',
      tenantId: 'leave-policy-center-school-e2e',
      setupCompleted: true,
      canManageSetup: false,
      canViewTenants: false,
      canCreateTenants: false,
      canUpdateTenants: false,
      canManageTenantStatus: false,
    })
  );
  await page.route('**/api/auth/session**', (route) =>
    fulfillJson(route, {
      accessToken: 'leave-policy-center-token-e2e',
      expires: '2099-01-01T00:00:00.000Z',
      profile: {
        sub: 'leave-policy-center-user-e2e',
        tenantid: 'leave-policy-center-school-e2e',
        name: 'Leave Policy HR User',
        role: 'hr-manager',
      },
    })
  );
  await page.route('**/api/abp/application-configuration**', (route) =>
    fulfillJson(route, {
      currentUser: {
        isAuthenticated: true,
        id: 'leave-policy-center-user-e2e',
        userName: 'leave-policy-center-user-e2e',
        name: 'Leave Policy HR User',
        roles: ['hr-manager'],
      },
      auth: {
        grantedPolicies: Object.fromEntries(grants.map((name) => [name, true])),
      },
    })
  );
  await page.route('**/api/employees/me**', (route) => fulfillJson(route, employee));
  await page.route('**/api/institute-setup/school-identity/branding/logo?navigation=true', (route) =>
    route.fulfill({ status: 404 })
  );
  await page.route('**/api/app/education-board**', (route) =>
    fulfillJson(route, { items: [], totalCount: 0 })
  );
  await page.route('**/api/app/academic-organization-options**', (route) =>
    fulfillJson(route, { items: [], totalCount: 0 })
  );
  await page.route('**/api/app/user-scope/user-scope-hierarchy**', (route) =>
    fulfillJson(route, {
      userId: 'leave-policy-center-user-e2e',
      isAdmin: true,
      accessibleHierarchy: [],
    })
  );
  await page.route('**/permission-management/permissions?**', (route) =>
    fulfillJson(route, {
      groups: [
        {
          name: 'HR E2E',
          permissions: grants.map((name) => ({ name, isGranted: true })),
        },
      ],
    })
  );
}

async function installLeavePolicyRoutes(
  page: Page,
  state: {
    createPayload?: any;
    updatePayload?: any;
    previewPayload?: any;
    finalizedRunId?: string;
    settlementRun?: any;
    changedSettlementRun?: typeof clearSettlementRun;
    settlementScopeDenied?: boolean;
  },
  grants = grantedPermissions
) {
  await installPermissionRoutes(page, grants, state.settlementScopeDenied);

  await page.route('**/api/hr-leave-types**', async (route) => {
    throw new Error(`Legacy leave-type endpoint should not be called: ${route.request().url()}`);
  });

  await page.route('**/api/app/academic-year**', (route) =>
    fulfillJson(route, { items: [academicYear], totalCount: 1 })
  );
  await page.route('**/api/hr/setup-readiness**', (route) =>
    fulfillJson(route, { academicYearId: academicYear.id, isReady: true, checks: [] })
  );

  let activeSettlementRun: any = state.settlementRun || settlementRun;
  await page.route('**/api/leave-management/year-end-settlements**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (request.method() === 'GET' && url.pathname.endsWith('/year-end-settlements')) {
      if (state.settlementScopeDenied) {
        await fulfillJson(
          route,
          {
            errorCode: 'HR:Leave:020045',
            detail: 'Year-end settlements require school-wide HR access.',
          },
          403
        );
        return;
      }
      await fulfillJson(route, [activeSettlementRun]);
      return;
    }

    if (request.method() === 'GET') {
      await fulfillJson(route, activeSettlementRun);
      return;
    }

    if (request.method() === 'POST' && url.pathname.endsWith('/preview')) {
      state.previewPayload = request.postDataJSON();
      activeSettlementRun = {
        ...(state.changedSettlementRun || state.settlementRun || settlementRun),
        status: 'Draft',
      };
      await fulfillJson(route, activeSettlementRun);
      return;
    }

    if (request.method() === 'POST' && url.pathname.endsWith('/finalize')) {
      const expectedToken =
        state.changedSettlementRun?.reviewToken || activeSettlementRun.reviewToken;
      if (request.postDataJSON().reviewToken !== expectedToken) {
        await fulfillJson(
          route,
          {
            errorCode: 'HR:Leave:020044',
            detail: 'The settlement changed.',
          },
          409
        );
        return;
      }

      if (activeSettlementRun.blockedItems > 0) {
        await fulfillJson(
          route,
          { message: 'Resolve blocked settlement items before finalizing.' },
          400
        );
        return;
      }

      const segments = url.pathname.split('/').filter(Boolean);
      state.finalizedRunId = segments[segments.length - 2];
      activeSettlementRun = {
        ...activeSettlementRun,
        status: 'Finalized',
        finalizedItems: activeSettlementRun.totalItems,
        finalizedAt: '2027-06-01T10:00:00Z',
        items: activeSettlementRun.items.map((item: any) => ({ ...item, status: 'Finalized' })),
      };
      await fulfillJson(route, activeSettlementRun);
      return;
    }

    await fulfillJson(route, {});
  });

  await page.route('**/api/leave-policies**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (request.method() === 'GET') {
      const isSinglePolicy = /\/api\/leave-policies\/[^/?]+$/.test(url.pathname);
      await fulfillJson(route, isSinglePolicy ? policy : { items: [policy], totalCount: 1 });
      return;
    }

    if (request.method() === 'POST' && url.pathname.endsWith('/impact/preview')) {
      const assessment = request.postDataJSON();
      await fulfillJson(route, {
        action: assessment.action,
        requiresConfirmation: true,
        confirmationToken: 'leave-policy-impact-e2e',
        currentVersion: 1,
        proposedVersion: 2,
        warnings: [],
        blockingWarnings: [],
        differences: [],
        impact: {
          asOfDate: assessment.asOfDate,
          fromDate: assessment.fromDate,
          toDate: assessment.toDate,
          completeness: 'reference_assessment_complete',
          limitation: 'Synthetic impact assessment',
          measures: {},
          payrollPeriods: [],
        },
      });
      return;
    }

    if (request.method() === 'POST') {
      state.createPayload = request.postDataJSON();
      await fulfillJson(route, { ...policy, ...state.createPayload });
      return;
    }

    if (request.method() === 'PUT') {
      state.updatePayload = request.postDataJSON();
      await fulfillJson(route, { ...policy, ...state.updatePayload });
      return;
    }

    await fulfillJson(route, {});
  });
}

async function installLeaveCenterRoutes(
  page: Page,
  state: {
    paidForm?: string;
    unpaidForm?: string;
    balancePayload?: any;
    rejectPaidForBalance?: boolean;
  }
) {
  await installPermissionRoutes(page);

  await page.route('**/api/hr-leave-types**', async (route) => {
    throw new Error(`Legacy leave-type endpoint should not be called: ${route.request().url()}`);
  });

  await page.route('**/api/app/academic-year**', (route) =>
    fulfillJson(route, { items: [academicYear], totalCount: 1 })
  );
  await page.route('**/api/employees/reporting-manager/my/employees', (route) =>
    fulfillJson(route, { employees: [employee] })
  );
  await page.route('**/api/employees?**', (route) =>
    fulfillJson(route, { items: [employee], totalCount: 1 })
  );
  await page.route('**/api/hr/policy-assignment-preview?**', (route) =>
    fulfillJson(route, {
      employeeId: employee.id,
      academicYearId: academicYear.id,
      date: '2026-07-15',
      leavePolicy: policy,
    })
  );
  const balancePayload = state.balancePayload || {
    items: [
      {
        paidType: 'Paid',
        entitlementMode: 'Limited',
        entitledDays: 12,
        accruedDays: 3,
        usedDays: 4,
        pendingDays: 0.5,
        remainingDays: -1,
        isUnlimited: false,
        allowNegativeBalance: true,
      },
      {
        paidType: 'Unpaid',
        entitlementMode: 'Unlimited',
        entitledDays: null,
        accruedDays: null,
        usedDays: 1,
        pendingDays: 0,
        remainingDays: null,
        isUnlimited: true,
        allowNegativeBalance: true,
      },
    ],
  };
  await page.route('**/api/leave-management/balances?**', (route) =>
    fulfillJson(route, balancePayload)
  );
  await page.route('**/api/leave-management/my/balances?**', (route) =>
    fulfillJson(route, balancePayload)
  );
  await page.route('**/api/leave-management/calendar?**', (route) =>
    fulfillJson(route, { items: [], totalCount: 0 })
  );
  await page.route('**/api/leave-management**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (request.method() === 'GET' && url.pathname.endsWith('/balances')) {
      await fulfillJson(route, balancePayload);
      return;
    }

    if (request.method() === 'GET' && url.pathname.endsWith('/calendar')) {
      await fulfillJson(route, { items: [], totalCount: 0 });
      return;
    }

    if (request.method() === 'POST') {
      const body = request.postData() || '';
      const unpaid = body.includes('name="paidType"\r\n\r\nUnpaid');
      if (unpaid) {
        state.unpaidForm = body;
      } else {
        state.paidForm = body;
      }

      if (state.rejectPaidForBalance && !unpaid) {
        await fulfillJson(
          route,
          {
            errorCode: 'HR:Leave:020017',
            detail: 'The server found insufficient paid leave balance.',
          },
          400
        );
        return;
      }

      await fulfillJson(route, {
        id: `leave-${unpaid ? 'unpaid' : 'paid'}-center-e2e`,
        employeeId: employee.id,
        paidType: unpaid ? 'Unpaid' : 'Paid',
        status: 'Pending',
      });
      return;
    }

    await fulfillJson(route, { items: [], totalCount: 0 });
  });
}

async function chooseComboboxOption(scope: Locator, index: number, option: RegExp) {
  await scope.getByRole('combobox').nth(index).click();
  await scope.page().getByRole('option', { name: option }).click();
}

async function fillSegmentedDate(dialog: Locator, label: RegExp, displayDate: string) {
  const [day, month, year] = displayDate.split('/');
  const group = dialog.getByRole('group', { name: label }).first();
  await group.getByRole('spinbutton', { name: /^Day$/i }).fill(day);
  await group.getByRole('spinbutton', { name: /^Month$/i }).fill(month);
  await group.getByRole('spinbutton', { name: /^Year$/i }).fill(year);
}

async function clickLeaveRequest(page: Page) {
  const button = page.getByRole('button', { name: /^Apply Leave$/i }).first();
  await expect(button).toBeVisible({ timeout: 60_000 });
  await expect(button).toBeEnabled({ timeout: 60_000 });
  await button.scrollIntoViewIfNeeded();
  await button.click({ force: true });
}

async function gotoLeavePolicies(page: Page) {
  await page.goto('/hr/leave-policies', { waitUntil: 'domcontentloaded', timeout: 120_000 });
  await expect(page.getByRole('heading', { name: /Leave Policies/i })).toBeVisible({
    timeout: 120_000,
  });
}

async function gotoLeaveCenter(page: Page, tab: 'balance' | 'my-requests') {
  await page.goto(`/hr/leave-center?tab=${tab}`, {
    waitUntil: 'domcontentloaded',
    timeout: 120_000,
  });
  await expect(page.getByRole('heading', { name: 'Leave Center' })).toBeVisible({
    timeout: 120_000,
  });
}

function leaveDate() {
  const date = new Date();
  date.setDate(date.getDate() + 21);
  while (date.getDay() === 0) {
    date.setDate(date.getDate() + 1);
  }
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(
    2,
    '0'
  )}/${date.getFullYear()}`;
}

[
  { label: 'view only', canPreview: false, canFinalize: false, width: 1440, height: 900 },
  { label: 'leave edit only', canPreview: true, canFinalize: false, width: 768, height: 1024 },
  {
    label: 'payroll adjustments only',
    canPreview: false,
    canFinalize: true,
    width: 1440,
    height: 900,
  },
  { label: 'both action grants', canPreview: true, canFinalize: true, width: 390, height: 844 },
].forEach(({ label, canPreview, canFinalize, width, height }) => {
  test(`settlement actions reflect ${label}`, async ({ page }, testInfo) => {
    const grants = grantedPermissions.filter(
      (grant) =>
        (canPreview || grant !== editLeavePolicy) && (canFinalize || grant !== adjustPayroll)
    );
    await page.setViewportSize({ width, height });
    await seedAcademicYear(page, grants);
    await installLeavePolicyRoutes(page, { settlementRun: clearSettlementRun }, grants);
    await gotoLeavePolicies(page);
    const opener = page.getByRole('button', { name: 'Review year-end settlements' });
    await opener.click();
    const drawer = page.getByRole('dialog', { name: 'Year-End Settlements' });
    await expect(drawer.getByText('4 carried')).toBeVisible();
    await expect(drawer.getByRole('button', { name: 'Refresh preview' })).toHaveCount(
      Number(canPreview)
    );
    await expect(drawer.getByRole('button', { name: 'Finalize settlement' })).toHaveCount(
      Number(canFinalize)
    );
    await expect(
      drawer.getByText(clearSettlementRun.items[0].employeeName, { exact: true })
    ).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width
    );
    await page.screenshot({ path: testInfo.outputPath(`settlement-${width}.png`) });
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(opener).toBeFocused();
  });
});

test.describe('Leave policy and Leave Center matrix', () => {
  test.beforeEach(async ({ page }) => {
    await seedAcademicYear(page);
  });

  test('explains school-wide scope denial and hides settlement actions', async ({ page }) => {
    await installLeavePolicyRoutes(page, { settlementScopeDenied: true });
    await gotoLeavePolicies(page);
    await page.getByRole('button', { name: 'Review year-end settlements' }).click();
    const drawer = page.getByRole('dialog', { name: 'Year-End Settlements' });
    await expect(
      drawer.getByText('Year-end settlements require school-wide HR access.')
    ).toBeVisible();
    await expect(drawer.getByRole('button', { name: /preview|finalize|retry/i })).toHaveCount(0);
  });

  test('opens the policy list without requesting archived records, assignments, or settlements', async ({
    page,
  }) => {
    await installLeavePolicyRoutes(page, {});
    const unrelatedListPaths = new Set([
      '/api/employees',
      '/api/groups',
      '/api/hr/policy-assignments',
      '/api/hr/work-calendar-policies',
      '/api/hr/payroll/policies',
      '/api/hr/attendance/policies',
    ]);
    await page.route(
      (url) => unrelatedListPaths.has(url.pathname),
      (route) =>
        route.request().method() === 'GET'
          ? fulfillJson(route, { items: [], totalCount: 0 })
          : route.fallback()
    );
    const requests: URL[] = [];
    page.on('request', (request) => {
      if (request.method() === 'GET') requests.push(new URL(request.url()));
    });

    await gotoLeavePolicies(page);
    await expect(page.getByText(policy.policyTitle, { exact: true })).toBeVisible();
    expect(
      requests
        .filter(
          ({ pathname, searchParams }) =>
            (pathname === '/api/leave-policies' && searchParams.get('archivedOnly') === 'true') ||
            unrelatedListPaths.has(pathname) ||
            pathname === '/api/leave-management/year-end-settlements'
        )
        .map(({ pathname, search }) => pathname + search)
    ).toEqual([]);

    await page.getByRole('button', { name: 'Archived', exact: true }).click();
    await expect
      .poll(() =>
        requests.some(
          ({ pathname, searchParams }) =>
            pathname === '/api/leave-policies' && searchParams.get('archivedOnly') === 'true'
        )
      )
      .toBe(true);

    await page.getByRole('button', { name: 'Review year-end settlements' }).click();
    await expect(page.getByText('4 carried')).toBeVisible();
  });

  test('authors Paid and Unpaid policy rules with accrual and paid-only controls', async ({
    page,
  }) => {
    const state: { createPayload?: any; updatePayload?: any } = {};
    const createdPolicyTitle = `${policy.policyTitle} Created`;
    await installLeavePolicyRoutes(page, state);

    await page.goto('/hr/leave-policies', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Leave Policies/i })).toBeVisible({
      timeout: 60_000,
    });

    await page.getByRole('button', { name: /New Leave Policy/i }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox', { name: /Policy Name/i }).fill(createdPolicyTitle);
    await dialog
      .getByRole('spinbutton', { name: /^Days \*$/i })
      .first()
      .fill('12');
    await dialog.getByRole('combobox', { name: /^Paid Accrual/i }).click();
    await page.getByRole('option', { name: 'Monthly', exact: true }).click();
    await dialog
      .getByRole('spinbutton', { name: /Max Per Request/i })
      .first()
      .fill('3');
    await dialog
      .getByRole('spinbutton', { name: /Min Notice/i })
      .first()
      .fill('2');
    await dialog
      .getByRole('spinbutton', { name: /Attachment After/i })
      .first()
      .fill('2');
    await dialog
      .getByRole('checkbox', { name: /Negative balance/i })
      .first()
      .check();
    await dialog.getByRole('checkbox', { name: /Carry forward/i }).check();
    await dialog.getByRole('spinbutton', { name: /Carry Limit/i }).fill('5');
    await dialog.getByRole('checkbox', { name: /Encashable/i }).check();
    await dialog.getByRole('combobox', { name: /Encashment Timing/i }).click();
    await page.getByRole('option', { name: 'End of year', exact: true }).click();

    await dialog.getByRole('combobox', { name: /Entitlement/i }).click();
    await page.getByRole('option', { name: 'Limited', exact: true }).click();
    await dialog
      .getByRole('spinbutton', { name: /^Days \*$/i })
      .nth(1)
      .fill('4');
    await dialog.getByRole('button', { name: /^Submit$/i }).click();
    await expect(dialog).toBeHidden();

    await expect.poll(() => state.createPayload).toBeTruthy();
    expect(state.createPayload.policyTitle).toBe(createdPolicyTitle);
    expect(state.createPayload.rules).toHaveLength(2);
    expect(state.createPayload.rules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          paidType: 'Paid',
          entitlementMode: 'Limited',
          leaveCount: 12,
          accrualPolicyType: 'Monthly',
          maxDaysPerRequest: 3,
          minNoticeDays: 2,
          attachmentRequiredAfterDays: 2,
          allowNegativeBalance: true,
          carryForward: true,
          carryForwardLimit: 5,
          encashmentAllowed: true,
          encashmentTiming: 'end_of_year',
        }),
        expect.objectContaining({
          paidType: 'Unpaid',
          entitlementMode: 'Limited',
          leaveCount: 4,
          carryForward: false,
          encashmentAllowed: false,
        }),
      ])
    );
    expect(JSON.stringify(state.createPayload)).not.toContain('leaveTypeId');
    expect(JSON.stringify(state.createPayload)).not.toContain('leaveTypeMasterId');
    await expect(dialog).toBeHidden();

    await page
      .getByRole('button', { name: `Edit ${policy.policyTitle}`, exact: true })
      .first()
      .click();
    const editDialog = page.getByRole('dialog');
    await expect(editDialog.getByText(/Update Leave Policy/i)).toBeVisible();
    await editDialog
      .getByRole('textbox', { name: /Policy Name/i })
      .fill('E2E Leave Policy Matrix Updated');
    await editDialog
      .getByRole('spinbutton', { name: /^Days \*$/i })
      .first()
      .fill('14');
    await editDialog.getByRole('button', { name: /^Submit$/i }).click();
    await page.getByRole('button', { name: 'Confirm and save', exact: true }).click();

    await expect.poll(() => state.updatePayload).toBeTruthy();
    expect(state.updatePayload).toEqual(
      expect.objectContaining({
        policyTitle: 'E2E Leave Policy Matrix Updated',
        rules: expect.arrayContaining([
          expect.objectContaining({
            paidType: 'Paid',
            leaveCount: 14,
            accrualPolicyType: 'Monthly',
          }),
          expect.objectContaining({
            paidType: 'Unpaid',
            entitlementMode: 'Unlimited',
            leaveCount: null,
            carryForward: false,
            encashmentAllowed: false,
          }),
        ]),
      })
    );
    expect(JSON.stringify(state.updatePayload)).not.toContain('leaveTypeId');
    expect(JSON.stringify(state.updatePayload)).not.toContain('leaveTypeMasterId');
  });

  test('blocks year-end settlement finalization when any item has issues', async ({ page }) => {
    const state: { previewPayload?: any; finalizedRunId?: string } = {};
    await installLeavePolicyRoutes(page, state);

    await gotoLeavePolicies(page);
    await page.getByRole('button', { name: 'Review year-end settlements' }).click();
    await expect(page.getByText('4 carried')).toBeVisible();
    await expect(page.getByText('5 encashed')).toBeVisible();
    await expect(page.getByText('Pending leave', { exact: true })).toBeVisible();

    const finalizeButton = page.getByRole('button', { name: 'Finalize settlement' });
    await expect(finalizeButton).toBeDisabled();

    await page.getByRole('button', { name: 'Refresh preview' }).click();
    await expect
      .poll(() => state.previewPayload)
      .toEqual({
        academicYearId: academicYear.id,
      });
    await expect(finalizeButton).toBeDisabled();
    expect(state.finalizedRunId).toBeUndefined();
  });

  test('previews and finalizes clear year-end carry-forward and encashment settlement', async ({
    page,
  }) => {
    const state: { previewPayload?: any; finalizedRunId?: string; settlementRun?: any } = {
      settlementRun: clearSettlementRun,
    };
    await installLeavePolicyRoutes(page, state);

    await gotoLeavePolicies(page);
    await page.getByRole('button', { name: 'Review year-end settlements' }).click();
    await expect(page.getByText('0 blocked')).toBeVisible();

    await page.getByRole('button', { name: 'Refresh preview' }).click();
    await expect
      .poll(() => state.previewPayload)
      .toEqual({
        academicYearId: academicYear.id,
      });

    await page.getByRole('button', { name: 'Finalize settlement' }).click();
    const dialog = page.getByRole('dialog', { name: /Finalize settlement/i });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/all-or-nothing/i)).toBeVisible();
    await dialog.getByRole('button', { name: /^Finalize$/i }).click();

    await expect.poll(() => state.finalizedRunId).toBe(settlementRun.id);
    await expect(page.getByText('Finalized').first()).toBeVisible();
  });

  test('requires a refreshed settlement review before posting changed payroll amounts', async ({
    page,
  }) => {
    const state = {
      settlementRun: clearSettlementRun,
      finalizedRunId: undefined as string | undefined,
      changedSettlementRun: {
        ...clearSettlementRun,
        reviewToken: 'B'.repeat(64),
        totalEncashmentAmount: 4000,
        items: [{ ...clearSettlementRun.items[0], amount: 4000 }],
      },
    };
    await installLeavePolicyRoutes(page, state);
    await gotoLeavePolicies(page);
    await page.getByRole('button', { name: 'Review year-end settlements' }).click();
    const drawer = page.getByRole('dialog', { name: 'Year-End Settlements' });
    const finalizeButton = drawer.getByRole('button', { name: 'Finalize settlement' });
    const confirmation = page.getByRole('dialog', { name: 'Finalize settlement' });
    await finalizeButton.click();
    await expect(confirmation.getByText(/₹5,000/)).toBeVisible();
    await confirmation.getByRole('button', { name: 'Finalize', exact: true }).click();
    const recovery = page.getByRole('dialog', { name: 'Review the Latest Record' });
    await expect(recovery.getByText('The settlement changed.')).toBeVisible();
    await recovery.getByRole('button', { name: 'Keep editing' }).click();
    await expect(
      drawer.getByText(/Refresh the preview and review the updated results/)
    ).toBeVisible();
    await expect(finalizeButton).toBeDisabled();
    expect(state.finalizedRunId).toBeUndefined();

    await drawer.getByRole('button', { name: 'Refresh preview' }).click();
    await expect(drawer.getByText('Encashment ₹4,000')).toBeVisible();
    await finalizeButton.click();
    await expect(confirmation.getByText(/₹4,000/)).toBeVisible();
    await confirmation.getByRole('button', { name: 'Finalize', exact: true }).click();
    await expect.poll(() => state.finalizedRunId).toBe(settlementRun.id);
  });

  test('warns about finite paid leave balance and retains the draft if the server rejects it', async ({
    page,
  }) => {
    const state: { paidForm?: string; balancePayload: unknown; rejectPaidForBalance: boolean } = {
      rejectPaidForBalance: true,
      balancePayload: {
        items: [
          {
            paidType: 'Paid',
            entitlementMode: 'Limited',
            entitledDays: 12,
            accruedDays: 1,
            usedDays: 0.5,
            pendingDays: 0,
            remainingDays: 0.5,
            isUnlimited: false,
            allowNegativeBalance: false,
          },
          {
            paidType: 'Unpaid',
            entitlementMode: 'Unlimited',
            entitledDays: null,
            accruedDays: null,
            usedDays: 0,
            pendingDays: 0,
            remainingDays: null,
            isUnlimited: true,
            allowNegativeBalance: true,
          },
        ],
      },
    };
    await installLeaveCenterRoutes(page, state);

    await gotoLeaveCenter(page, 'my-requests');
    await clickLeaveRequest(page);

    const dialog = page.getByRole('dialog');
    await dialog.getByRole('combobox', { name: /Staff \*/i }).fill(employee.fullName);
    await page.getByRole('option', { name: new RegExp(employee.fullName, 'i') }).click();
    await expect(dialog.getByText(/Effective leave policy/i)).toBeVisible();
    await chooseComboboxOption(dialog, 1, /^Paid$/i);
    await fillSegmentedDate(dialog, /Start Date/i, leaveDate());
    await fillSegmentedDate(dialog, /End Date/i, leaveDate());
    await dialog.getByLabel(/Reason for leave/i).fill('Over balance paid leave');

    await expect(dialog.getByText(/Paid leave balance is 0.5 day\(s\)/i)).toBeVisible();
    await dialog.getByRole('button', { name: /^Submit$/i }).click();
    await expect(
      dialog.getByText('The server found insufficient paid leave balance.')
    ).toBeVisible();
    expect(state.paidForm).toContain('name="paidType"\r\n\r\nPaid');
    await dialog.getByRole('button', { name: 'Keep editing' }).click();
    await expect(dialog.getByLabel(/Reason for leave/i)).toHaveValue('Over balance paid leave');
  });

  test('shows accrued, unlimited, negative balances and submits Paid and Unpaid requests', async ({
    page,
  }) => {
    const state: { paidForm?: string; unpaidForm?: string } = {};
    await installLeaveCenterRoutes(page, state);

    await gotoLeaveCenter(page, 'balance');
    await page
      .getByRole('region', { name: 'Paid leave balance', exact: true })
      .getByRole('button', { name: 'Balance details' })
      .click();
    await expect(page.getByText('Accrued').first()).toBeVisible();
    await expect(page.getByText('-1').first()).toBeVisible();
    const unpaidBalanceRow = page.getByRole('region', { name: 'Unpaid leave balance' });
    await expect(unpaidBalanceRow).toBeVisible();
    await expect(unpaidBalanceRow.getByText('Unlimited')).toBeVisible();
    await page.getByRole('tab', { name: /My Requests/i }).click();

    const submitLeaveRequest = async (paidType: 'Paid' | 'Unpaid', reason: string) => {
      await clickLeaveRequest(page);
      const dialog = page.getByRole('dialog');
      await dialog.getByRole('combobox', { name: /Staff \*/i }).fill(employee.fullName);
      await page.getByRole('option', { name: new RegExp(employee.fullName, 'i') }).click();
      await expect(dialog.getByText(/Effective leave policy/i)).toBeVisible();
      await chooseComboboxOption(dialog, 1, new RegExp(`^${paidType}$`, 'i'));
      await fillSegmentedDate(dialog, /Start Date/i, leaveDate());
      await fillSegmentedDate(dialog, /End Date/i, leaveDate());
      await dialog.getByLabel(/Reason for leave/i).fill(reason);
      await dialog.getByRole('button', { name: /^Submit$/i }).click();
      await expect
        .poll(() => (paidType === 'Paid' ? state.paidForm : state.unpaidForm))
        .toBeTruthy();
    };

    await submitLeaveRequest('Paid', 'Monthly accrued paid leave');
    await submitLeaveRequest('Unpaid', 'Unpaid leave fallback');

    expect(state.paidForm).toContain('name="paidType"\r\n\r\nPaid');
    expect(state.unpaidForm).toContain('name="paidType"\r\n\r\nUnpaid');
    expect(`${state.paidForm}${state.unpaidForm}`).not.toContain('leaveTypeId');
    expect(`${state.paidForm}${state.unpaidForm}`).not.toContain('leaveTypeMasterId');
  });
});
