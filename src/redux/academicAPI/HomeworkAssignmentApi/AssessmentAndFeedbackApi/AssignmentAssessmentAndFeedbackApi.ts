import { academicType } from 'src/redux/tagTypes';

import { academicApi } from '../../academicApi';

export const assessmentAndFeedbackApi = academicApi.injectEndpoints({
  endpoints: (builder) => ({
    // GET assignment submissions
    getAssignmentSubmissions: builder.query({
      query: ({ academicMediumId, ClassId, DivisionId, SubjectId, AssignmentId, Lightweight = false }) => ({
        url: `/assignments/submissions`,
        method: 'GET',
        params: {
          academicMediumId,
          ClassId,
          DivisionId,
          SubjectId,
          AssignmentId,
          ...(Lightweight && { Lightweight }),
        },
      }),
      providesTags: (_result, _error, input) => [academicType.assignmentSubmissions,
        { type: academicType.assignmentSubmissions, id: input.AssignmentId || 'LIST' }],
    }),

    getAssignmentSubmission: builder.query({
      query: ({ academicMediumId, ClassId, DivisionId, SubjectId, AssignmentId, studentId }) => ({
        url: `/assignments/${AssignmentId}/submissions/${studentId}`,
        method: 'GET',
        params: { academicMediumId, ClassId, DivisionId, SubjectId },
      }),
      providesTags: (_result, _error, input) => [
        { type: academicType.assignmentSubmissions, id: input.AssignmentId },
      ],
    }),

    // Bulk update assessment status and feedback
    bulkUpdateAssignmentAssessment: builder.mutation({
      query: ({ studentIds, feedback, assignmentId }) => ({
        url: `academics/assessments/bulk-update`,
        method: 'PUT',
        data: {
          studentIds,
          feedback,
          assignmentId,
        },
      }),
      invalidatesTags: [academicType.assignmentSubmissions],
    }),

    // UPDATE assignment assessment (feedback and marks)
    updateAssignmentAssessment: builder.mutation({
      query: ({ assessmentId, obtainedMarks, feedback, remarks, status }) => ({
        url: `academics/assignments/assessments/${assessmentId}`,
        method: 'PUT',
        data: {
          obtainedMarks,
          feedback,
          remarks,
          status,
        },
      }),
      invalidatesTags: [academicType.assignmentSubmissions],
    }),

    // UPDATE submission feedback
    updateSubmissionFeedback: builder.mutation({
      query: ({ assignmentId, studentId, body, academicMediumId }) => ({
        url: `/assignments/${assignmentId}/submissions/${studentId}/feedback`,
        method: 'PATCH',
        params: {
          academicMediumId,
        },
        body,
      }),
      invalidatesTags: [academicType.assignmentSubmissions],
    }),

    // UPDATE submission status
    updateSubmissionStatus: builder.mutation({
      query: ({ assignmentId, studentId, body, academicMediumId }) => ({
        url: `/assignments/${assignmentId}/submissions/${studentId}/status`,
        method: 'PATCH',
        params: {
          academicMediumId,
        },
        body,
      }),
      invalidatesTags: [academicType.assignmentSubmissions],
    }),

    uploadAssignmentSubmissionFile: builder.mutation({
      query: (body: FormData) => ({
        url: `/academic/assignment-submissions`,
        method: 'POST',
        body,
      }),
      invalidatesTags: [academicType.assignmentSubmissions],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAssignmentSubmissionsQuery,
  useGetAssignmentSubmissionQuery,
  useBulkUpdateAssignmentAssessmentMutation,
  useUpdateAssignmentAssessmentMutation,
  useUpdateSubmissionFeedbackMutation,
  useUpdateSubmissionStatusMutation,
  useUploadAssignmentSubmissionFileMutation,
} = assessmentAndFeedbackApi;
