import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

import { syntheticPayments } from './payments';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = fileURLToPath(new URL('../../../', import.meta.url));
const auth = fileURLToPath(new URL('../staff-policy-access/auth.ts', import.meta.url));
const navigation = `${here}/navigation.tsx`;
let started = 0;
const defaultSettings = () => ({
  mode: 'Legacy',
  version: 0,
  approverId: null,
  alternateApproverId: null,
  allowSelfFinalization: false,
  sectionRoutes: [] as { stageId: string; roleId: string }[],
});
let approvalSettings = defaultSettings();
let sectionBatch: {
  state: 'Pending' | 'Reviewed' | 'Returned';
  version: number;
  resolutionReason?: string;
} | null = null;
let locked = false;
const section = { id: 'stage-primary', name: 'Primary' };
const reviewerRole = { id: 'role-primary', name: 'Primary principal' };
const reviewer = { id: 'section-reviewer', name: 'Test Section Principal' };
const attendanceEvidence = {
  employeeId: 'fixture-staff-1',
  employeeName: 'Asha Rao',
  employeeIdentifier: 'PAY-001',
  payableDays: 22,
  presentDays: 19,
  totalWorkingDays: 22,
  halfWorkingDays: 0,
  leaveUnitsByTypeJson: '{"leave":3}',
};
const staffEvidence = {
  ...attendanceEvidence,
  totalEarnings: 42000,
  totalDeduction: 3600,
  netPay: 38400,
};
const sectionBatchDto = (actor: string) => sectionBatch && ({
  id: 'section-batch-1',
  ...sectionBatch,
  stageId: section.id,
  stageName: section.name,
  reviewerRoleId: reviewerRole.id,
  reviewerRoleName: reviewerRole.name,
  staffCount: 1,
  cycleId: approvalSettings.mode === 'Combined' ? 'cycle' : null,
  netPay: actor === 'review-only' ? 0 : staffEvidence.netPay,
  salaryVisible: actor !== 'review-only',
  isStale: false,
  resolvedByName: sectionBatch.state === 'Pending' ? null : reviewer.name,
  allowedActions: [reviewer.id, 'review-only'].includes(actor) && sectionBatch.state === 'Pending' ? ['review', 'return'] : [],
});
const parentBatch = (actor: string) => ({
  id: 'cycle', cycleId: 'cycle', staffCount: 1, salaryVisible: true, netPay: staffEvidence.netPay,
  version: sectionBatch?.version ?? 1, isStale: false,
  state: locked ? 'Finalized' : sectionBatch?.state === 'Reviewed' ? 'Pending' : 'Waiting',
  returnedEmployeeIds: sectionBatch?.state === 'Returned' ? [staffEvidence.employeeId] : [],
  resolutionReason: sectionBatch?.resolutionReason,
  allowedActions: actor === 'principal' && sectionBatch?.state === 'Reviewed' && !locked ? ['finalize', 'return'] : [],
});
const approvalBatches = (actor: string) => {
  if (!sectionBatch) return [];
  if (approvalSettings.mode !== 'Combined' || actor === 'review-only') return [sectionBatchDto(actor)];
  return actor === 'principal' ? [parentBatch(actor)] : [parentBatch(actor), sectionBatchDto(actor)];
};
const months = new Map([['run-1', '2026-09']]);
const status = (id = 'run-1') => ({
  id,
  month: months.get(id) ?? '2026-09',
  academicYearId: 'year-2026',
  status: 'SUCCEEDED',
  isCurrent: true,
  employeeCount: 1,
  completedEmployees: 1,
  errorCode: null,
  errorMessage: null,
});
export default defineConfig({
  root: here,
  publicDir: `${repo}/public`,
  cacheDir: `${repo}/.artifacts/payroll-overview/vite`,
  resolve: {
    alias: [
      { find: 'next/navigation', replacement: navigation },
      { find: 'next/link', replacement: navigation },
      { find: 'next-auth/react', replacement: auth },
      {
        find: 'next/dynamic',
        replacement: fileURLToPath(new URL('../hr-setup/dynamic.tsx', import.meta.url)),
      },
      { find: 'src', replacement: `${repo}/src` },
    ],
  },
  define: {
    'process.env': JSON.stringify({ NEXT_PUBLIC_API_URL: '', BUILD_STATIC_EXPORT: 'false' }),
  },
  oxc: { jsx: { runtime: 'automatic' } },
  server: { host: '127.0.0.1', port: 4596, strictPort: true, fs: { allow: [repo] } },
  plugins: [
    {
      name: 'synthetic-payroll-api',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          const path = req.url?.split('?')[0];
          if (path !== '/fixture/state' && !path?.startsWith('/api/')) return next();
          res.setHeader('Content-Type', 'application/json');
          if (path === '/fixture/state') {
            if (req.method === 'POST') {
              started = 0;
              months.clear();
              months.set('run-1', '2026-09');
              approvalSettings = defaultSettings();
              sectionBatch = null;
              locked = false;
            }
            return res.end(JSON.stringify({ started }));
          }
          let body = '';
          for await (const chunk of req) body += chunk;
          const input = body ? JSON.parse(body) : {};
          const actor = req.headers.cookie?.match(/(?:^|; )payrollFixtureActor=([^;]+)/)?.[1] ?? '';
          const json = (value: unknown) => res.end(JSON.stringify(value));
          if (path === '/api/employees/staff-1/payroll/bank-changes/request-1/decision') {
            res.statusCode = req.method === 'POST' && typeof input === 'boolean' && (!input || actor === 'reviewer') ? 204 : 403;
            return res.end();
          }
          if (path === '/api/payroll/salary-payments' || path === '/api/payroll/salary-payments/selection') {
            if (actor !== 'payments') {
              res.statusCode = 403;
              return json({detail:'Payments access required.'});
            }
            const params = new URL(req.url!, 'http://127.0.0.1').searchParams;
            return json(syntheticPayments(params, path.endsWith('/selection') ? input : undefined));
          }
          if (req.method === 'GET' && /^\/api\/payroll\/run\/(previews|submissions)\/[^/]+\/undecided-leave$/.test(path))
            return json([]);
          if (path === '/api/payroll/run/approval-settings')
            return json({ ...approvalSettings, canManage: actor === 'manager' });
          if (path === '/api/payroll/run/approval-settings/section-options')
            return json({
              stages: [
                { id: 'old', name: 'Primary (previous year)', academicYearId: 'year-2025' },
                { ...section, academicYearId: 'year-2026' },
              ],
              roles: [reviewerRole],
            });
          if (path === '/api/payroll/run/approval-settings/section-reviewers') return json([reviewer]);
          if (path === '/api/payroll/run/approval-settings/workflow' && req.method === 'PUT') {
            approvalSettings = {
              ...approvalSettings,
              mode: input.mode,
              approverId: input.approverId,
              alternateApproverId: input.alternateApproverId,
              allowSelfFinalization: input.allowSelfFinalization,
              version: approvalSettings.version + 1,
              sectionRoutes: input.sectionRoutes,
            };
            return json({ ...approvalSettings, canManage: actor === 'manager' });
          }
          if (path === '/api/payroll/run/section-options') return json([]);
          if (path === '/api/payroll/run/funding-options')
            return json([
              {
                id: 'fixture-payroll-bank',
                name: 'School payroll bank',
                isDefault: true,
                openingBalance: 1_000_000,
                credits: 0,
                debits: 0,
                availableBalance: 1_000_000,
              },
            ]);
          if (path === '/api/payroll/run/section-reviews' && req.method === 'POST') {
            sectionBatch = { state: 'Pending', version: 1 };
            return json(approvalBatches(actor));
          }
          if (path === '/api/payroll/run/submissions/summary' || path === '/api/payroll/run/submissions/page') {
            const batches = approvalBatches(actor);
            const summary = {
              totalCount: batches.length,
              pendingSections: batches.filter((b) => b?.state === 'Pending' && 'stageId' in b).length,
              pendingApprovals: batches.filter((b) => b?.state === 'Pending' && !('stageId' in b)).length,
              hasCorrections: batches.some((b) =>
                b?.state === 'Waiting' && 'returnedEmployeeIds' in b && b.returnedEmployeeIds.length),
            };
            return json(path.endsWith('/summary') ? summary : { items: batches, summary, offset: 0 });
          }
          if (path === '/api/payroll/run/submissions') return json(approvalBatches(actor));
          if (path === '/api/payroll/run/submissions/cycle/staff' && actor !== 'review-only')
            return json({ submission: parentBatch(actor), items: [staffEvidence], totalCount: 1 });
          if (path === '/api/payroll/run/submissions/cycle/finalize' && actor === 'principal' && sectionBatch?.state === 'Reviewed') {
            locked = true;
            return json(parentBatch(actor));
          }
          if (path === '/api/payroll/run/submissions/cycle/return' && actor === 'principal' && sectionBatch?.state === 'Reviewed') {
            sectionBatch = { state: 'Returned', version: sectionBatch.version + 1, resolutionReason: input.reason };
            return json(parentBatch(actor));
          }
          if (path === '/api/payroll/run/submissions/section-batch-1/staff')
            return json({ submission: sectionBatchDto(actor), totalCount: 1, items: [actor === 'review-only' ? attendanceEvidence : staffEvidence] });
          if (sectionBatch && [reviewer.id, 'review-only'].includes(actor) && req.method === 'POST') {
            if (path === '/api/payroll/run/submissions/section-batch-1/review') {
              sectionBatch = { state: 'Reviewed', version: sectionBatch.version + 1 };
              return json(sectionBatchDto(actor));
            }
            if (path === '/api/payroll/run/submissions/section-batch-1/return') {
              sectionBatch = {
                state: 'Returned',
                version: sectionBatch.version + 1,
                resolutionReason: input.reason,
              };
              return json(sectionBatchDto(actor));
            }
          }
          if (path === '/api/payroll/run' && req.method === 'POST') {
            if (sectionBatch && sectionBatch.state !== 'Reviewed' && !input.sectionReviewOverrideReason?.trim()) {
              res.statusCode = 400;
              return json({ error: {
                code: 'PAYROLL_SECTION_REVIEW_OVERRIDE_REQUIRED',
                message: 'An override reason is required.',
              } });
            }
            locked = true;
            return json({ employeesProcessed: 1, employeesFailed: 0, message: 'Payroll locked.' });
          }
          if (path === '/api/payroll/run/approval-settings/approvers')
            return res.end(JSON.stringify([{ id: 'principal', name: 'Test Principal' }]));
          if (path === '/api/payroll/run/overview') {
            const { searchParams } = new URL(req.url!, 'http://127.0.0.1');
            const month = searchParams.get('month')!;
            const calculated = Array.from(months.values()).includes(month);
            const canViewCycle = actor !== 'overview-payslips';
            return json({
              month,
              generatedAt: '2026-09-30T05:30:00Z',
              capabilities: {
                canViewCycle,
                canViewWorkingAmounts: canViewCycle,
                canViewIssuedAmounts: true,
              },
              cycle: canViewCycle
                ? {
                    staffCount: 2,
                    notCalculated: calculated ? 0 : 2,
                    toReview: calculated ? 1 : 0,
                    reviewed: calculated && !locked ? 1 : 0,
                    submitted: 0,
                    issued: calculated && locked ? 1 : 0,
                    paid: 0,
                    underReview: 0,
                    blockedCount: calculated ? 1 : 0,
                    missingAttendanceCount: 0,
                    missingSalaryStructureCount: 0,
                    policyConfigurationIssueCount: 0,
                    blockingIssues: calculated
                      ? [
                          { code: 'ESI_WAGE_CLASSIFICATION_REQUIRED', count: 1 },
                          { code: 'NEW_UNKNOWN_BLOCKER', count: 1 },
                        ]
                      : [],
                    runState: calculated ? 'Current' : 'NotStarted',
                    lastCalculatedAt: calculated ? '2026-09-29T05:30:00Z' : null,
                  }
                : null,
              amounts: {
                workingNetPay: canViewCycle && calculated ? 70400 : null,
                issuedNetPay: calculated && locked ? 38400 : 0,
                paidNetPay: 0,
                underReviewNetPay: 0,
              },
              trend: [{ month, staffCount: calculated && locked ? 1 : 0, netPay: calculated && locked ? 38400 : 0 }],
            });
          }
          if (path === '/api/payroll/run/previews/current') {
            const { searchParams } = new URL(req.url!, 'http://127.0.0.1');
            const month = searchParams.get('month');
            const match = Array.from(months.entries()).reverse().find((entry) => entry[1] === month);
            return res.end(JSON.stringify({ currentRun: match ? status(match[0]) : null }));
          }
          if (path === '/api/payroll/run/previews') {
            started += 1;
            const id =
              !input.refresh && input.month === '2026-09'
                ? 'run-1'
                : `run-${input.month}-${started}`;
            months.set(id, input.month);
            return res.end(JSON.stringify(status(id)));
          }
          if (path?.endsWith('/employees') || path === '/api/payroll/run/register') {
            const criteria = new URL(req.url!, 'http://127.0.0.1').searchParams;
            const requestedMonth = criteria.get('month');
            const id = requestedMonth
              ? Array.from(months.entries()).reverse().find((entry) => entry[1] === requestedMonth)?.[0]
              : path.split('/').at(-2);
            const registerRows = id && path === '/api/payroll/run/register'
              ? [
                  {
                    employeeId: 'fixture-staff-1', employeeName: 'Asha Rao',
                    employeeIdentifier: 'PAY-001', payableDays: 22, totalWorkingDays: 22,
                    fullGrossSalary: 39500, grossSalary: 39500, additionalEarnings: 2500,
                    totalEarnings: 42000, totalDeduction: 3600, netPay: 38400,
                    previousMonthNetPay: 37800, netPayDelta: 600, netPayDeltaPercent: 1.59,
                    reviewStatus: locked ? 'LOCKED' : 'REVIEWED', isLocked: locked, issueCodes: [],
                    hasPendingSectionReview: !locked && sectionBatch?.state === 'Pending',
                    isSubmitted: !locked && approvalSettings.mode === 'Combined' && sectionBatch?.state === 'Reviewed',
                  },
                  {
                    employeeId: 'fixture-staff-2', employeeName: 'Vikram Shah',
                    employeeIdentifier: 'PAY-002', payableDays: 20, totalWorkingDays: 22,
                    fullGrossSalary: 38280, grossSalary: 34800, additionalEarnings: 0,
                    totalEarnings: 34800, totalDeduction: 2800, netPay: 32000,
                    previousMonthNetPay: 33800, netPayDelta: -1800, netPayDeltaPercent: -5.33,
                    reviewStatus: 'PENDING', issueCodes: ['ESI_WAGE_CLASSIFICATION_REQUIRED'],
                  },
                ]
              : [];
            const search = criteria.get('search')?.toLowerCase();
            const reviewState = criteria.get('reviewState');
            const issueCode = criteria.get('issueCode');
            const issueClass = criteria.get('issueClass');
            const employeeId = criteria.get('employeeId');
            const compact = criteria.get('compact') === 'true';
            const matchingRows = registerRows.filter((row) =>
              (!employeeId || employeeId === row.employeeId) &&
              (!search || `${row.employeeName} ${row.employeeIdentifier}`.toLowerCase().includes(search)) &&
              (!reviewState || row.reviewStatus === reviewState) &&
              (!issueCode || row.issueCodes.some((code) => code === issueCode)) &&
              (!issueClass || (issueClass === 'CLEAN' ? !row.issueCodes.length : row.issueCodes.length > 0))
            );
            const sort = criteria.get('sort');
            const direction = criteria.get('descending') === 'true' ? -1 : 1;
            matchingRows.sort((left, right) => {
              if (sort === 'payableDays' || sort === 'netPay' || sort === 'netPayDelta')
                return direction * (left[sort] - right[sort]);
              return direction * left.employeeName.localeCompare(right.employeeName);
            });
            return res.end(
              JSON.stringify({
                previewLookup: criteria.get('includePreview') === 'true'
                  ? { currentRun: id ? status(id) : null }
                  : undefined,
                previewRunId: id ?? null,
                isCurrent: Boolean(id),
                isGenerated: false,
                totalCount: matchingRows.length,
                currentPage: 0,
                pageSize: 25,
                registerItems: compact
                  ? matchingRows.map((row) => ({ ...row, hasPayrollAdjustments: false }))
                  : undefined,
                items: compact ? [] : matchingRows.map((row) => ({
                  ...row,
                  presentDays: row.payableDays,
                  prorationFactor: row.payableDays / row.totalWorkingDays,
                  dayCalculationMode: 'Working days',
                  payrollAdjustments: [],
                })),
                readiness: {
                  month: requestedMonth ?? months.get(id!) ?? '2026-09',
                  employeeCount: registerRows.length || 1,
                  snapshotCount: registerRows.length || 1,
                  lockedCount: locked ? 1 : 0,
                  reviewedCount: id === 'run-1' ? 1 : 0,
                  missingAttendanceCount: 0,
                  missingSalaryStructureCount: 0,
                  policyConfigurationIssueCount: 0,
                  blockingIssues: ['ESI_WAGE_CLASSIFICATION_REQUIRED', 'NEW_UNKNOWN_BLOCKER'],
                },
              })
            );
          }
          if (path?.startsWith('/api/payroll/run/previews/'))
            return res.end(JSON.stringify(status(path.split('/').at(-1))));
          return res.end(JSON.stringify({ items: [], totalCount: 0 }));
        });
      },
    },
  ],
});
