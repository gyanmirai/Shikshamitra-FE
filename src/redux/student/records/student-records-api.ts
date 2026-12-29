import { api } from 'src/redux/service';
import { studentType, organizationType } from 'src/redux/tagTypes';

import { studentDirectoryQueryParams } from './student-directory-query';

import type {
  RecordsPage,
  StudentDirectoryItem,
  StudentDirectoryInput,
  StudentDirectoryOptions,
} from './student-records-types';

export const unwrapRecordsResult = <T>(response: T | { data?: T }): T =>
  response && typeof response === 'object' && 'data' in response && response.data !== undefined
    ? response.data
    : (response as T);
const directoryTag = [{ type: studentType.student, id: 'RECORDS-DIRECTORY' }];
export const studentRecordsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getStudentRecordsDirectoryOptions: builder.query<
      StudentDirectoryOptions,
      { academicYearId?: string }
    >({
      query: (params) => ({ url: '/students/records/directory/options', params }),
      transformResponse: (response: StudentDirectoryOptions | { data?: StudentDirectoryOptions }) =>
        unwrapRecordsResult(response),
      providesTags: [organizationType.academicHierarchyOptions],
    }),
    getStudentRecordsDirectory: builder.query<
      RecordsPage<StudentDirectoryItem>,
      StudentDirectoryInput
    >({
      query: (params) => ({
        url: '/students/records/directory',
        params: studentDirectoryQueryParams(params),
      }),
      transformResponse: (
        response: RecordsPage<StudentDirectoryItem> | { data?: RecordsPage<StudentDirectoryItem> }
      ) => unwrapRecordsResult(response),
      providesTags: directoryTag,
    }),
  }),
});
export const {
  useGetStudentRecordsDirectoryOptionsQuery,
  useGetStudentRecordsDirectoryQuery,
} = studentRecordsApi;
