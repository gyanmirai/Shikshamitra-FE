import { classManagementType } from 'src/redux/tagTypes';

import { classManagementApi } from '../classManagementApi';

// Teacher Assignment APIs (reference: StudentElectiveAssignment)
// GET /api/teachers/assignments?academicMediumId={uuid}&classId={uuid}
// PUT /api/teachers/assignments
// {
//   "academicMediumId": "<uuid>",
//   "classId": "<uuid>",
//   "assignments": [
//     {
//       "divisionId": "<uuid>",
//       "subjectId": "<uuid>",
//       "teacherIds": ["<uuid>"]
//     }
//   ]
// }

export const teacherAssignmentApi = classManagementApi.injectEndpoints({
  endpoints: (builder) => ({
    getTeacherAssignments: builder.query<unknown, { academicMediumId?: string }>({
      query: (params) => ({
        url: 'class-management/teacher-assignments',
        method: 'GET',
        params,
      }),
      providesTags: [classManagementType.teacherAssignment],
    }),

    updateTeacherAssignments: builder.mutation<
      unknown,
      {
        academicMediumId: string;
        classId: string;
        assignments: {
          divisionId: string;
          subjectId: string;
          teacherIds: string[];
        }[];
      }
    >({
      query: (body) => ({
        url: 'teachers/assignments',
        method: 'PUT',
        body,
      }),
      invalidatesTags: [classManagementType.teacherAssignment],
    }),
  }),
  overrideExisting: false,
});

export const { useGetTeacherAssignmentsQuery, useUpdateTeacherAssignmentsMutation } =
  teacherAssignmentApi;
