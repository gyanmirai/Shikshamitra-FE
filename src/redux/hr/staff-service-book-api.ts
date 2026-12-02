import { api } from 'src/redux/service';
import { employeeType } from 'src/redux/tagTypes';

export const serviceMilestoneLabels = {
  1: 'Appointment',
  2: 'Qualification verification',
  3: 'Probation extension',
  4: 'Confirmation',
  5: 'Posting change',
  6: 'Terms change',
  7: 'Exit notice',
  8: 'Finalized exit',
  9: 'Handover',
  10: 'Issued document',
} as const;

export type ServiceMilestoneType = keyof typeof serviceMilestoneLabels;

export interface RecordServiceMilestone {
  requestId: string;
  type: ServiceMilestoneType;
  effectiveDate: string | null;
  decisionDate: string | null;
  probationEndDate: string | null;
  historicalPeriodStart: string | null;
  historical: boolean;
  joiningDate: string | null;
  employmentBasis: string | null;
  roleOrPosting: string | null;
  noticeDays: number | null;
  authority: string;
  summary: string;
  paperReference: string | null;
  documentId: string | null;
  documentVersionId: string | null;
  correctsEntryId: string | null;
  correctionReason: string | null;
}

export interface ServiceMilestone extends Omit<RecordServiceMilestone, 'requestId' | 'documentId'> {
  id: string;
  recordedAt: string;
  superseded: boolean;
  evidenceFileName: string | null;
  evidenceUnavailable: boolean;
}

interface ServiceBook {
  employeeName: string;
  staffCode: string;
  staffStatus: string | null;
  statusEffectiveDate: string | null;
  probationDueDate: string | null;
  lastWorkingDay: string | null;
  today: string;
  entries: ServiceMilestone[];
  hasMore: boolean;
}

interface ServiceBookClearance {
  loanStatus: 'Pending' | 'Clear' | 'Limited' | 'Restricted';
  outstandingLoans: number | null;
  outstandingCustody: number | null;
}

interface DocumentVersion {
  id: string;
  fileName: string;
  recordedAt: string;
  current: boolean;
}

interface ProbationDuePage {
  today: string;
  hasMore: boolean;
  items: { employeeId: string; employeeName: string; staffCode: string; dueDate: string }[];
}

const probationTag = { type: employeeType.employee, id: 'staff-probation-due' };

export const staffServiceBookPath = (employeeId: string) =>
  `/employees/${encodeURIComponent(employeeId)}/service-book`;

const staffBookTag = (employeeId: string) => ({
  type: employeeType.employee,
  id: `service-book:${employeeId}`,
});

const staffServiceBookApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getStaffServiceBook: builder.query<ServiceBook, { employeeId: string; offset: number }>({
      query: ({ employeeId, offset }) => ({
        url: staffServiceBookPath(employeeId),
        params: { offset },
      }),
      providesTags: (_book, _error, { employeeId }) => [staffBookTag(employeeId)],
    }),
    recordStaffServiceMilestone: builder.mutation<
      ServiceMilestone,
      { employeeId: string; milestone: RecordServiceMilestone }
    >({
      query: ({ employeeId, milestone }) => ({
        url: `${staffServiceBookPath(employeeId)}/milestones`,
        method: 'POST',
        body: milestone,
      }),
      invalidatesTags: (_result, error, { employeeId }) =>
        error ? [] : [staffBookTag(employeeId), probationTag],
    }),
    getStaffServiceEvidenceVersions: builder.query<
      DocumentVersion[],
      { employeeId: string; documentId: string }
    >({
      query: ({ employeeId, documentId }) =>
        `${staffServiceBookPath(employeeId)}/versions/${encodeURIComponent(documentId)}`,
      providesTags: [employeeType.employeeDocument],
    }),
    getStaffServiceDocuments: builder.query<{ documentId: string; fileName: string }[], string>({
      query: (employeeId) => `${staffServiceBookPath(employeeId)}/documents`,
      providesTags: [employeeType.employeeDocument],
    }),
    getStaffServiceClearance: builder.query<ServiceBookClearance, string>({
      query: (employeeId) => `${staffServiceBookPath(employeeId)}/clearance`,
    }),
    getStaffProbationDue: builder.query<ProbationDuePage, number>({
      query: (offset) => ({ url: '/hr/staff-service-book/probation', params: { offset } }),
      providesTags: [probationTag],
    }),
  }),
});

export const {
  useGetStaffServiceBookQuery,
  useRecordStaffServiceMilestoneMutation,
  useGetStaffServiceEvidenceVersionsQuery,
  useGetStaffServiceDocumentsQuery,
  useGetStaffServiceClearanceQuery,
  useGetStaffProbationDueQuery,
} = staffServiceBookApi;
