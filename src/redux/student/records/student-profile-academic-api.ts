import { api } from 'src/redux/service';
import { studentType, academicType } from 'src/redux/tagTypes';

import { unwrapRecordsResult } from './student-records-api';

export type StudentAcademicSection =
  'timetable' | 'subject-performance' | 'learning-tasks' | 'exams';
export type StudentAcademicDetailSection = Extract<
  StudentAcademicSection,
  'learning-tasks' | 'exams'
>;

export type StudentAcademicContext = {
  studentId: string;
  academicYearId: string;
  /** Client cache identity only. The server resolves and authorizes the placement. */
  placementKey?: string;
};

type AcademicSectionRequest = StudentAcademicContext & {
  section: StudentAcademicSection;
  pageNumber?: number;
  pageSize?: number;
  status?: string;
  subjectId?: string;
  search?: string;
};

type AcademicDetailRequest = StudentAcademicContext & {
  section: StudentAcademicDetailSection;
  recordId: string;
};

export type AcademicAvailability =
  | 'available'
  | 'noEnrollment'
  | 'placementRequired'
  | 'noPublishedTimetable'
  | 'electiveSetupRequired'
  | 'admissionDateRequired';

export type AcademicTimetablePeriod = {
  day: string;
  startTime: string;
  endTime: string;
  isBreak: boolean;
  subjectId?: string | null;
  subjectName?: string | null;
  subjectColor?: string | null;
  teacherName?: string | null;
  roomName?: string | null;
};

export type AcademicSubjectPerformance = {
  subjectId: string;
  subjectName: string;
  examCount: number;
  averagePercentage: number;
};

export type AcademicLearningTask = {
  id: string;
  title: string;
  type: 'homework' | 'assignment';
  subjectId: string;
  subjectName: string;
  assignedDate?: string | null;
  dueDate?: string | null;
  status: string;
  submittedAt?: string | null;
  description?: string | null;
  feedback?: string | null;
  marksObtained?: number | null;
  totalMarks?: number | null;
};

export type AcademicExamPaper = {
  id: string;
  subjectId: string;
  subjectName: string;
  examDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  totalMarks?: number | null;
  marksObtained?: number | null;
  isAbsent?: boolean | null;
};

export type AcademicExam = {
  id: string;
  title: string;
  status: string;
  resultStatus: string;
  examDate?: string | null;
  papers?: AcademicExamPaper[];
  overallObtained?: number | null;
  overallTotal?: number | null;
  percentage?: number | null;
  grade?: string | null;
};

export type AcademicResponseContext = StudentAcademicContext & {
  availability: AcademicAvailability;
};

export type AcademicSectionData = AcademicResponseContext & {
  items?: (AcademicSubjectPerformance | AcademicLearningTask | AcademicExam)[];
  periods?: AcademicTimetablePeriod[];
  subjects?: { id: string; name: string }[];
  totalCount?: number;
  pageNumber?: number;
  pageSize?: number;
};

export type AcademicDetailData = AcademicResponseContext & {
  item?: AcademicLearningTask | AcademicExam | null;
};

const academicTags = {
  timetable: [academicType.timetableManagement, academicType.electiveGroup],
  'subject-performance': [academicType.examResult, academicType.exam, academicType.recordMarks],
  'learning-tasks': [
    academicType.homework,
    academicType.assignment,
    academicType.assignmentList,
    academicType.homeworkSubmissions,
    academicType.assignmentSubmissions,
  ],
  exams: [academicType.exam, academicType.examResult, academicType.recordMarks],
} satisfies Record<StudentAcademicSection, string[]>;

const tags = ({ studentId, section }: AcademicSectionRequest) => [
  { type: studentType.student, id: `RECORDS-PROFILE-${studentId}` },
  ...academicTags[section],
];

const sectionUrl = ({
  studentId,
  section,
}: Pick<AcademicSectionRequest, 'studentId' | 'section'>) =>
  `/students/records/${encodeURIComponent(studentId)}/academic/${section}`;

export const studentProfileAcademicApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getStudentProfileAcademicSection: builder.query<AcademicSectionData, AcademicSectionRequest>({
      query: ({
        studentId,
        section,
        academicYearId,
        pageNumber,
        pageSize,
        status,
        subjectId,
        search,
      }) => ({
        url: sectionUrl({ studentId, section }),
        params: { academicYearId, pageNumber, pageSize, status, subjectId, search },
      }),
      transformResponse: unwrapRecordsResult<AcademicSectionData>,
      providesTags: (_result, _error, args) => tags(args),
    }),
    getStudentProfileAcademicDetail: builder.query<AcademicDetailData, AcademicDetailRequest>({
      query: ({ recordId, ...args }) => ({
        url: `${sectionUrl(args)}/${encodeURIComponent(recordId)}`,
        params: { academicYearId: args.academicYearId },
      }),
      transformResponse: unwrapRecordsResult<AcademicDetailData>,
      providesTags: (_result, _error, args) => tags(args),
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useGetStudentProfileAcademicSectionQuery, useGetStudentProfileAcademicDetailQuery } =
  studentProfileAcademicApi;
