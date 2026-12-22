import { useState, useEffect } from 'react';
import { emptyStatutoryProfile } from 'src/redux/hr/statutory-profile-api';

export { hasStatutoryNumber, emptyStatutoryProfile } from 'src/redux/hr/statutory-profile-api';
export {
  useRouter,
  useGetPFQuery,
  useGetPFRuleQuery,
  useLazyGetPFQuery,
  effectiveEsiPolicyVersion,
  useGetEsiPolicyOptionsQuery,
  useGetActiveSalaryTemplatesQuery,
  useCalculateSalaryTemplateMutation,
  useGetEmployeeActivationReadinessQuery,
} from '../onboarding-salary-harness/mock-hooks';

const schoolPfManagement = { isHandledExternally: false };
export function useGetSchoolPfManagementQuery() {
  const [isError, setError] = useState(false);

  useEffect(() => {
    const fail = () => setError(true);
    window.addEventListener('fixture:school-pf-error', fail);
    return () => window.removeEventListener('fixture:school-pf-error', fail);
  }, []);

  return {
    currentData: isError ? undefined : schoolPfManagement,
    isError,
    refetch: () => {
      setError(false);
      return { unwrap: async () => schoolPfManagement };
    },
  };
}

const profile = {
  employeeId: 'synthetic-staff',
  effectiveMonth: '2026-11',
  concurrencyStamp: 'synthetic-stamp',
  canViewPf: true,
  canViewEsic: true,
  canManagePf: true,
  canManageEsic: true,
  profile: {
    ...emptyStatutoryProfile,
    applyPf: false,
    applyEsic: false,
    pfDisabledReason: 'Synthetic exclusion',
    esicDisabledReason: 'Synthetic exclusion',
  },
  warnings: [],
  history: [],
};
export const useSearchParams = () => new URLSearchParams('month=2026-11');
export const useSalaryEditorPrefetch = () => () => {};
export const useGetEmployeeByIdQuery = () => ({
  currentData: {
    id: 'synthetic-staff',
    fullName: 'Synthetic Staff',
    employeeIdentifier: 'QA-ONLY',
    status: 0,
  },
  refetch: async () => ({}),
});
export const useGetStaffStatutoryProfileQuery = () => ({
  currentData: profile,
  refetch: async () => ({}),
});
export const useSaveStaffStatutoryProfileMutation = () => [
  () => {
    throw Error('Use the atomic compensation save');
  },
  {},
];
export const useUpdateEmployeeStatusMutation = () => [
  () => {
    throw Error('Activation is outside this harness');
  },
  {},
];
const revisions = { items: [] };
export const useGetCompensationRevisionsQuery = () => ({
  data: revisions,
  refetch: async () => ({ data: revisions }),
});
export const useSaveEmployeeCompensationMutation = () => [
  (input: unknown) => ({
    unwrap: async () => {
      const qa = window as typeof window & {
        salarySaveRequests?: unknown[];
        failNextSalarySave?: boolean;
      };
      qa.salarySaveRequests = [...(qa.salarySaveRequests || []), input];
      if (qa.failNextSalarySave) {
        qa.failNextSalarySave = false;
        throw Object.assign(new Error('Synthetic salary save failure'), {
          status: 500,
          data: { detail: 'Synthetic salary save failed. Retry without losing changes.' },
        });
      }
      return {
        revisionNumber: 1,
        savedStatutoryProfile: {
          ...profile,
          concurrencyStamp: 'saved-stamp',
          profile: { ...profile.profile, versionId: 'saved-profile' },
        },
      };
    },
  }),
  {},
];

const salaryTemplate = {
  id: 'synthetic-template',
  name: 'Synthetic Staff Salary',
  description: 'Synthetic browser fixture',
  status: 'ACTIVE',
  isDefault: true,
  activeVersion: 1,
  versionCount: 1,
  concurrencyStamp: 'template-stamp',
  updatedAt: '2026-10-30T00:00:00Z',
  editableVersion: {
    id: 'version',
    versionNumber: 1,
    status: 'ACTIVE',
    defaultSalaryBasis: 'EMPLOYER_COST',
    defaultProtectionPolicy: 'PROTECT_EMPLOYER_COST',
    defaultPfApplicable: false,
    defaultPfRuleId: 'pf',
    defaultEsiManagementMode: 'EXTERNAL',
    defaultEsiExternalReason: 'Synthetic external ESIC',
    rules: [
      {
        code: 'BASIC',
        componentId: 'basic',
        lineKind: 'EARNING',
        semanticType: 'BASIC',
        formulaType: 'PERCENTAGE_OF_GROSS',
        value: 80,
        displayOrder: 0,
      },
      {
        code: 'ALLOWANCE',
        componentId: 'allowance',
        lineKind: 'EARNING',
        semanticType: 'BALANCING_EARNING',
        formulaType: 'REMAINDER_OF_GROSS',
        value: null,
        displayOrder: 1,
      },
      {
        code: 'EMPLOYEE_PF',
        componentId: 'staff-pf',
        lineKind: 'DEDUCTION',
        semanticType: 'EMPLOYEE_PROVIDENT_FUND',
        formulaType: 'EMPLOYEE_PROVIDENT_FUND',
        value: null,
        displayOrder: 2,
      },
      {
        code: 'PROFESSIONAL_TAX',
        componentId: 'professional-tax',
        lineKind: 'DEDUCTION',
        semanticType: 'PROFESSIONAL_TAX',
        formulaType: 'PROFESSIONAL_TAX',
        value: null,
        displayOrder: 3,
      },
    ],
  },
};
const catalog = {
  items: [
    { componentId: 'basic', name: 'Basic', lineKind: 'EARNING' },
    { componentId: 'allowance', name: 'Other allowances', lineKind: 'EARNING' },
    { componentId: 'staff-pf', name: 'Staff Provident Fund', lineKind: 'DEDUCTION' },
    { componentId: 'professional-tax', name: 'Professional Tax', lineKind: 'DEDUCTION' },
  ],
};
const failTemplateReload = new URLSearchParams(window.location.search).has('failTemplateReload');

export const useGetSalaryTemplateQuery = () => ({
  data: salaryTemplate,
  refetch: async () => ({
    data: salaryTemplate,
    error: failTemplateReload ? { status: 503 } : undefined,
  }),
});
export const useGetSalaryTemplateVersionsQuery = () => ({ data: { items: [] } });
export const useGetSalaryTemplateComponentCatalogQuery = () => ({
  data: catalog,
  refetch: async () => ({ data: catalog }),
});
export const useCreateSalaryTemplateMutation = () => [
  () => ({ unwrap: async () => salaryTemplate }),
  {},
];
export const useUpdateSalaryTemplateMutation = () => [
  () => ({
    unwrap: async () => {
      if (failTemplateReload) throw Object.assign(new Error('Conflict'), { status: 409 });
      return salaryTemplate;
    },
  }),
  {},
];
function templatePreview(input: {
  monthlyAmount: number;
  salaryBasis: 'GROSS' | 'EMPLOYER_COST';
  pfApplicable: boolean;
  pfRuleId?: string | null;
}) {
  const applyPf = input.pfApplicable && ['pf', 'pf-page-two'].includes(input.pfRuleId ?? '');
  const estimatedGross = input.monthlyAmount / 1.096;
  const grossSalary =
    input.salaryBasis === 'EMPLOYER_COST' && applyPf
      ? input.monthlyAmount - Math.round(Math.min(estimatedGross * 0.8, 15000) * 0.12)
      : input.monthlyAmount;
  const basic = grossSalary * 0.8;
  const pfBasis = Math.min(basic, 15000);
  const pf = applyPf ? Math.round(pfBasis * 0.12) : 0;
  const tax = grossSalary > 12000 ? 200 : 0;
  const pfDetail = {
    basisAmount: pfBasis,
    basisName: 'basic salary',
    ratePercent: 12,
    wageCeilingApplied: basic > pfBasis ? pfBasis : null,
    treatment: 'NEAREST_RUPEE',
  };

  return {
    quotedMonthlyAmount: input.monthlyAmount,
    grossSalary,
    totalDeductions: pf + tax,
    netSalary: grossSalary - pf - tax,
    employerCost: grossSalary + pf,
    employerContributionTotal: pf,
    pfRuleId: pf ? input.pfRuleId : null,
    pfRuleVersion: pf ? 1 : null,
    earnings: [
      {
        code: 'BASIC',
        name: 'Basic Salary',
        formulaType: 'PERCENTAGE_OF_GROSS',
        amount: basic,
        calculationDetail: { basisAmount: grossSalary, basisName: 'gross salary', ratePercent: 80 },
      },
      {
        code: 'ALLOWANCE',
        name: 'Other Allowances',
        formulaType: 'REMAINDER_OF_GROSS',
        amount: grossSalary - basic,
        calculationDetail: { basisAmount: grossSalary, treatment: 'GROSS_REMAINDER' },
      },
    ],
    deductions: [
      ...(pf
        ? [
            {
              code: 'EMPLOYEE_PF',
              name: 'Staff Provident Fund',
              formulaType: 'EMPLOYEE_PROVIDENT_FUND',
              amount: pf,
              calculationDetail: pfDetail,
            },
          ]
        : []),
      {
        code: 'PROFESSIONAL_TAX',
        name: 'Professional Tax',
        formulaType: 'PROFESSIONAL_TAX',
        amount: tax,
        calculationDetail: {
          basisAmount: grossSalary,
          slabFrom: tax ? 12000.01 : 0,
          slabTo: tax ? null : 12000,
        },
      },
    ],
    employerContributions: pf
      ? [
          {
            code: 'EMPLOYER_PF',
            name: 'Employer Provident Fund',
            formulaType: 'EMPLOYEE_PROVIDENT_FUND',
            amount: pf,
            calculationDetail: pfDetail,
          },
        ]
      : [],
    statutorySummary: [],
    warnings: [],
    targetResult: { isExact: true, difference: 0 },
    employeeStateInsurance: { managementMode: 'EXTERNAL', canCalculate: true, issueCodes: [] },
  };
}

export const usePreviewSalaryTemplateMutation = () => [
  (input: Parameters<typeof templatePreview>[0]) => ({
    requestId: 'synthetic-preview',
    unwrap: async () => ({
      isSample: true,
      previewToken: 'synthetic-proof',
      expiresAt: new Date(Date.now() + 1800000).toISOString(),
      calculation: templatePreview(input),
    }),
  }),
  {},
];
