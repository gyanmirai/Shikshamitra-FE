import type {
  AssignmentCommit,
  AssignmentPolicy,
  AssignmentRequest,
  AssignmentPreview,
  AssignmentContext,
  AssignmentCandidate,
  OptionalServiceRestartResult,
} from 'src/redux/finance/studentFeeAssignment';

import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import {
  classType,
  financeModuleType,
  financePolicyType,
  studentAdmissionType,
} from 'src/redux/tagTypes';

const policyOptions: AssignmentPolicy[] = [
  {
    family: 'collection',
    policyId: 'collection',
    versionId: 'collection-v2',
    name: 'School collection policy',
    version: 2,
    source: 'FeeStructure',
    headTreatment: {
      tuition: 'No penalty assessed on assignment.',
      transport: 'No penalty assessed on assignment.',
    },
  },
  {
    family: 'collection',
    policyId: 'alternate',
    versionId: 'alternate-v1',
    name: 'Extended grace collection',
    version: 1,
    headTreatment: {},
  },
  {
    family: 'concession',
    policyId: 'merit',
    versionId: 'merit-v1',
    name: 'Merit concession',
    version: 1,
    headTreatment: {},
  },
  {
    family: 'refund',
    policyId: 'refund',
    versionId: 'refund-v1',
    name: 'School refund policy',
    version: 1,
    headTreatment: {},
  },
  {
    family: 'proration',
    policyId: 'proration',
    versionId: 'proration-v1',
    name: 'Daily service proration',
    version: 1,
    headTreatment: {},
  },
];
const stamps = new Map<string, number>();
const unpaidEdit = new URLSearchParams(window.location.search).has('unpaidEdit');
const paidEdit = new URLSearchParams(window.location.search).has('paidEdit');
const optionalService = new URLSearchParams(window.location.search).has('optionalService');
const optionalServiceRestart = new URLSearchParams(window.location.search).has(
  'optionalServiceRestart'
);
const restartAlreadyBilled = new URLSearchParams(window.location.search).has(
  'restartAlreadyBilled'
);
const activateTransport = new URLSearchParams(window.location.search).has('activateTransport');
const bulkSidebar = new URLSearchParams(window.location.search).has('bulkSidebar');
const installmentStress = new URLSearchParams(window.location.search).has('installmentStress');
const classDefault = new URLSearchParams(window.location.search).has('classDefault');
const alternative = { id: 'alternative', name: 'Class 5 alternate fees', isClassDefault: false };

export const candidate: AssignmentCandidate = {
  policies: policyOptions.filter((p) => p.versionId !== 'alternate-v1'),
  id: 'structure',
  name: 'Class 5 fees 2026–27',
  revisionNumber: 2,
  academicYearId: 'year',
  standardId: 'class',
  isClassDefault: classDefault,
  total: 16000,
  heads: [
    {
      feeHeadId: 'tuition',
      feeHeadName: 'Tuition',
      isOptional: false,
      isOneTime: false,
      included: true,
      configuredAmount: 12000,
      effectiveAmount: 12000,
      amountBasis: 'AnnualTotal',
      obligation: 12000,
      verification: 'Configured academic year',
    },
    {
      feeHeadId: 'transport',
      feeHeadName: 'Transport',
      isOptional: true,
      isOneTime: false,
      included: false,
      configuredAmount: 4000,
      effectiveAmount: 4000,
      amountBasis: 'AnnualTotal',
      obligation: 0,
      supportsTransportSource: true,
      verification: 'Configured academic year',
    },
  ],
};
if (optionalService) {
  candidate.heads.push({
    ...candidate.heads[1],
    feeHeadId: 'activity',
    feeHeadName: 'After-school activity',
  });
}
if (bulkSidebar) {
  candidate.heads.push(
    ...Array.from({ length: 6 }, (_, index) => ({
      ...candidate.heads[0],
      feeHeadId: `activity-${index}`,
      feeHeadName: `Academic activity ${index + 1}`,
    }))
  );
  candidate.total = candidate.heads.reduce((sum, head) => sum + (head.configuredAmount ?? 0), 0);
}
// Opt-in long schedule for dialog scrolling and column-width browser checks.
if (installmentStress) {
  candidate.heads[0].feeHeadName =
    'Annual Tuition Including Academic Materials and Classroom Learning Activities';
  candidate.heads.push(
    ...Array.from({ length: 2 }, (_, index) => ({
      ...candidate.heads[0],
      feeHeadId: `schedule-stress-${index}`,
      feeHeadName: `Extended Academic Enrichment and Student Development Programme ${index + 1}`,
    }))
  );
  candidate.total = candidate.heads.reduce((sum, head) => sum + (head.configuredAmount ?? 0), 0);
}
// Keep existing fixed fixtures stable; opt into variable pricing for browser checks.
if (new URLSearchParams(window.location.search).has('variableFees')) {
  candidate.heads[1] = {
    ...candidate.heads[1],
    isVariable: true,
    configuredAmount: null,
    effectiveAmount: null,
    supportsTransportSource: false,
  };
  candidate.heads.push({
    ...candidate.heads[0],
    feeHeadId: 'hostel',
    feeHeadName: 'Hostel',
    isVariable: true,
    configuredAmount: null,
    effectiveAmount: null,
  });
}
if (new URLSearchParams(window.location.search).has('financeFeeDefaults')) {
  candidate.boardStartDate = '2026-04-01';
  candidate.boardEndDate = '2027-02-15';
  candidate.heads[1].supportsMonthlyRate = true;
  candidate.heads.push({
    ...candidate.heads[0],
    feeHeadId: 'registration',
    feeHeadName: 'Registration Fee',
    usesSingleServiceMonth: true,
    configuredAmount: 100,
    effectiveAmount: 100,
    amountBasis: 'OneTime',
  });
}
const saved = new Map<string, AssignmentCommit>();
// Opt-in browser scenarios exercise production UI states without financial writes.
const admissionScenario = new URLSearchParams(window.location.search).get('admission');
const commitAttempts = new Map<string, number>();
function assignmentContext(studentId: string): AssignmentContext {
  const assigned = saved.get(studentId);
  const admission = Boolean(admissionScenario);
  const joiningDate = studentId === 'student-two' ? '2026-08-16' : '2026-07-15';
  const context: AssignmentContext = {
    studentId,
    academicYearId: 'year',
    status: assigned ? 'Assigned' : admission ? 'Selected' : 'Unassigned',
    source: admission ? 'Admission' : 'Finance',
    assignmentId: assigned?.assignmentId,
    canEditStructure: Boolean(unpaidEdit && assigned && !(paidEdit && studentId === 'student-one')),
    assignmentConcurrencyStamp: String(stamps.get(studentId) ?? 0),
    assignedAssignment: assigned?.assignment,
    structureEditBlocker:
      paidEdit && studentId === 'student-one'
        ? 'Payment has been recorded. Only policies can be edited.'
        : undefined,
    applicationId: admission ? `application-${studentId}` : null,
    structureId: assigned?.assignment.structureId ?? (admission ? candidate.id : null),
    structureRevision:
      assigned?.assignment.revisionNumber ?? (admission ? candidate.revisionNumber : null),
    joiningDate: admission ? joiningDate : null,
    chargeStartDate: admission ? joiningDate : null,
    chargeEndDate: admission ? '2027-03-31' : null,
    prorationPolicy: admission ? { ...policyOptions[4], source: 'AcademicYearDefault' } : null,
    admissionFeeHeadIds: admission ? ['tuition', 'transport'] : [],
    selectedOptionalFeeHeadIds: admission && studentId === 'student-two' ? ['transport'] : [],
    variableFeeHeads: [],
  };
  if (!assigned && ['attention', 'missing-date'].includes(admissionScenario ?? '')) {
    context.status = 'NeedsAttention';
    context.blocker =
      admissionScenario === 'missing-date'
        ? 'Save the actual joining date in Registration before assigning fees.'
        : 'The admission selection does not match the student academic context.';
  }
  if (!assigned && admissionScenario === 'prepared') {
    context.status = 'Prepared';
    context.financeFeeAccountId = `account-${studentId}`;
    const evidence = preview({
      studentId,
      academicYearId: 'year',
      standardFeeStructureId: candidate.id,
      selectedOptionalFeeHeadIds: [],
      servicePeriods: [
        {
          feeHeadId: 'tuition',
          source: 'Registration',
          sourceReferenceId: context.applicationId!,
          startDate: joiningDate,
          endDate: '2027-03-31',
        },
      ],
      feeHeadDetails: [],
    });
    evidence.lines = evidence.lines.map((line, index) => ({
      ...line,
      dueFeeId: `prepared-${studentId}-${index}`,
      paidAmount: index === 0 ? 2000 : 0,
      outstandingAmount: line.proratedAmount - (index === 0 ? 2000 : 0),
    }));
    context.preparedAssignment = evidence;
  }
  return context;
}
function preview(input: AssignmentRequest): AssignmentPreview {
  const structure = classDefault && input.standardFeeStructureId === alternative.id
    ? alternative
    : candidate;
  const heads = candidate.heads.map((head) => {
    const included = !head.isOptional || input.selectedOptionalFeeHeadIds.includes(head.feeHeadId);
    const effectiveAmount = head.isVariable
      ? input.variableFeeHeads?.find((h) => h.feeHeadId === head.feeHeadId)?.amount
      : (input.feeHeadDetails.find((h) => h.feeHeadId === head.feeHeadId)?.amount ??
        head.configuredAmount);
    if (included && effectiveAmount == null) throw new Error('Included head requires an amount');
    return {
      ...head,
      included,
      effectiveAmount: included ? (effectiveAmount ?? null) : null,
      obligation: included ? effectiveAmount! : 0,
      zeroAmountReason: input.variableFeeHeads?.find((h) => h.feeHeadId === head.feeHeadId)
        ?.zeroAmountReason,
      paymentTermName:
        bulkSidebar || installmentStress ? 'Twelve installments' : 'Two installments',
      paymentTermVersionNumber: 3,
      servicePeriod: input.servicePeriods.find((p) => p.feeHeadId === head.feeHeadId) ?? {
        feeHeadId: head.feeHeadId,
        source: 'AcademicYear' as const,
        startDate: '2026-04-01T00:00:00Z',
        endDate: '2027-03-31T00:00:00Z',
      },
    };
  });
  const lines = heads
    .filter((h) => h.included)
    .flatMap((h) =>
      (bulkSidebar || installmentStress ? [...Array<number>(11).fill(8), 12] : [60, 40]).map(
        (share, i) => ({
          feeHeadId: h.feeHeadId,
          feeHeadName: h.feeHeadName,
          installmentLabel: `Installment ${i + 1}`,
          sequence: i + 1,
          dueDate:
            bulkSidebar || installmentStress
              ? new Date(Date.UTC(2026, 3 + i, 10)).toISOString().slice(0, 10)
              : i === 0
                ? '2026-04-10'
                : '2026-10-10',
          demandDate:
            bulkSidebar || installmentStress
              ? new Date(Date.UTC(2026, 3 + i, 1)).toISOString().slice(0, 10)
              : i === 0
                ? '2026-04-01'
                : '2026-10-01',
          allocationPercentage: share,
          scheduledAmount: (h.effectiveAmount! * share) / 100,
          proratedAmount: (h.obligation * share) / 100,
          paidAmount: 0,
          outstandingAmount: (h.obligation * share) / 100,
          ...(installmentStress && {
            explanation: 'Recorded payment-term share for this installment.',
          }),
        })
      )
    );
  return {
    studentId: input.studentId,
    ...(admissionScenario && {
      assignmentSource: 'Admission' as const,
      applicationId: `application-${input.studentId}`,
      registrationJoiningDate: input.studentId === 'student-two' ? '2026-08-16' : '2026-07-15',
      chargeStartDate: input.studentId === 'student-two' ? '2026-08-16' : '2026-07-15',
      chargeEndDate: '2027-03-31',
    }),
    academicYearId: 'year',
    structureId: structure.id,
    structureName: structure.name,
    revisionNumber: 2,
    currency: 'INR',
    scheduledTotal: lines.reduce((sum, l) => sum + l.scheduledAmount, 0),
    proratedTotal: lines.reduce((sum, l) => sum + l.proratedAmount, 0),
    reductionTotal: 0,
    overrideReason: input.overrideReason,
    previewToken: `fixture-${input.studentId}`,
    heads,
    lines,
    warnings: ['Synthetic preview: calculation accuracy is covered by backend tests.'],
    policyOverrideReason: input.policyOverrideReason,
    policies: (candidate.policies ?? []).flatMap((defaultPolicy) => {
      const selection = input.policies?.find((p) => p.family === defaultPolicy.family);
      const selected = selection
        ? policyOptions.find((p) => p.versionId === selection.versionId)
        : defaultPolicy;
      return selected
        ? [
            {
              ...selected,
              source:
                selected.versionId === defaultPolicy.versionId ? 'FeeStructure' : 'StudentOverride',
            },
          ]
        : [];
    }),
  };
}
function commit(input: AssignmentRequest): AssignmentCommit {
  if (saved.has(input.studentId) && !input.editAssignmentId)
    return { ...saved.get(input.studentId)!, outcome: 'AlreadyAssigned' };
  const result: AssignmentCommit = {
    assignmentId: `assignment-${input.studentId}`,
    outcome: 'Assigned',
    assignment:
      admissionScenario === 'prepared'
        ? assignmentContext(input.studentId).preparedAssignment!
        : preview(input),
  };
  saved.set(input.studentId, result);
  if (input.editAssignmentId) stamps.set(input.studentId, (stamps.get(input.studentId) ?? 0) + 1);
  return result;
}
// Opt into saved evidence so drawer checks do not depend on completing a new assignment.
if (new URLSearchParams(window.location.search).has('assignedView')) {
  commit({
    studentId: 'student-one',
    academicYearId: 'year',
    standardFeeStructureId: candidate.id,
    selectedOptionalFeeHeadIds: [],
    servicePeriods: [],
    feeHeadDetails: [],
  });
}
if (unpaidEdit) {
  ['student-one', 'student-two'].forEach((studentId) =>
    commit({
      studentId,
      academicYearId: 'year',
      standardFeeStructureId: candidate.id,
      selectedOptionalFeeHeadIds:
        optionalService && !activateTransport && studentId === 'student-one' ? ['transport'] : [],
      servicePeriods: [],
      feeHeadDetails: [],
      variableFeeHeads: candidate.heads
        .filter((head) => head.isVariable && !head.isOptional)
        .map((head) => ({ feeHeadId: head.feeHeadId, amount: 5000 })),
    })
  );
}
if (optionalServiceRestart) {
  const assignment = saved.get('student-one')?.assignment;
  const transport = assignment?.heads.find((head) => head.feeHeadId === 'transport');
  const cancelled = assignment?.lines.filter((line) => line.feeHeadId === 'transport').at(-1);
  if (transport && cancelled) {
    transport.optionalServiceEndDate = restartAlreadyBilled ? '2026-12-31' : '2026-11-15';
    cancelled.optionalServiceCancellationAmount = cancelled.outstandingAmount;
    cancelled.outstandingAmount = 0;
  }
}
const realApi = new URLSearchParams(window.location.search).has('realApi');
const realBaseQuery = fetchBaseQuery({ baseUrl: '/api' });

export const api = createApi({
  reducerPath: 'api',
  tagTypes: [
    ...Object.values(financeModuleType),
    ...Object.values(financePolicyType),
    ...Object.values(studentAdmissionType),
    ...Object.values(classType),
  ],
  baseQuery: async (args: { url: string; body?: any; params?: any }, queryApi, extraOptions) => {
    if (realApi) return realBaseQuery(args, queryApi, extraOptions);
    (window as any).assignmentReadRequests = [
      ...((window as any).assignmentReadRequests ?? []),
      { url: args.url, body: args.body, params: args.params },
    ];
    if (args.body?.editAssignmentId && paidEdit && args.body.studentId === 'student-one')
      return { error: { status: 409, data: { code: 'Finance:Assignment:StructureEditBlocked' } } };
    if (args.url.endsWith('/contexts')) {
      if (admissionScenario === 'context-error')
        return {
          error: { status: 503, data: { detail: 'Synthetic context service unavailable.' } },
        };
      return {
        data: args.body.studentIds.map((id: string) => {
          const context = assignmentContext(id);
          if (args.body.includeEditDetails !== false || context.status !== 'Assigned')
            return context;
          const {
            assignedAssignment,
            preparedAssignment,
            canEditStructure,
            structureEditBlocker,
            prorationPolicy,
            ...lightweight
          } = context;
          return lightweight;
        }),
      };
    }
    if (args.url.endsWith('/policy-options')) return { data: policyOptions };
    if (args.url.endsWith('/history')) {
      const entries = [
        {
          id: 'history-transport',
          action: 'Optional service added',
          occurredAt: '2026-11-23T10:30:00+05:30',
          actor: 'Finance admin',
          changes: [
            { field: 'Transport · assigned amount', feeHead: 'Transport', detail: 'assigned amount', before: null, after: 750, format: 'money' },
            { field: 'Transport · December · installment amount', feeHead: 'Transport', installment: 'December',
              detail: 'installment amount', before: 400, after: 750, format: 'money' },
          ],
        },
        {
          id: 'history-initial',
          action: 'Fee structure assigned',
          occurredAt: '2026-11-20T09:00:00+05:30',
          actor: 'Finance admin',
          changes: [{ field: 'Fee structure', before: null, after: 'Class 5 fees 2026–27 · v2' }],
        },
      ];
      return {
        data: {
          items: entries,
          totalCount: entries.length,
          currency: 'INR',
          hasIncompleteEvidence: false,
        },
      };
    }
    if (optionalServiceRestart && args.url.includes('/optional-service-restart')) {
      if (args.url.endsWith('/context')) {
        return {
          data: {
            earliestStartDate: restartAlreadyBilled ? '2026-12-31' : '2026-12-01',
            latestEndDate: restartAlreadyBilled ? '2027-01-31' : '2026-12-31',
            monthlyRate: 750,
            defaultProrationPolicyVersionId: 'proration-v1',
            defaultPaymentTermVersionId: 'monthly-v1',
            prorationPolicies: [
              { versionId: 'proration-v1', name: 'Daily service proration', version: 1 },
            ],
            paymentTerms: [{ versionId: 'monthly-v1', name: 'Monthly', version: 1 }],
            prepaidCredit: 300,
          },
        };
      }
      const { startDate, endDate, monthlyRate, previewToken } = args.body;
      const result: OptionalServiceRestartResult = {
        startDate,
        endDate,
        monthlyRate,
        scheduledTotal: restartAlreadyBilled ? 0 : monthlyRate,
        prorationReduction: 0,
        assignedTotal: restartAlreadyBilled ? 0 : monthlyRate,
        prepaidCredit: 300,
        existingInstallments: restartAlreadyBilled
          ? [
              {
                dueFeeId: 'existing-january-transport',
                installmentLabel: 'January 2027',
                coverageStartDate: '2027-01-01',
                coverageEndDate: '2027-01-31',
                billedAmount: 750,
                outstandingAmount: 100,
              },
            ]
          : [],
        lines: restartAlreadyBilled
          ? []
          : [
              {
                feeHeadId: 'transport',
                feeHeadName: 'Transport',
                installmentLabel: 'December 2026',
                sequence: 3,
                dueDate: '2026-12-10',
                coverageStartDate: startDate,
                coverageEndDate: '2026-12-31',
                eligibleDays: 31,
                optionalServicePeriodId: 'restart-period',
                ruleType: 'Daily',
                factor: 1,
                allocationPercentage: 100,
                scheduledAmount: monthlyRate,
                proratedAmount: monthlyRate,
                reductionAmount: 0,
                paidAmount: 0,
                outstandingAmount: monthlyRate,
              },
            ],
      };
      if (args.url.endsWith('/preview'))
        return { data: { ...result, previewToken: 'restart-preview' } };
      const savedAssignment = saved.get('student-one');
      if (!savedAssignment || previewToken !== 'restart-preview') {
        return { error: { status: 409, data: { code: 'Finance:Assignment:StalePreview' } } };
      }
      const { assignment } = savedAssignment;
      saved.set('student-one', {
        ...savedAssignment,
        assignment: {
          ...assignment,
          scheduledTotal: assignment.scheduledTotal + result.scheduledTotal,
          proratedTotal: assignment.proratedTotal + result.assignedTotal,
          lines: [...assignment.lines, ...result.lines],
          heads: assignment.heads.map((head) =>
            head.feeHeadId !== 'transport'
              ? head
              : {
                  ...head,
                  included: true,
                  optionalServiceEndDate: undefined,
                  originalOptionalServiceEndDate: head.optionalServiceEndDate,
                  obligation: head.obligation + result.assignedTotal,
                  optionalServicePeriods: [
                    {
                      id: 'restart-period',
                      startDate,
                      endDate,
                      monthlyRate,
                      assignedAmount: result.assignedTotal,
                      prorationPolicyName: 'Daily service proration',
                      prorationPolicyVersion: 1,
                    },
                  ],
                }
          ),
        },
      });
      return { data: result };
    }
    if (optionalService && /\/optional-service-stop(?:\/preview)?$/.test(args.url)) {
      const assignment = saved.get('student-one')?.assignment;
      const line = assignment?.lines
        .filter((item) => item.feeHeadId === args.body?.feeHeadId)
        .at(-1);
      if (!assignment || !line || line.optionalServiceCancellationAmount)
        return {
          error: {
            status: 409,
            data: { code: 'Finance:Assignment:OptionalServiceAlreadyStopped' },
          },
        };
      const cancelledAmount = line.outstandingAmount;
      if (args.url.endsWith('/preview'))
        return { data: { installmentCount: 1, cancelledAmount, previewToken: 'stop-preview' } };
      saved.set('student-one', {
        ...saved.get('student-one')!,
        assignment: {
          ...assignment,
          lines: assignment.lines.map((item) =>
            item === line
              ? {
                  ...item,
                  outstandingAmount: 0,
                  optionalServiceCancellationAmount: cancelledAmount,
                }
              : item
          ),
        },
      });
      return { data: { installmentCount: 1, cancelledAmount } };
    }
    if (args.url.endsWith('/policies')) {
      const id = args.url.split('/').at(-2)!;
      const assigned = saved.get(id);
      if (!assigned) return { error: { status: 404, data: {} } };
      const stamp = stamps.get(id) ?? 0;
      if (args.body.concurrencyStamp !== String(stamp))
        return { error: { status: 409, data: { code: 'Finance:Assignment:StalePreview' } } };
      const assignment = {
        ...assigned.assignment,
        originalPolicies: assigned.assignment.originalPolicies ?? assigned.assignment.policies,
        policies: args.body.policies.flatMap((selection: { versionId: string | null }) => {
          const policy = policyOptions.find((p) => p.versionId === selection.versionId);
          return policy ? [{ ...policy, source: 'StudentOverride' }] : [];
        }),
        policyOverrideReason: args.body.reason,
      };
      saved.set(id, { ...assigned, assignment });
      stamps.set(id, stamp + 1);
      return {
        data: {
          assignment,
          warnings: [],
          concurrencyStamp: String(stamp + 1),
        },
      };
    }
    if (args.url.includes('/student/')) {
      const id = args.url.split('/').at(-1)!;
      const context = assignmentContext(id);
      return {
        data: {
          studentFeeStructureId: context.assignmentId,
          canEditStructure: context.canEditStructure,
          structureEditBlocker: context.structureEditBlocker,
          assignment: saved.get(id)?.assignment,
          warnings: [],
          concurrencyStamp: String(stamps.get(id) ?? 0),
        },
      };
    }
    if (args.url.endsWith('/standards'))
      return {
        data: [{ id: 'class', name: 'Class 5', divisions: [{ id: 'division', name: 'A' }] }],
      };
    if (args.url.endsWith('/students')) {
      if (new URLSearchParams(window.location.search).has('studentColumns')) {
        const params = args.params ?? {};
        let items = Array.from({ length: 25 }, (_, index) => ({
          enrollmentId: `columns-${index}`,
          studentId: `columns-${index}`,
          studentName:
            ['Aarav Jay Shah', 'Meera Rao', 'Riya Patel'][index % 3] +
            (index > 2 ? ` ${index}` : ''),
          grNumber: `GR-${1001 + index}`,
          rollNumber: index === 24 ? null : index + 1,
          standardDivision: `Class 5 - ${index % 2 ? 'B' : 'A'}`,
          className: 'Class 5',
          divisionName: index % 2 ? 'B' : 'A',
          boardName: 'CBSE',
          mediumName: 'English',
          stageName: 'Primary',
          isActive: index !== 23,
          isFeeStructureAssigned: index % 4 === 0,
        }));
        if (params.divisionId) items = items.filter((row) => row.divisionName === 'A');
        const search = String(params.search ?? '').toLowerCase();
        items = items.filter((row) =>
          [row.studentName, row.grNumber, row.rollNumber].some((value) =>
            String(value ?? '')
              .toLowerCase()
              .includes(search)
          )
        );
        const valueFor = (row: (typeof items)[number], column: string): string | number | null => {
          if (column === 'isActive' || column === 'isFeeStructureAssigned')
            return row[column] ? 0 : 1;
          return row[column as keyof typeof row] as string | number | null;
        };
        const filters = JSON.parse(params.filters ?? '[]') as {
          column: string;
          type: string;
          value: any;
        }[];
        [...new Set(filters.map((filter) => filter.column))].forEach((column) => {
          items = items.filter((row) =>
            filters
              .filter((filter) => filter.column === column)
              .some((filter) => {
                const value = valueFor(row, column);
                if (value == null) return false;
                const text = String(value).toLowerCase();
                const target = String(filter.value).toLowerCase();
                switch (filter.type) {
                  case 'contains':
                    return text.includes(target);
                  case 'startsWith':
                    return text.startsWith(target);
                  case 'endsWith':
                    return text.endsWith(target);
                  case 'greaterThan':
                    return Number(value) > Number(filter.value);
                  case 'lessThan':
                    return Number(value) < Number(filter.value);
                  case 'between':
                    return (
                      Number(value) >= Number(filter.value.min) &&
                      Number(value) <= Number(filter.value.max)
                    );
                  default:
                    return text === target;
                }
              })
          );
        });
        const sort = params.sortBy ?? 'studentName';
        items.sort((a, b) => {
          const left = valueFor(a, sort);
          const right = valueFor(b, sort);
          const comparison =
            left == null
              ? -1
              : right == null
                ? 1
                : typeof left === 'number' && typeof right === 'number'
                  ? left - right
                  : String(left).localeCompare(String(right));
          return (
            comparison * (params.sortOrder === 'desc' ? -1 : 1) ||
            a.enrollmentId.localeCompare(b.enrollmentId)
          );
        });
        return {
          data: {
            totalCount: items.length,
            items: items.slice(
              params.skipCount ?? 0,
              (params.skipCount ?? 0) + (params.maxResultCount ?? 10)
            ),
          },
        };
      }
      return {
        data: {
          totalCount: 2,
          items: [
            {
              enrollmentId: 'one',
              studentId: 'student-one',
              studentName: 'Aarav Shah',
              grNumber: 'GR-1001',
              rollNumber: 1,
              standardDivision: 'Class 5 - A',
              className: 'Class 5',
              divisionName: 'A',
              boardName: 'CBSE',
              mediumName: 'English',
              stageName: 'Primary',
              isActive: true,
              isFeeStructureAssigned: saved.has('student-one'),
              canEditStructure: assignmentContext('student-one').canEditStructure,
              structureEditBlocker: assignmentContext('student-one').structureEditBlocker,
              structureId: assignmentContext('student-one').structureId,
              structureRevision: assignmentContext('student-one').structureRevision,
              assignmentState: assignmentContext('student-one').status,
              assignmentSource: assignmentContext('student-one').source,
            },
            {
              enrollmentId: 'two',
              studentId: 'student-two',
              studentName: 'Meera Rao',
              grNumber: 'GR-1002',
              rollNumber: 2,
              standardDivision: 'Class 5 - A',
              className: 'Class 5',
              divisionName: 'A',
              boardName: 'CBSE',
              mediumName: 'English',
              stageName: 'Primary',
              isActive: true,
              isFeeStructureAssigned: saved.has('student-two'),
              canEditStructure: assignmentContext('student-two').canEditStructure,
              structureEditBlocker: assignmentContext('student-two').structureEditBlocker,
              structureId: assignmentContext('student-two').structureId,
              structureRevision: assignmentContext('student-two').structureRevision,
              assignmentState: assignmentContext('student-two').status,
              assignmentSource: assignmentContext('student-two').source,
            },
          ],
        },
      };
    }
    if (args.url.endsWith('/candidates'))
      return {
        data: classDefault
          ? [candidate, { ...candidate, ...alternative }]
          : [candidate],
      };
    if (args.url.endsWith('/transport-sources'))
      return {
        data: [
          {
            id: 'route',
            label: 'Transport service from 01 Aug 2026',
            startDate: '2026-08-01',
            endDate: '2027-03-31',
          },
        ],
      };
    if (args.url.endsWith('/preview-bulk'))
      return {
        data: {
          results: args.body.items.map((input: AssignmentRequest) => ({
            studentId: input.studentId,
            preview: preview(input),
          })),
        },
      };
    if (args.url.endsWith('/preview')) {
      if (admissionScenario === 'race' && !saved.has(args.body.studentId)) {
        commit(args.body);
        return { error: { status: 409, data: { code: 'Finance:Assignment:AlreadyAssigned' } } };
      }
      return {
        data:
          admissionScenario === 'prepared'
            ? assignmentContext(args.body.studentId).preparedAssignment
            : preview(args.body),
      };
    }
    if (args.url.endsWith('/assign-bulk')) {
      const { items }: { items: AssignmentRequest[] } = args.body;
      const results = items.map((input) => {
        const attempt = commitAttempts.get(input.studentId) ?? 0;
        commitAttempts.set(input.studentId, attempt + 1);
        if (admissionScenario === 'partial' && input.studentId === 'student-two' && attempt === 0)
          return {
            studentId: input.studentId,
            outcome: 'Failed',
            errorCode: 'Finance:Assignment:StalePreview',
            errorMessage: 'Synthetic stale evidence: refresh and retry this student.',
          };
        const result = commit(input);
        return { studentId: input.studentId, outcome: result.outcome, result };
      });
      return {
        data: {
          successCount: results.filter((result) => result.outcome === 'Assigned').length,
          alreadyAssignedCount: results.filter((result) => result.outcome === 'AlreadyAssigned')
            .length,
          failedCount: results.filter((result) => result.outcome === 'Failed').length,
          skippedCount: 0,
          results,
        },
      };
    }
    if (args.url.endsWith('/assign')) {
      if (admissionScenario === 'stale')
        return { error: { status: 409, data: { code: 'Finance:Assignment:StalePreview' } } };
      return { data: commit(args.body) };
    }
    return { data: { assignment: saved.get('student-one')?.assignment, warnings: [] } };
  },
  endpoints: () => ({}),
});
