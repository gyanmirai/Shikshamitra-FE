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
  canWithdraw: boolean;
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
    createStudentDiaryRemark: builder.mutation<
      StudentDiaryRemark,
      { studentId: string; text: string; subjectId?: string | null }
    >({
      query: ({ studentId, ...body }) => ({
        url: `/app/student-diary/students/${studentId}/remarks`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.studentDiary],
    }),
    editStudentDiaryRemark: builder.mutation<
      StudentDiaryRemark,
      { id: string; text: string; subjectId?: string | null }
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
      { id: string; replacementText: string; subjectId?: string | null }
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
  useCreateStudentDiaryRemarkMutation,
  useEditStudentDiaryRemarkMutation,
  useWithdrawStudentDiaryRemarkMutation,
} = studentDiaryApi;
