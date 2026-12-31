import type { RuleConjunction } from 'src/enums/rule-conjunction';
import type { IParams } from 'src/components/customizabaleTable/types';
import type { IGroup } from 'src/screens/calendar/GroupManagement/Components/type';

import { calendarModuleType } from 'src/redux/tagTypes';
import { serializeCommunicationColumnFilters } from 'src/redux/communication/communicationColumnFilters';

import { calendarModuleApi } from '../calendarApi';

type GroupRuleInput = {
  field: number;
  operator: number;
  value: string;
  conjunction?: RuleConjunction;
};

type GroupSelectionInput = {
  divisionIds: string[];
  roleIds: string[];
  studentFilters: GroupRuleInput[];
  employeeFilters: GroupRuleInput[];
};

type GroupDetailsInput = { name: string; description: string };

export type GroupAudienceInput = {
  excludedStudentIds?: string[];
  excludedEmployeeIds?: string[];
  ruleBased: GroupSelectionInput;
  nameBased: GroupSelectionInput & {
    selectedMembers: { memberType: number; memberId: string; userId: string | null }[];
  };
};

export type GroupAudiencePreview = {
  memberCount: number;
  studentCount: number;
  employeeCount: number;
  directMemberCount: number;
};

export type GroupAudienceRosterMember = {
  id: string;
  memberType: 0 | 1;
  displayName: string;
  identifier?: string | null;
  academicBoardName?: string | null;
  academicMediumName?: string | null;
  grNumber?: string | null;
  rollNumber?: string | null;
  standardName?: string | null;
  divisionName?: string | null;
  designation?: string | null;
  roleName?: string | null;
  mobileNumber?: string | null;
  email?: string | null;
  isDirect: boolean;
};

export const groupManagementApi = calendarModuleApi.injectEndpoints({
  endpoints: (builder) => ({
    getStudentRuleFields: builder.query({
      query: () => ({
        url: '/groups/rules/student-fields',
        method: 'GET',
      }),
    }),
    getEmployeeRuleFields: builder.query({
      query: () => ({
        url: '/groups/rules/employee-fields',
        method: 'GET',
      }),
    }),
    getGroupRuleValues: builder.query<
      { items: { value: string; label: string }[]; totalCount: number },
      {
        academicYearId: string;
        memberType: 0 | 1;
        field: number;
        search?: string;
        skipCount: number;
        maxResultCount: number;
      }
    >({
      query: (params) => ({ url: '/groups/rules/values', params }),
      keepUnusedDataFor: 0,
    }),
    getAudienceGroupDetails: builder.query({
      query: (groupId) => ({
        url: `/calendar/audience-groups/${groupId}`,
        method: 'GET',
      }),
    }),
    getGroups: builder.query({
      query: ({ columnFilters, ...params }) => ({
        url: '/groups',
        method: 'GET',
        params: { ...params, columnFilters: serializeCommunicationColumnFilters(columnFilters) },
      }),
      providesTags: [calendarModuleType.groups],
    }),
    validateGroupDetails: builder.mutation<
      void,
      { academicYearId: string; groupId?: string; body: GroupDetailsInput }
    >({
      query: ({ academicYearId, groupId, body }) => ({
        url: '/groups/validate-details',
        method: 'POST',
        params: { academicYearId, groupId },
        body,
      }),
    }),
    previewGroupSelection: builder.mutation<
      GroupAudiencePreview,
      { academicYearId: string; body: GroupAudienceInput }
    >({
      query: ({ academicYearId, body }) => ({
        url: '/groups/preview-audience',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
    }),
    previewGroupAudienceRoster: builder.query<
      { items: GroupAudienceRosterMember[]; totalCount: number },
      {
        academicYearId: string;
        ruleBased: GroupAudienceInput['ruleBased'];
        skipCount: number;
        maxResultCount: number;
        search?: string;
        memberType?: 0 | 1;
        excludedStudentIds?: string[];
        excludedEmployeeIds?: string[];
      }
    >({
      query: ({ ruleBased, excludedStudentIds, excludedEmployeeIds, ...params }) => ({
        url: '/groups/preview-audience/members',
        method: 'POST',
        params,
        body: { ruleBased, excludedStudentIds, excludedEmployeeIds },
      }),
      keepUnusedDataFor: 0,
    }),
    previewGroupStudentIds: builder.mutation<
      string[],
      { academicYearId: string; ruleBased: GroupAudienceInput['ruleBased'] }
    >({
      query: ({ academicYearId, ruleBased }) => ({
        url: '/groups/preview-audience/student-ids',
        method: 'POST',
        params: { academicYearId },
        body: { ruleBased },
      }),
    }),
    searchExtraGroupMembers: builder.query<
      { items: GroupAudienceRosterMember[]; totalCount: number },
      {
        academicYearId: string;
        search: string;
        skipCount: number;
        maxResultCount: number;
        memberType?: 0 | 1;
      }
    >({
      query: (params) => ({ url: '/groups/member-search', params }),
      keepUnusedDataFor: 0,
    }),
    createGroup: builder.mutation({
      query: ({ academicYearId, body }) => ({
        url: '/groups',
        method: 'POST',
        params: { academicYearId },
        body,
      }),
      invalidatesTags: [calendarModuleType.groups],
    }),
    updateGroup: builder.mutation({
      query: ({ groupId, academicYearId, body }) => ({
        url: `/groups/${groupId}`,
        method: 'PUT',
        params: academicYearId ? { academicYearId } : undefined,
        body,
      }),
      invalidatesTags: [calendarModuleType.groups, calendarModuleType.groupDetails],
    }),
    deleteGroup: builder.mutation({
      query: (groupId) => ({
        url: `/groups/${groupId}`,
        method: 'DELETE',
      }),
      invalidatesTags: [calendarModuleType.groups, calendarModuleType.groupDetails],
    }),
    previewGroupAudience: builder.query({
      query: (groupId) => ({
        url: `/groups/preview/${groupId}`,
        method: 'GET',
      }),
    }),
    getGroupUsers: builder.query({
      query: (params) => ({
        url: '/groups/users',
        method: 'GET',
        params,
      }),
    }),
    getGroupMembers: builder.query<string[], string>({
      query: (groupId) => ({
        url: `/groups/${groupId}/members`,
        method: 'GET',
      }),
    }),
    getGroupAudienceRoster: builder.query<
      { items: GroupAudienceRosterMember[]; totalCount: number },
      {
        id: string;
        skipCount: number;
        maxResultCount: number;
        search?: string;
        memberType?: 0 | 1;
        columnFilters?: IParams['filters'];
        sorting?: string;
      }
    >({
      query: ({ id, columnFilters, ...params }) => ({
        url: `/groups/${id}/audience`,
        method: 'GET',
        params: { ...params, columnFilters: serializeCommunicationColumnFilters(columnFilters) },
      }),
      providesTags: [calendarModuleType.groupDetails],
      keepUnusedDataFor: 0,
    }),
    getGroupById: builder.query<IGroup, { id: string }>({
      query: ({ id }) => ({
        url: `/groups/${id}`,
        method: 'GET',
      }),
      providesTags: [calendarModuleType.groupDetails],
    }),
    getUsersForSelection: builder.mutation({
      query: (body) => ({
        url: '/groups/users-for-selection',
        method: 'POST',
        body,
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetStudentRuleFieldsQuery,
  useGetEmployeeRuleFieldsQuery,
  useLazyGetGroupRuleValuesQuery,
  useGetAudienceGroupDetailsQuery,
  useGetGroupsQuery,
  useValidateGroupDetailsMutation,
  usePreviewGroupSelectionMutation,
  usePreviewGroupAudienceRosterQuery,
  usePreviewGroupStudentIdsMutation,
  useSearchExtraGroupMembersQuery,
  useCreateGroupMutation,
  useUpdateGroupMutation,
  useDeleteGroupMutation,
  usePreviewGroupAudienceQuery,
  useGetGroupUsersQuery,
  useGetGroupMembersQuery,
  useGetGroupAudienceRosterQuery,
  useGetGroupByIdQuery,
  useGetUsersForSelectionMutation,
} = groupManagementApi;
