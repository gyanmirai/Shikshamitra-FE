import { api } from 'src/redux/service';
import { studentType } from 'src/redux/tagTypes';

import { unwrapRecordsResult } from './student-records-api';

export type ComplianceReportType = 'UdiseBaseline' | 'GujaratCompliance' | 'IdentityExceptions' | 'EligibilityTracking';
export type StudentSummaryReportType =
  | 'DivisionStrength'
  | 'GenderStrength'
  | 'GenderSummary'
  | 'MotherTongueSummary'
  | 'ReligionSummary'
  | 'CasteCategorySummary'
  | 'BloodGroupSummary'
  | 'AgeSummary';
export type StudentListReportType =
  | 'DivisionStudentList'
  | 'GrNumberStudentList'
  | 'AgeStudentList'
  | 'StudentContactList'
  | 'BirthdayWishList'
  | 'LeftStudentList'
  | 'AddressLabels'
  | 'StudentDetailForm'
  | 'StudentRegister'
  | 'StudentRegisterWithAddress'
  | 'NewStudentAdmissions'
  | 'AdmissionCategoryList'
  | 'StudentDataVerification';
export type ScopedRecordsReportType = ComplianceReportType | StudentSummaryReportType | StudentListReportType;
export type RecordsReportType = 'Directory' | 'Changes' | 'Documents' | 'Transitions' | ScopedRecordsReportType;
export type RecordsReportFormat = 'excel' | 'pdf';
export type RecordsReportAdmissionTrack = 'General' | 'Rte' | 'Management' | 'Staff' | 'NotRecorded';
export type RecordsStudentListFilters = {
  enhanced?: boolean;
  boardIds?: string[];
  mediumIds?: string[];
  standardIds?: string[];
  divisionIds?: string[];
  genders?: string[];
  rollNumberAvailability?: string[];
  grNumberAvailability?: string[];
  contactAvailability?: string[];
  addressAvailability?: string[];
  statuses?: string[];
  sections?: string[];
  admissionTypes?: string[];
  exitTypes?: string[];
  capacityStatuses?: string[];
  includeEmptyDivisions?: boolean;
  birthDateAvailability?: string[];
  minimumAge?: number;
  maximumAge?: number;
  verificationIssues?: string[];
  demographicValues?: string[];
  showClassDivisionBreakdown?: boolean;
  aadhaarStatuses?: string[];
  apaarStatuses?: string[];
  apaarConsentStatuses?: string[];
  udiseStatuses?: string[];
  penAvailability?: string[];
  udiseCodeAvailability?: string[];
  complianceMissingFields?: string[];
  identityIssueTypes?: string[];
  rteStatuses?: string[];
  scholarshipStatuses?: string[];
  casteCertificateStatuses?: string[];
  lastUdiseExportFrom?: string;
  lastUdiseExportTo?: string;
};
export interface RecordsReportInput {
  reportType: RecordsReportType;
  format?: RecordsReportFormat;
  academicYearId?: string;
  studentId?: string;
  boardId?: string;
  mediumId?: string;
  standardId?: string;
  divisionId?: string;
  listFilters?: RecordsStudentListFilters | null;
  ageAsOf?: string;
  birthdayFrom?: string;
  birthdayTo?: string;
  exitFrom?: string;
  exitTo?: string;
  admissionFrom?: string;
  admissionTo?: string;
  admissionTrack?: RecordsReportAdmissionTrack;
  status?: string;
  clientKey?: string;
  skipCount?: number;
  maxResultCount?: number;
}
export interface RecordsReportPreview {
  columns: string[];
  rows: Record<string, string | null>[];
  totalCount: number;
  asOf: string;
  grandTotal?: number | null;
  skippedCount?: number | null;
  summary?: Record<string, number> | null;
}
export interface RecordsReportJob {
  id: string; reportType: RecordsReportType; status: 'Queued' | 'Generating' | 'Completed' | 'Failed' | 'Expired' | 'Cancelled';
  errorCode?: string; rowCount?: number; creationTime: string; expiresAt: string; canDownload: boolean; request: RecordsReportInput;
  format?: RecordsReportFormat;
  fileName?: string;
  completedAt?: string | null;
}
const historyTag = [{ type: studentType.student, id: 'RECORDS-REPORTS' }];
export const recordsReportApi = api.injectEndpoints({
  endpoints: builder => ({
    getRecordsReportPreview: builder.query<RecordsReportPreview, RecordsReportInput & { expectedSessionOwner?: string }>({
      query: ({ expectedSessionOwner, listFilters, ...params }) => ({
        url: '/students/records/reports/preview',
        params: {
          ...params,
          ...(listFilters && {
            'listFilters.enhanced': true,
            ...Object.fromEntries(Object.entries(listFilters).flatMap(([field, values]) =>
              Array.isArray(values) ? values.map((value, index) => [`listFilters.${field}[${index}]`, value]) :
                values != null && field !== 'enhanced' ? [[`listFilters.${field}`, String(values)]] : []
            )),
          }),
        },
        expectedSessionOwner,
      }),
      transformResponse: (result: RecordsReportPreview | { data?: RecordsReportPreview }) => unwrapRecordsResult(result),
      providesTags: [{ type: studentType.student, id: 'RECORDS-DIRECTORY' }, { type: studentType.student, id: 'RECORDS-CHANGES' }, { type: studentType.student, id: 'RECORDS-TRANSITIONS' }, { type: studentType.student, id: 'RECORDS-DOCUMENTS' }],
    }),
    getRecordsReportJobs: builder.query<
      { items: RecordsReportJob[]; totalCount: number },
      {
        skipCount: number;
        maxResultCount: number;
        search?: string;
        reportType?: RecordsReportType;
        sorting?: string;
        expectedSessionOwner?: string;
      }
    >({
      query: ({ expectedSessionOwner, ...params }) => ({
        url: '/students/records/reports',
        params,
        expectedSessionOwner,
      }),
      transformResponse: (result: { items: RecordsReportJob[]; totalCount: number } | { data?: { items: RecordsReportJob[]; totalCount: number } }) => unwrapRecordsResult(result),
      providesTags: historyTag,
      keepUnusedDataFor: 0,
    }),
    createRecordsReport: builder.mutation<RecordsReportJob, RecordsReportInput & { expectedSessionOwner?: string }>({
      query: ({ expectedSessionOwner, ...body }) => ({
        url: '/students/records/reports',
        method: 'POST',
        body,
        expectedSessionOwner,
      }),
      transformResponse: (result: RecordsReportJob | { data?: RecordsReportJob }) => unwrapRecordsResult(result),
      invalidatesTags: (_result, error) => error ? [] : historyTag,
    }),
    cancelRecordsReport: builder.mutation<RecordsReportJob, string>({
      query: id => ({ url: `/students/records/reports/${encodeURIComponent(id)}/cancel`, method: 'POST' }),
      transformResponse: (result: RecordsReportJob | { data?: RecordsReportJob }) => unwrapRecordsResult(result),
      invalidatesTags: (_result, error) => error ? [] : historyTag,
    }),
    downloadRecordsReport: builder.mutation<Blob, { id: string; owner: string }>({
      query: ({ id, owner }) => ({
        url: `/students/records/reports/${encodeURIComponent(id)}/download`,
        method: 'GET',
        expectedSessionOwner: owner,
        responseHandler: response => {
          if (response.ok) return response.blob();
          return response.headers.get('content-type')?.includes('json')
            ? response.json()
            : response.text();
        },
      }),
    }),
  }),
});
export const {
  useGetRecordsReportPreviewQuery,
  useLazyGetRecordsReportPreviewQuery,
  useGetRecordsReportJobsQuery,
  useCreateRecordsReportMutation,
  useCancelRecordsReportMutation,
  useDownloadRecordsReportMutation,
} = recordsReportApi;
