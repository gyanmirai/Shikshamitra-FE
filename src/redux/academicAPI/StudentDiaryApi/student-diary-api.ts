import { academicType } from 'src/redux/tagTypes';

import { academicApi } from '../academicApi';

export type StudentDiaryRemark = {
  id: string;
  studentId: string;
  studentName?: string | null;
  academicYearId: string;
  standardId: string;
  divisionId?: string | null;
  subjectId?: string | null;
  subjectName?: string | null;
  text: string;
  incidentDate?: string | null;
  categoryId?: string | null;
  categoryLabel?: string | null;
  title?: string | null;
  nextStep?: string | null;
  isSent: boolean;
  status: 'Draft' | 'Sent' | 'Acknowledged' | 'Replied' | 'Withdrawn' | 'Legacy';
  authorName?: string | null;
  creationTime: string;
  lastModificationTime?: string | null;
  isWithdrawn: boolean;
  replacementRemarkId?: string | null;
  isAcknowledged: boolean;
  acknowledgedByUserId?: string | null;
  acknowledgedByName?: string | null;
  acknowledgedAt?: string | null;
  parentComment?: string | null;
  parentCommentByUserId?: string | null;
  parentCommentByName?: string | null;
  parentCommentAt?: string | null;
  canEdit: boolean;
  canPublish: boolean;
  canWithdraw: boolean;
  timeline?: { time: string; action: string; actorName?: string | null; details?: string | null }[];
};

export type StudentDiaryStudent = {
  id: string;
  name: string;
  admissionNumber?: string | null;
  standardId?: string | null;
  divisionId?: string | null;
  standardName?: string | null;
  divisionName?: string | null;
};

export type StudentDiarySubject = { id: string; name: string };
export type StudentDiaryCategory = { id: string; name: string; isArchived: boolean; sortOrder: number };
export type StudentDiaryGuardian = { id: string; name: string; relationship?: string; isPrimary: boolean };
export type StudentDiaryCapabilities = { canView: boolean; canCreateDraft: boolean; canSend: boolean; canEditOwn: boolean; canWithdraw: boolean; canManageCategories: boolean };
export type StudentDiarySubjects = { canPostGeneralRemark: boolean; items: StudentDiarySubject[] };
export type StudentDiaryPage<T> = { totalCount: number; items: T[] };

export const studentDiaryApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    getStudentDiaryStudents: builder.query<
      StudentDiaryPage<StudentDiaryStudent>,
      {
        filter?: string;
        standardIds?: string[];
        divisionId?: string;
        skipCount?: number;
        maxResultCount?: number;
      }
    >({
      query: (params) => {
        const searchParams = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
          if (Array.isArray(value)) value.forEach((item) => searchParams.append(key, String(item)));
          else if (value !== undefined && value !== null && value !== '')
            searchParams.set(key, String(value));
        });
        const query = searchParams.toString();
        return {
          url: `/app/student-diary/students${query ? `?${query}` : ''}`,
          method: 'GET',
        };
      },
      providesTags: [academicType.studentDiary],
    }),
    getStudentDiarySubjects: builder.query<StudentDiarySubjects, string>({
      query: (studentId) => ({
        url: `/app/student-diary/students/${studentId}/subjects`,
        method: 'GET',
      }),
      providesTags: [academicType.studentDiary],
    }),
    getStudentDiaryRemarks: builder.query<
      StudentDiaryPage<StudentDiaryRemark>,
      { studentId?: string; filter?: string; skipCount?: number; maxResultCount?: number }
    >({
      query: (params) => ({ url: '/app/student-diary/remarks', method: 'GET', params }),
      providesTags: [academicType.studentDiary],
    }),
    getStudentDiaryCategories: builder.query<StudentDiaryCategory[], { includeArchived?: boolean } | void>({
      query: (params) => ({ url: '/app/student-diary/categories', method: 'GET', params: params ?? undefined }),
      providesTags: [academicType.studentDiary],
    }),
    getStudentDiaryGuardians: builder.query<{ items: StudentDiaryGuardian[] }, string>({
      query: (studentId) => ({ url: `/app/student-diary/students/${studentId}/guardians`, method: 'GET' }),
    }),
    getMyStudentDiaryCapabilities: builder.query<StudentDiaryCapabilities, void>({
      query: () => ({ url: '/app/student-diary/capabilities/me', method: 'GET' }),
    }),
    createStudentDiaryRemark: builder.mutation<
      StudentDiaryRemark,
      { studentId: string; text: string; title: string; incidentDate: string; categoryId: string; saveAsDraft?: boolean }
    >({
      query: ({ studentId, ...body }) => ({
        url: `/app/student-diary/students/${studentId}/remarks`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.studentDiary],
    }),
    sendStudentDiaryRemark: builder.mutation<StudentDiaryRemark, { id: string }>({
      query: ({ id, ...body }) => ({ url: `/app/student-diary/remarks/${id}/send`, method: 'POST', body }),
      invalidatesTags: [academicType.studentDiary],
    }),
    createStudentDiaryCategory: builder.mutation<StudentDiaryCategory, { name: string; sortOrder: number }>({
      query: (body) => ({ url: '/app/student-diary/categories', method: 'POST', body }), invalidatesTags: [academicType.studentDiary],
    }),
    updateStudentDiaryCategory: builder.mutation<StudentDiaryCategory, { id: string; name: string; sortOrder: number }>({
      query: ({ id, ...body }) => ({ url: `/app/student-diary/categories/${id}`, method: 'PUT', body }), invalidatesTags: [academicType.studentDiary],
    }),
    archiveStudentDiaryCategory: builder.mutation<void, string>({
      query: (id) => ({ url: `/app/student-diary/categories/${id}`, method: 'DELETE' }), invalidatesTags: [academicType.studentDiary],
    }),
    editStudentDiaryRemark: builder.mutation<
      StudentDiaryRemark,
      { id: string; text: string; title: string; incidentDate: string; categoryId: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/app/student-diary/remarks/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: [academicType.studentDiary],
    }),
    withdrawStudentDiaryRemark: builder.mutation<
      StudentDiaryRemark,
      { id: string; replacementText: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/app/student-diary/remarks/${id}/withdraw`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.studentDiary],
    }),
  }),
});

export const {
  useGetStudentDiaryStudentsQuery,
  useGetStudentDiarySubjectsQuery,
  useGetStudentDiaryRemarksQuery,
  useGetStudentDiaryCategoriesQuery,
  useGetStudentDiaryGuardiansQuery,
  useGetMyStudentDiaryCapabilitiesQuery,
  useCreateStudentDiaryRemarkMutation,
  useSendStudentDiaryRemarkMutation,
  useCreateStudentDiaryCategoryMutation,
  useUpdateStudentDiaryCategoryMutation,
  useArchiveStudentDiaryCategoryMutation,
  useEditStudentDiaryRemarkMutation,
  useWithdrawStudentDiaryRemarkMutation,
} = studentDiaryApi;
