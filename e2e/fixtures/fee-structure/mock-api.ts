// Browser fixture only. These responses never enter the Next.js application.
import type {
  StructureRecord,
  StructureSettings,
  StructureCopyPolicy,
} from 'src/redux/finance/feeStructureWorkspace';

import { useState, useSyncExternalStore } from 'react';

const fixtureParams = new URLSearchParams(window.location.search);
const emptyPolicyCatalogues = fixtureParams.has('empty-policy-catalogues');
type PolicyFamily = 'collection' | 'refund' | 'proration';
type FixturePolicy = StructureSettings['policies'][number];
const catalogueListeners = new Set<() => void>();
const subscribeToCatalogue = (listener: () => void) => {
  catalogueListeners.add(listener);
  return () => { catalogueListeners.delete(listener); };
};
const getFixtureCatalogue = () => fixtureCatalogue;
const fixtureQuery = <T,>(data?: T) => ({
  data,
  currentData: data,
  isLoading: false,
  isFetching: false,
  isError: false,
  isUninitialized: data === undefined,
  refetch: () => {},
});

export const useGetStructureContextQuery = 'context';
export const useGetStructureCatalogueQuery = 'catalogue';
export const useGetStructureTermScheduleQuery = 'term-schedule';
export const useGetActiveFeeHeadsQuery = (_year: string, options?: { skip?: boolean }) =>
  fixtureQuery(options?.skip ? undefined : fixtureHeads);
export const useGetCollectionPolicyByIdQuery = (id: string, options?: { skip?: boolean }) =>
  fixtureQuery(options?.skip ? undefined : policyCatalogItems.find((item) => item.id === id));
export const useGetRefundPolicyByIdQuery = useGetCollectionPolicyByIdQuery;
export const useGetCollectionPolicyVersionsQuery = 'collection-version';
export const useGetRefundPolicyVersionsQuery = 'refund-version';
export const useGetProrationPolicyByIdQuery = useGetCollectionPolicyByIdQuery;
export const useGetProrationPolicyVersionsQuery = 'proration-version';
export const useGetRefundPolicyImpactQuery = () => fixtureQuery();
export const useCreateCollectionPolicyMutation = 'create-collection';
export const useUpdateCollectionPolicyMutation = 'update-collection';
export const useCreateRefundPolicyMutation = 'create-refund';
export const useUpdateRefundPolicyMutation = 'update-refund';
const activePoliciesQuery = (family: PolicyFamily, skip?: boolean) => {
  const items = settings.policies.filter((policy) => policy.family === family);
  return fixtureQuery(skip ? undefined : { items, totalCount: items.length });
};
export const useGetCollectionPoliciesQuery = (_args: unknown, options?: { skip?: boolean }) =>
  activePoliciesQuery('collection', options?.skip);
export const useGetRefundPoliciesQuery = (_args: unknown, options?: { skip?: boolean }) =>
  activePoliciesQuery('refund', options?.skip);
export const useGetProrationPoliciesQuery = (_args: unknown, options?: { skip?: boolean }) =>
  activePoliciesQuery('proration', options?.skip);
export const useCreateProrationPolicyMutation = () =>
  useFixtureApi({ type: 'mutation', currentQueryAndMutation: 'create-proration' });
export const useUpdateProrationPolicyMutation = () =>
  useFixtureApi({ type: 'mutation', currentQueryAndMutation: 'update-proration' });
export const useSimulateRefundPolicyMutation = () =>
  useFixtureApi({ type: 'mutation', currentQueryAndMutation: 'simulate-refund' });
export const useGetFinanceRoutingOptionsQuery = () =>
  fixtureQuery({
    incomeCategories: [{ id: 'late-income', label: 'Late fee income' }],
    expenseCategories: [{ id: 'refund-expense', label: 'Refund expense' }],
    bankAccounts: [{ id: 'school-bank', label: 'School bank' }],
  });
export const usePreviewStructureMutation = 'preview';
export const copyMode = new URLSearchParams(window.location.search).get('copyPolicy') ?? 'current';
let copyCurrentVersion = ['stale', 'race'].includes(copyMode) ? 2 : 1;
export const copyFixtureStatus = { attempts: 0, created: 0 };
export function useGetStructureCopyPoliciesQuery({ sourceId }: any) {
  const [version, setVersion] = useState(copyCurrentVersion);
  const source = Object.values(fixtureClassRecords)
    .flat()
    .find((item) => item.id === sourceId);
  const currentData: StructureCopyPolicy[] | undefined = source
    ? (['collection', 'concession', 'refund'] as const).flatMap((family) => {
        if (!source[`${family}PolicyId`]) return [];
        const number = family === 'refund' ? version : 1;
        const unavailable = family === 'refund' && copyMode === 'unavailable';
        return [
          {
            family,
            policyId: source[`${family}PolicyId`],
            policyName: `School ${family[0].toUpperCase()}${family.slice(1)}`,
            sourceVersionId: source[`${family}PolicyVersionId`],
            sourceVersionNumber: 1,
            currentVersionId: unavailable ? null : `${family}-v${number}`,
            currentVersionNumber: unavailable ? null : number,
            error: unavailable
              ? 'This policy is inactive. Activate it before copying this structure.'
              : null,
          },
        ];
      })
    : undefined;
  return {
    currentData,
    isFetching: false,
    isError: false,
    refetch: () => setVersion(copyCurrentVersion),
  };
}
export function useSaveStructureDraftMutation() {
  return [
    (args: any) => ({
      unwrap: async () => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        copyFixtureStatus.attempts += 1;
        if (copyMode === 'race' && copyFixtureStatus.attempts === 1) copyCurrentVersion = 3;
        if (args.standardFeeStructures.refundPolicyVersionId !== `refund-v${copyCurrentVersion}`) {
          window.dispatchEvent(new Event('copy-fixture-state'));
          throw Object.assign(new Error('The selected policy version changed.'), {
            data: {
              error: {
                data: {
                  Errors: [
                    `Refund Policy "School Refund": selected snapshot v${args.standardFeeStructures.refundPolicyVersionId?.split('v').at(-1)}; current active version v${copyCurrentVersion}. Refresh and select the current policy version before copying or attaching it.`,
                  ],
                },
              },
            },
          });
        }
        const existing = Object.values(fixtureClassRecords)
          .flat()
          .find((item) => item.id === args.requestId);
        if (existing) return existing;
        const record = {
          ...structuredClone(args.standardFeeStructures),
          id: args.requestId,
          status: 1,
          revisionRootId: args.requestId,
          revisionNumber: 1,
          concurrencyStamp: 'copied-stamp',
          creationTime: '2026-10-22T10:30:00Z',
        };
        fixtureClassRecords[args.standardId] ??= [];
        fixtureClassRecords[args.standardId].push(record);
        copyFixtureStatus.created += 1;
        window.dispatchEvent(new Event('copy-fixture-state'));
        return record;
      },
    }),
    { isLoading: false },
  ] as const;
}

export function useGetStructureCopySourcesQuery({ classes }: any) {
  return {
    currentData: classes.flatMap((item: any) =>
      (fixtureClassRecords[item.id] ?? []).map((structure) => ({
        standardId: item.id,
        className: item.name,
        structure,
      }))
    ),
    isLoading: false,
    isFetching: false,
    isError: false,
    refetch: () => {},
  };
}
export const usePublishStructureMutation = 'publish';
export const useReviseStructureMutation = 'revision';
export const useDeleteClassWiseFeeStructureMutation = 'delete';
export function useSetClassDefaultMutation() {
  return [
    ({ standardId, structureId }: { standardId: string; structureId: string }) => ({
      unwrap: async () => {
        for (const structure of fixtureClassRecords[standardId] ?? []) {
          structure.isClassDefault = structure.id === structureId;
        }
      },
    }),
    { isLoading: false },
  ] as const;
}
const installments = [
  {
    sourcePaymentTermInstallmentId: 'first',
    sequence: 1,
    name: 'First term',
    coverageStartDate: '2026-04-01',
    coverageEndDate: '2026-09-30',
    demandDate: '2026-04-10',
    dueDate: '2026-04-10',
    allocationPercentage: 50,
  },
  {
    sourcePaymentTermInstallmentId: 'second',
    sequence: 2,
    name: 'Second term',
    coverageStartDate: '2026-10-01',
    coverageEndDate: '2027-03-31',
    demandDate: '2026-10-10',
    dueDate: '2026-10-10',
    allocationPercentage: 50,
  },
];
const settings: StructureSettings = {
  academicYearId: 'year',
  academicYearName: '2026–27',
  className: 'Class 5',
  boardId: 'board',
  startDate: '2026-04-01',
  endDate: '2027-03-31',
  heads: [
    { id: 'tuition', name: 'Tuition Fee', categoryName: 'Academic', isConcessionApplied: true },
    {
      id: 'transport',
      name: 'Transport Fee',
      categoryName: 'Transport',
      isConcessionApplied: false,
    },
    {
      id: 'admission',
      name: 'Admission Fee',
      categoryName: 'Academic',
      isConcessionApplied: false,
    },
    {
      id: 'activity-academic',
      name: 'Activity Fee',
      categoryName: 'Academic',
      isConcessionApplied: false,
    },
    {
      id: 'activity-transport',
      name: 'Activity Fee',
      categoryName: 'Transport',
      isConcessionApplied: false,
    },
  ],
  terms: [
    {
      id: 'annual',
      isDefault: true,
      versionId: 'annual-v2',
      name: 'Two terms',
      versionNumber: 2,
      isCurrent: true,
      demandGenerationRule: 'OnDueDate',
      installments,
    },
  ],
  policies: emptyPolicyCatalogues ? [] : (['collection', 'concession', 'refund', 'proration'] as const).flatMap((family) =>
    [true, false].map((isDefault): StructureSettings['policies'][number] => ({
      id: isDefault ? family : `${family}-alternate`,
      versionId: isDefault ? `${family}-v1` : `${family}-alternate-v2`,
      family,
      name: `${family[0].toUpperCase()}${family.slice(1)} ${isDefault ? 'Policy' : 'Alternate Policy'}`,
      versionNumber: isDefault ? 1 : 2,
      isCurrent: true,
      isDefault,
      ...(family === 'refund' &&
        (isDefault
          ? { feeHeadScope: 'AllFeeHeads', applicableFeeHeadIds: [] }
          : {
              feeHeadScope: 'SelectedFeeHeads',
              applicableFeeHeadIds: ['transport'],
              feeHeadNames: { transport: 'Transport Fee' },
            })),
    }))
  ),
  permissions: Object.fromEntries(
    [
      'add',
      'edit',
      'delete',
      'publish',
      'collection',
      'concession',
      'refund',
      'proration',
      'collectionRead',
      'concessionRead',
      'refundRead',
      'prorationRead',
      'headsRead',
      'termsRead',
    ].map((key) => [key, true])
  ),
};
export const readyFixture = {
  id: 'saved',
  name: 'Class 5 Annual Fees',
  status: 1,
  revisionRootId: 'saved',
  revisionNumber: 1,
  concurrencyStamp: 'stamp',
  creationTime: '2026-09-09T10:30:00Z',
  saveAsDraft: true,
  collectionPolicyId: 'collection',
  collectionPolicyVersionId: 'collection-v1',
  concessionPolicyId: 'concession',
  concessionPolicyVersionId: 'concession-v1',
  refundPolicyId: 'refund',
  refundPolicyVersionId: 'refund-v1',
  prorationPolicyId: 'proration',
  prorationPolicyVersionId: 'proration-v1',
  concessionFeeHeadScope: 'EntireFeeStructure' as const,
  concessionApplicableFeeHeadIds: ['tuition'],
  feeHeads: [
    {
      id: 'line',
      feeHeadId: 'tuition',
      feeHeadName: 'Tuition Fee',
      amount: 24000,
      isOneTime: false,
      isOptional: false,
      payableMonth: 0,
      payableYear: 0,
      paymentTermId: 'annual',
      paymentTermVersionId: 'annual-v2',
      paymentTermName: 'Two terms',
      paymentTermVersionNumber: 2,
      scheduleMode: 'Inherited' as const,
      installmentOverrides: [],
    },
  ],
} satisfies StructureRecord;
export const pinnedPolicyFixture = {
  ...readyFixture,
  collectionPolicyId: 'collection-alternate',
  collectionPolicyVersionId: 'collection-alternate-v2',
  refundPolicyId: null,
  refundPolicyVersionId: null,
} satisfies StructureRecord;
export const fixtureClassRecords: Record<string, any[]> = {
  class: [readyFixture, { ...readyFixture, id: 'second', name: 'Class 5 Activity Fees' }],
  other: [{ ...readyFixture, id: 'class-six-fees', name: 'Class 6 Annual Fees' }],
};
if (emptyPolicyCatalogues) {
  fixtureClassRecords.class = [{
    ...readyFixture,
    collectionPolicyId: null,
    collectionPolicyVersionId: null,
    refundPolicyId: null,
    refundPolicyVersionId: null,
    prorationPolicyId: null,
    prorationPolicyVersionId: null,
  }];
}
const deleteDrafts = new URLSearchParams(window.location.search).has('delete-drafts');
if (deleteDrafts) {
  fixtureClassRecords.class = [
    { id: 'unused-draft', name: 'Unused Fee Structure Draft' },
    { id: 'referenced-draft', name: 'Fee Structure Draft With New Dependency' },
  ].map((draft) => ({ ...readyFixture, ...draft, revisionRootId: draft.id }));
}
const navigationCount = Number(new URLSearchParams(window.location.search).get('structures') ?? 0);
if (new URLSearchParams(window.location.search).has('revision-name')) {
  const publishedRevision = new URLSearchParams(window.location.search).has('published-revision');
  fixtureClassRecords.class = [
    { ...readyFixture, status: 0 },
    {
      ...readyFixture,
      id: 'revision',
      ...(publishedRevision ? { name: 'Class 5 Fees Updated', status: 0 } : {}),
      previousRevisionId: readyFixture.id,
      revisionNumber: 2,
      concurrencyStamp: 'revision-stamp',
    },
  ];
  if (new URLSearchParams(window.location.search).has('new-revision'))
    fixtureClassRecords.class = fixtureClassRecords.class.slice(0, 1);
}
if (new URLSearchParams(window.location.search).has('class-default')) {
  fixtureClassRecords.class = [
    { ...readyFixture, status: 0, isClassDefault: true },
    { ...readyFixture, id: 'alternate', name: 'Alternate class fees', status: 0 },
  ];
}
if (navigationCount > 2 && navigationCount <= 100)
  fixtureClassRecords.class = Array.from({ length: navigationCount }, (_, index) => ({
    ...readyFixture,
    id: index === 0 ? readyFixture.id : `structure-${index + 1}`,
    name: `Class 5 Fees ${index + 1}`,
  }));
const readIds = new Set<string>();
export function useGetStructureDetailQuery(id: string, { skip }: { skip?: boolean } = {}) {
  if (!skip) readIds.add(id);
  (window as any).feeStructureReadIds = [...readIds];
  return {
    currentData: skip
      ? undefined
      : Object.values(fixtureClassRecords)
          .flat()
          .find((item) => item.id === id),
    isFetching: false,
    isError: false,
    refetch: () => {},
  };
}
export const incompleteHeadsFixture = {
  ...readyFixture,
  feeHeads: [
    {
      ...readyFixture.feeHeads[0],
      amount: null,
      paymentTermId: null,
      paymentTermVersionId: null,
      paymentTermName: undefined,
    },
    {
      ...readyFixture.feeHeads[0],
      id: 'transport-line',
      feeHeadId: 'transport',
      feeHeadName: 'Transport Fee',
      amount: 2500,
      paymentTermId: null,
      paymentTermVersionId: null,
      paymentTermName: undefined,
    },
  ],
} satisfies StructureRecord;
let saved: any = readyFixture;
const preview = (candidate: any) => {
  const errors = [
    !candidate.collectionPolicyId && 'Select an active collection policy.',
    !candidate.feeHeads.length && 'Add at least one Fee Head before publishing.',
    candidate.feeHeads.some((head: any) => !head.paymentTermId) &&
      'Select a published Payment Term for each Fee Head.',
  ].filter(Boolean);
  return {
    candidate,
    isReady: !errors.length,
    errors,
    warnings: new URLSearchParams(window.location.search).has('warnings')
      ? ['Review refund coverage for this fee structure.']
      : [],
    coverage: candidate.feeHeads.map((head: any) => ({
      feeHeadId: head.feeHeadId,
      name: head.feeHeadName,
      collection: 'Late fee applies',
      concession: head.feeHeadId === 'tuition' ? 'Eligible on approval' : 'Not eligible',
      refund: 'Policy eligible',
      accounting: 'Ready',
    })),
    schedules: candidate.feeHeads
      .filter((head: any) => head.paymentTermId)
      .map((head: any) => ({
        feeHeadId: head.feeHeadId,
        feeHeadName: head.feeHeadName,
        paymentTermName: 'Two terms',
        versionNumber: 2,
        annualAmount: head.amount,
        installments: installments.map((line) => ({
          ...line,
          calculatedAmount: head.isVariable ? null : head.amount / 2,
        })),
      })),
    policyLabels: Object.fromEntries(
      settings.policies
        .filter((policy) => policy.id === candidate[`${policy.family}PolicyId`])
        .map((policy) => [policy.family, `${policy.name} · v${policy.versionNumber}`])
    ),
  };
};
export default function useFixtureApi({
  type,
  currentQueryAndMutation: action,
  params,
  options,
}: any): any {
  const [loading, setLoading] = useState(false);
  const catalogue = useSyncExternalStore(subscribeToCatalogue, getFixtureCatalogue);
  const queryData = options?.skip
    ? undefined
    : action === useGetActiveFeeHeadsQuery
      ? fixtureHeads
      : action === 'catalogue'
        ? catalogue
        : action === 'term-schedule'
          ? settings.terms.find((term) => term.versionId === params?.versionId)
          : action === useGetCollectionPolicyByIdQuery
            ? policyCatalogItems.find((item) => item.id === params)
            : action === 'collection-version' ||
                action === 'refund-version' ||
                action === 'proration-version'
              ? {
                  items: policyCatalogItems
                    .filter(
                      (item) => item.id === params.id && item.currentVersionId === params.versionId
                    )
                    .map((item) => ({
                      id: item.currentVersionId,
                      policyId: item.id,
                      snapshotJson: JSON.stringify(item),
                    })),
                }
              : settings;
  if (type === 'query')
    return {
      data: queryData,
      currentData: queryData,
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: () => {},
    };
  return [
    (args: any) => ({
      unwrap: async () => {
        setLoading(true);
        try {
          if (action === 'preview') return preview(args.standardFeeStructures);
          if (action === 'create-collection' || action === 'create-refund' || action === 'create-proration') {
            await new Promise((resolve) => setTimeout(resolve, 550));
            const family = action.replace('create-', '') as PolicyFamily;
            const id = crypto.randomUUID();
            if (args.status === 'Active') {
              const policy: FixturePolicy = {
                id,
                family,
                name: args.policyName,
                versionId: crypto.randomUUID(),
                versionNumber: 1,
                isCurrent: true,
                isDefault: args.isDefault || !settings.policies.some((item) => item.family === family),
                ...(family === 'refund' && { feeHeadScope: args.feeHeadScope }),
              };
              settings.policies = [...settings.policies, policy];
              policyCatalogItems.push({
                ...args,
                id,
                currentVersionId: policy.versionId,
              });
              fixtureCatalogue = { ...fixtureCatalogue, policies: settings.policies };
              catalogueListeners.forEach((listener) => listener());
            }
            return { id };
          }
          if (action === 'delete' && deleteDrafts) {
            if (args.structureId === 'referenced-draft') {
              throw { status: 409, data: { detail: 'This fee structure draft is now in use.' } };
            }
            fixtureClassRecords[args.classId] = (fixtureClassRecords[args.classId] ?? []).filter(
              (row) => row.id !== args.structureId
            );
            return undefined;
          }
          if (action === 'save' || action === useSaveStructureDraftMutation) {
            const revision = fixtureClassRecords.class.find(
              (item) => item.id === args.structureId && item.previousRevisionId
            );
            if (revision) {
              Object.assign(revision, structuredClone(args.standardFeeStructures));
              return { ...revision };
            }
            saved = {
              ...structuredClone(args.standardFeeStructures),
              id: 'saved',
              status: 1,
              revisionNumber: 1,
              revisionRootId: 'saved',
              creationTime: '2026-09-09T10:30:00Z',
              concurrencyStamp: 'stamp',
            };
            return saved;
          }
          if (action === 'publish') {
            if (fixtureParams.has('slow-publish'))
              await new Promise((resolve) => setTimeout(resolve, 1700));
            saved = { ...saved, status: 0, publicationReview: preview(saved) };
            return saved;
          }
          if (action === 'revision') {
            const rows = fixtureClassRecords[args.standardId];
            const source = rows.find((item) => item.id === args.structureId);
            const existing = rows.find(
              (item) => item.id === args.requestId && item.previousRevisionId === source.id
            );
            if (existing) return structuredClone(existing);
            const revision = {
              ...structuredClone(source),
              id: args.requestId ?? crypto.randomUUID(),
              status: 1,
              previousRevisionId: source.id,
              revisionNumber:
                Math.max(
                  ...rows
                    .filter((item) => item.revisionRootId === source.revisionRootId)
                    .map((item) => item.revisionNumber)
                ) + 1,
              concurrencyStamp: crypto.randomUUID(),
              publicationReview: undefined,
              feeHeads: source.feeHeads.map((line: any) => ({ ...line, id: crypto.randomUUID() })),
            };
            rows.push(revision);
            return structuredClone(revision);
          }
          return saved;
        } finally {
          setLoading(false);
        }
      },
    }),
    { isLoading: loading },
  ];
}

const fixtureHeads = settings.heads.map((head) => ({
  ...head,
  feeCategoryName: head.categoryName,
}));
let fixtureCatalogue = {
  policies: settings.policies,
  terms: settings.terms.map((term) => ({ ...term, installments: [] })),
};
const policyCatalogItems = settings.policies.map((policy) => ({
  id: policy.id,
  currentVersionId: policy.versionId,
  policyCode: policy.id,
  description: 'Policy coverage in the isolated component verification fixture.',
  ...(policy.family === 'refund'
    ? {
        amountMode: 'Percentage',
        percentageValue: 75,
        deductionType: 'Percentage',
        deductionValue: 5,
        allowPartialRefund: true,
      }
    : { lateFeeType: 'Flat', flatAmount: 120, gracePeriodDays: 5 }),
  enableLateFee: true,
  enableWaiver: true,
  lateFeeApplyOnFeeHeads: ['tuition'],
  waiverApplyOnFeeHeads: ['tuition'],
  feeHeadScope: policy.feeHeadScope,
  applicableFeeHeadIds: policy.applicableFeeHeadIds,
  feeHeadNames: policy.feeHeadNames,
  feeHeadRules: [{ feeHeadId: 'tuition', ruleType: 'Daily', roundingMode: 'Currency' }],
}));
const catalog = {
  items: policyCatalogItems,
  ready: true,
  loading: false,
  error: false,
  retry: () => {},
};
export function useFixtureLookups(_scope: any, _enabled: any, scheduleLine: any) {
  return {
    settings,
    context: { isLoading: false, isFetching: false, isError: false, refetch: () => {} },
    heads: { isFetching: false, isError: false, refetch: () => {} },
    terms: catalog,
    catalogs: { collection: catalog, concession: catalog, refund: catalog, proration: catalog },
    scheduleTerm: settings.terms.find(
      (term) => term.versionId === scheduleLine?.paymentTermVersionId
    ),
    termDetail: { isFetching: false, isError: false },
  };
}
