import type { AcademicScopeRow } from 'src/utils/academicHierarchyUtils';

import { api } from 'src/redux/service';
import { allTagTypes, organizationType } from 'src/redux/tagTypes';

import type { UserScopeHierarchy } from './types';

export type ManualAcademicScope = {
  [Field in keyof AcademicScopeRow]: string | null;
};

type ManualAcademicScopeArgs = { userId: string; academicYearId: string };

type ManualAcademicScopeSnapshot = { scopes: ManualAcademicScope[]; revision: string };

type ReplaceManualAcademicScope = {
  userIds: [string];
  academicYearId: string;
  scopes: ManualAcademicScope[];
  clearExisting: boolean;
  expectedRevision: string;
};

export interface UserScopeHierarchyArgs {
  userId: string;
  academicYearId?: string;
  cacheTenantId?: string;
  yearsOnly?: boolean;
}

export const userScopeApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getManualAcademicScope: builder.query<ManualAcademicScopeSnapshot, ManualAcademicScopeArgs>({
      query: (params) => ({ url: '/app/user-scope/manual-academic-scope', params }),
      keepUnusedDataFor: 0,
    }),
    replaceManualAcademicScope: builder.mutation<void, ReplaceManualAcademicScope>({
      query: (body) => ({ url: '/app/user-scope/manual-academic-scope', method: 'PUT', body }),
      invalidatesTags: (_result, error) => (error ? [] : [allTagTypes.userScope]),
    }),
    getUserScopeHierarchy: builder.query<UserScopeHierarchy, UserScopeHierarchyArgs>({
      query: ({ userId, academicYearId, yearsOnly }) => ({
        url: '/app/user-scope/user-scope-hierarchy',
        params: {
          userId,
          ...(academicYearId ? { academicYearId } : {}),
          ...(yearsOnly && { yearsOnly: true }),
        },
      }),
      providesTags: [allTagTypes.userScope, organizationType.academicHierarchyOptions],
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  useLazyGetManualAcademicScopeQuery,
  useReplaceManualAcademicScopeMutation,
  useGetUserScopeHierarchyQuery,
} = userScopeApi;
