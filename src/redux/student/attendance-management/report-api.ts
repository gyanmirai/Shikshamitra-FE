import { api } from 'src/redux/service';
import { studentTakeAttendanceType } from 'src/redux/tagTypes';
import {
  attendanceReportPreviewPath,
  attendanceReportDownloadPath,
  attendanceReportApiBase as base,
} from 'src/constants/attendance-report-paths';

import type { AttendanceRegisterRequest } from './types';

export type AttendanceReportFormat = 'pdf' | 'excel';
export type AttendanceReportType =
  | 'EligibleRegister'
  | 'DailyStrengthAttendanceSummary'
  | 'DailyStrengthGenderSummary'
  | 'MonthlyStrengthAttendanceSummary'
  | 'MonthlyStrengthSummary'
  | 'MonthlyStrengthSummaryDateRange';
export type AttendanceReportGender = 'Male' | 'Female' | 'Other' | 'NotRecorded';
export type AttendanceReportCriteria = {
  boardIds: string[];
  mediumIds: string[];
  classIds: string[];
  divisionIds: string[];
  genders: string[];
  attendanceStatuses: string[];
  recordingStatuses: string[];
};
export type AttendanceReportStatus =
  'Queued' | 'Generating' | 'Completed' | 'Failed' | 'Expired' | 'Cancelled';
export type AttendanceReportRequest = Omit<
  AttendanceRegisterRequest,
  'skipCount' | 'maxResultCount'
> & {
  reportType?: AttendanceReportType;
  gender?: AttendanceReportGender | null;
  criteria?: AttendanceReportCriteria;
  format: AttendanceReportFormat;
};
export type AttendanceReportJob = {
  id: string;
  reportType: AttendanceReportType;
  format: AttendanceReportFormat;
  status: AttendanceReportStatus;
  fileName?: string | null;
  creationTime: string;
  completedAt?: string | null;
  expiresAt?: string | null;
  rowCount?: number | null;
  canDownload: boolean;
  canCancel?: boolean;
  request: AttendanceReportRequest;
};

type Owned = { owner: string };
type JobRef = Owned & { id: string };
type History = { items: AttendanceReportJob[]; totalCount: number };
type Preview = { columns: string[]; rows: Record<string, string | null>[]; totalCount: number; summary?: Record<string, string> };
type PreviewQuery = Owned & {
  request: AttendanceReportRequest & { skipCount: number; maxResultCount: number };
};
type HistoryQuery = Owned & {
  skipCount: number;
  maxResultCount: number;
  search?: string;
  sorting?: string;
  reportType?: AttendanceReportJob['reportType'];
};

const historyTag = {
  type: studentTakeAttendanceType.studentTakeAttendance,
  id: 'EXPORT_HISTORY',
} as const;

const unwrap = <T>(value: T | { data: T }): T =>
  value && typeof value === 'object' && 'data' in value ? value.data : (value as T);

const attendanceReportApi = api.injectEndpoints({
  endpoints: (builder) => ({
    previewAttendanceSummary: builder.query<Preview, PreviewQuery>({
      query: ({ owner, request }) => ({
        url: attendanceReportPreviewPath,
        method: 'POST',
        body: request,
        expectedSessionOwner: owner,
      }),
      transformResponse: unwrap<Preview>,
      providesTags: [{ type: studentTakeAttendanceType.studentTakeAttendance, id: 'REPORTS' }],
      keepUnusedDataFor: 0,
    }),
    getAttendanceReportHistory: builder.query<History, HistoryQuery>({
      query: ({ owner, ...params }) => ({ url: base, params, expectedSessionOwner: owner }),
      transformResponse: unwrap<History>,
      providesTags: [historyTag],
      keepUnusedDataFor: 0,
    }),
    createAttendanceReportExport: builder.mutation<
      AttendanceReportJob,
      Owned & {
        request: AttendanceReportRequest & { clientKey: string };
      }
    >({
      query: ({ owner, request }) => ({
        url: base,
        method: 'POST',
        body: request,
        expectedSessionOwner: owner,
      }),
      transformResponse: unwrap<AttendanceReportJob>,
      invalidatesTags: (_, error) => (error ? [] : [historyTag]),
    }),
    downloadAttendanceReport: builder.mutation<Blob, JobRef>({
      query: ({ owner, id }) => ({
        url: attendanceReportDownloadPath(id),
        expectedSessionOwner: owner,
        responseHandler: (response) => (response.ok ? response.blob() : response.json()),
      }),
    }),
    cancelAttendanceReport: builder.mutation<void, JobRef>({
      query: ({ owner, id }) => ({
        url: `${base}/${encodeURIComponent(id)}/cancel`,
        method: 'POST',
        expectedSessionOwner: owner,
      }),
      invalidatesTags: (_, error) => (error ? [] : [historyTag]),
    }),
  }),
});

export const {
  usePreviewAttendanceSummaryQuery,
  useGetAttendanceReportHistoryQuery,
  useCreateAttendanceReportExportMutation,
  useDownloadAttendanceReportMutation,
  useCancelAttendanceReportMutation,
} = attendanceReportApi;
