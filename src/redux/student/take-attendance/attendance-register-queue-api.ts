import { api } from 'src/redux/service';
import { studentType, studentTakeAttendanceType } from 'src/redux/tagTypes';

export type AttendanceRegisterQueueInput = {
  identityKey: string;
  academicYearId: string;
  workspace?: 'staff';
  boardId?: string;
  mediumId?: string;
  standardId?: string;
  divisionId?: string;
  date?: string;
  status?: 'missing' | 'all' | 'pending' | 'not-submitted' | 'review' | 'submitted' | 'draft' | 'admin-all';
  skipCount: number;
  maxResultCount: number;
};

export type AttendanceRegisterQueueItem = {
  standardId: string;
  divisionId: string;
  className: string;
  divisionName: string;
  date: string;
  status: 'missing' | 'draft' | 'review' | 'submitted';
  href: string;
};

export const buildAttendanceRegisterQueueRequest = ({
  identityKey: _identityKey,
  workspace,
  ...params
}: AttendanceRegisterQueueInput) => ({
  url: workspace === 'staff' ? '/students/dashboard/staff/attendance-registers' : '/students/dashboard/attendance-registers',
  params,
});

const attendanceRegisterQueueApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getAttendanceRegisterQueue: builder.query<
      { items: AttendanceRegisterQueueItem[]; totalCount: number },
      AttendanceRegisterQueueInput
    >({
      query: buildAttendanceRegisterQueueRequest,
      providesTags: [
        { type: studentTakeAttendanceType.studentTakeAttendance, id: 'WORKSPACE' },
        studentType.student,
      ],
    }),
  }),
  overrideExisting: false,
});

export const { useGetAttendanceRegisterQueueQuery } = attendanceRegisterQueueApi;
