import type { SalaryTdsEvidence } from 'src/redux/runPayroll/runPayrollApi';

import { api } from 'src/redux/service';
import { employeeType, instituteSetupType } from 'src/redux/tagTypes';

export type PayslipDocument = {
  id: string;
  salarySlipId: string;
  revision: number;
  issuedAt: string;
  issuedBy: string | null;
  sha256: string;
  isCurrent: boolean;
  replacesDocumentId: string | null;
  replacementReason: string | null;
  recipientEmail: string | null;
  paymentStatus: string;
  paymentExceptionPending?: boolean;
  paidAt: string | null;
  paymentReference: string | null;
};
export type IssuedPayslip = {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string | null;
  monthYear: string;
  revision: number;
  issuedAt: string;
  isPaid: boolean;
  paymentExceptionPending?: boolean;
};
export type PayslipDelivery = {
  id: string;
  documentId: string;
  idempotencyKey: string;
  revision: number;
  recipient: string | null;
  status: 'QUEUED' | 'PROCESSING' | 'PROVIDER_ACCEPTED' | 'FAILED' | 'UNCERTAIN' | 'SUPERSEDED';
  errorCategory: string | null;
  automatic: boolean;
  requestedBy: string | null;
  requestedByDisplayName: string | null;
  requestedAt: string;
  startedAt: string | null;
  completedAt: string | null;
};
export type SalaryDocumentPresentation = {
  layout: 'Compact' | 'Detailed';
  logoBlobName?: string | null;
  showStaffDetails: boolean;
  showBankDetails: boolean;
  showAttendance: boolean;
  showEarningsBreakdown: boolean;
  showZeroDeductions: boolean;
  statementColumns: string[];
  registerColumns: string[];
};
export const defaultSalaryDocumentPresentation: SalaryDocumentPresentation = {
  layout: 'Detailed',
  logoBlobName: null,
  showStaffDetails: true,
  showBankDetails: true,
  showAttendance: true,
  showEarningsBreakdown: true,
  showZeroDeductions: false,
  statementColumns: [],
  registerColumns: [],
};
export type PayslipSettings = {
  presentation?: SalaryDocumentPresentation;
  presentationVersionId?: string;
  schoolName: string;
  schoolAddress: string;
  automaticEmail: boolean;
  concurrencyStamp: string | null;
  idempotencyKey: string;
};
export type PayslipCorrectionAttendance = {
  date: string;
  status: 0 | 1 | 2;
  timeIn: string | null;
  timeOut: string | null;
  recordPresent?: boolean | null;
  schoolLocalTimeIn?: string | null;
  schoolLocalTimeOut?: string | null;
  requiresExplicitPunchEdit?: boolean;
  attendanceReadOnly?: boolean;
  canRestoreOriginalPunches?: boolean;
  hasApprovedHalfDay?: boolean;
  approvedPaidUnits?: number | null;
  approvedUnpaidUnits?: number | null;
  canEditPunches?: boolean;
  canReplacePunches?: boolean | null;
};
export type PayslipPunchOperation = 'keep' | 'clear' | 'replace' | 'restoreOriginal';
type PayslipPunchEdit = { operation: PayslipPunchOperation; value?: string };
export type PayslipAttendanceEdit = {
  date: string;
  status: PayslipCorrectionAttendance['status'] | null;
  recordPresent: boolean;
  inPunchEdit: PayslipPunchEdit;
  outPunchEdit: PayslipPunchEdit;
};
export type PayslipCorrectionApproval = {
  required: boolean;
  approverName: string | null;
  canComplete: boolean;
  blockedCode: string | null;
};
export type PayslipCorrectionLine = {
  id: string;
  earningComponentId: string | null;
  name: string;
  amount: number;
  isEarning: boolean;
  reason: string;
  description: string | null;
  sourceType: string | null;
  isSystemGenerated: boolean;
};
export type PayslipCorrectionLineEdit = SalaryTdsEvidence & {
  id?: string;
  earningComponentId?: string;
  name: string;
  amount: number;
  isEarning: boolean;
  reason: string;
  description?: string;
};
export type PayslipCorrection = {
  id: string;
  sourceMonth: string;
  sourceDocumentId: string;
  reason: string;
  status: 'DRAFT' | 'CALCULATED' | 'REVIEWED' | 'APPLIED' | 'CANCELLED';
  concurrencyStamp: string;
  attendance: PayslipCorrectionAttendance[];
  attendanceEvidenceVersion?: number | null;
  adjustments: PayslipCorrectionLine[];
  originalAdjustments: PayslipCorrectionLine[];
  originalEarningComponents: { name: string; amount: number }[];
  originalDeductionComponents: { name: string; amount: number }[];
  originalEarnings: number;
  originalDeductions: number;
  originalNetPay: number;
  originalEmployerCost: number;
  candidate: null | {
    totalEarnings: number;
    totalDeduction: number;
    netPay: number;
    employerCost: number;
    payableDays: number;
    issueCodes: string[];
    earningComponents: { name: string; amount: number }[];
    deductionComponents: { name: string; amount: number; semanticType?: string }[];
    employerContributions: { name: string; amount: number }[];
  };
  reviewedBy: string | null;
  reviewedAt: string | null;
  resultDocumentId: string | null;
  settlementMonth: string | null;
  approval?: PayslipCorrectionApproval;
};
type CorrectionAction = { id: string; concurrencyStamp: string };
const tags = [employeeType.salarySlip];
const registerLayoutsTag = { type: employeeType.salarySlip, id: 'register-layouts' };
const payslipSettingsTag = { type: employeeType.salarySlip, id: 'document-settings' };
export type PayrollRegisterSavedLayout = {
  columns: string[];
  concurrencyStamp?: string | null;
};

export type PayrollRegisterLayouts = {
  school: PayrollRegisterSavedLayout;
  personal?: PayrollRegisterSavedLayout | null;
  canManageSchool: boolean;
};

export const payslipApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getPayslipCorrections: builder.query<PayslipCorrection[], string>({
      query: (documentId) => ({ url: '/payroll/payslip-corrections', params: { documentId } }),
      providesTags: [...tags, employeeType.runPayroll],
    }),
    startPayslipCorrection: builder.mutation<
      PayslipCorrection,
      { documentId: string; idempotencyKey: string; reason: string }
    >({
      query: (body) => ({ url: '/payroll/payslip-corrections', method: 'POST', body }),
      invalidatesTags: tags,
    }),
    calculatePayslipCorrection: builder.mutation<
      PayslipCorrection,
      CorrectionAction & { adjustments?: PayslipCorrectionLineEdit[] } &
        ({ attendance: PayslipCorrectionAttendance[] } | { attendanceEdits: PayslipAttendanceEdit[] })
    >({
      query: ({ id, ...body }) => ({
        url: `/payroll/payslip-corrections/${id}/calculate`,
        method: 'POST',
        body,
      }),
      invalidatesTags: tags,
    }),
    reviewPayslipCorrection: builder.mutation<PayslipCorrection, CorrectionAction>({
      query: ({ id, ...body }) => ({
        url: `/payroll/payslip-corrections/${id}/review`,
        method: 'POST',
        body,
      }),
      invalidatesTags: tags,
    }),
    cancelPayslipCorrection: builder.mutation<PayslipCorrection, CorrectionAction>({
      query: ({ id, ...body }) => ({
        url: `/payroll/payslip-corrections/${id}/cancel`,
        method: 'POST',
        body,
      }),
      invalidatesTags: tags,
    }),
    applyPayslipCorrection: builder.mutation<PayslipCorrection, CorrectionAction>({
      query: ({ id, ...body }) => ({
        url: `/payroll/payslip-corrections/${id}/apply`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [...tags, employeeType.runPayroll],
    }),
    settlePayslipCorrection: builder.mutation<
      PayslipCorrection,
      CorrectionAction & { targetMonth: string; previewRunId: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/payroll/payslip-corrections/${id}/settle`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [...tags, employeeType.runPayroll],
    }),
    getIssuedPayslips: builder.query<
      { items: IssuedPayslip[]; totalCount: number },
      { monthYear?: string; search?: string; skipCount: number; maxResultCount: number }
    >({
      query: (params) => ({ url: '/payroll/payslip-documents/issued', params }),
      providesTags: tags,
    }),
    getPayslipDocuments: builder.query<
      PayslipDocument[],
      { employeeId: string; monthYear: string }
    >({
      query: (params) => ({ url: '/payroll/payslip-documents', params }),
      providesTags: tags,
    }),
    getPayslipDocumentPdf: builder.query<Blob, string>({
      query: (id) => ({
        url: `/payroll/payslip-documents/${id}/pdf`,
        responseHandler: (response) => response.blob(),
      }),
    }),
    getPayslipDeliveries: builder.query<PayslipDelivery[], string>({
      query: (salarySlipId) => ({ url: '/payroll/payslip-deliveries', params: { salarySlipId } }),
      providesTags: tags,
    }),
    sendPayslip: builder.mutation<PayslipDelivery, { documentId: string; idempotencyKey: string }>({
      query: (body) => ({ url: '/payroll/payslip-deliveries', method: 'POST', body }),
      invalidatesTags: tags,
    }),
    uploadPayslipLogo: builder.mutation<{ blobName: string }, File>({
      query: (file) => {
        const body = new FormData();
        body.append('file', file);
        return { url: '/payroll/payslip-settings/logo', method: 'POST', body };
      },
    }),
    getPayrollRegisterLayouts: builder.query<PayrollRegisterLayouts, void>({
      query: () => '/payroll/register-layouts',
      providesTags: [registerLayoutsTag],
    }),
    savePayrollRegisterLayout: builder.mutation<
      PayrollRegisterSavedLayout,
      { target: 'school' | 'personal'; layout: PayrollRegisterSavedLayout }
    >({
      query: ({ target, layout }) => ({
        url: `/payroll/register-layouts/${target}`,
        method: 'PUT',
        body: layout,
      }),
      async onQueryStarted({ target }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            payslipApi.util.updateQueryData('getPayrollRegisterLayouts', undefined, (draft) => {
              draft[target] = data;
            })
          );
        } catch {
          // Keep the last confirmed layout after a rejected write.
        }
      },
      invalidatesTags: (_, error, { target }) =>
        !error && target === 'school' ? [payslipSettingsTag] : [],
    }),
    getPayslipSettings: builder.query<PayslipSettings, void>({
      query: () => '/payroll/payslip-settings',
      providesTags: [payslipSettingsTag, instituteSetupType.schoolIdentity],
    }),
    previewPayslipSettings: builder.mutation<Blob, SalaryDocumentPresentation>({
      query: (body) => ({
        url: '/payroll/payslip-settings/preview',
        method: 'POST',
        body,
        responseHandler: (response) => response.blob(),
      }),
    }),
    savePayslipSettings: builder.mutation<
      PayslipSettings,
      Pick<
        PayslipSettings,
        'presentation' | 'automaticEmail' | 'concurrencyStamp' | 'idempotencyKey'
      >
    >({
      query: (body) => ({ url: '/payroll/payslip-settings', method: 'PUT', body }),
      invalidatesTags: tags,
    }),
    recordPayslipPayment: builder.mutation<
      void,
      { documentId: string; idempotencyKey: string; paidAt: string; reference: string }
    >({
      query: (body) => ({ url: '/payroll/payslip-documents/payment', method: 'POST', body }),
      invalidatesTags: [...tags, employeeType.runPayroll],
    }),
    replacePayslipFacts: builder.mutation<
      PayslipDocument,
      { documentId: string; idempotencyKey: string; reason: string }
    >({
      query: (body) => ({ url: '/payroll/payslip-documents/replace-facts', method: 'POST', body }),
      invalidatesTags: tags,
    }),
  }),
});
export const {
  useGetPayslipCorrectionsQuery,
  useStartPayslipCorrectionMutation,
  useCalculatePayslipCorrectionMutation,
  useReviewPayslipCorrectionMutation,
  useCancelPayslipCorrectionMutation,
  useApplyPayslipCorrectionMutation,
  useSettlePayslipCorrectionMutation,
  useGetIssuedPayslipsQuery,
  useGetPayslipDocumentsQuery,
  useLazyGetPayslipDocumentPdfQuery,
  useGetPayslipDeliveriesQuery,
  useSendPayslipMutation,
  useGetPayrollRegisterLayoutsQuery,
  useSavePayrollRegisterLayoutMutation,
  useGetPayslipSettingsQuery,
  usePreviewPayslipSettingsMutation,
  useSavePayslipSettingsMutation,
  useRecordPayslipPaymentMutation,
  useReplacePayslipFactsMutation,
  useUploadPayslipLogoMutation,
} = payslipApi;
