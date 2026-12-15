import type { PagedResultDto } from 'src/redux/communication/communicationTypes';
import type { QueryReturnValue, FetchBaseQueryMeta, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type {
  AcademicNotificationRule,
  SaveAcademicNotificationRule,
  AcademicNotificationCatalogue,
  AcademicNotificationRulesQuery,
  AcademicNotificationRuleListItem,
  PublishedNotificationTemplateOption,
  AcademicNotificationCatalogueQueryState,
} from 'src/redux/academic-notifications/types';

import { api } from 'src/redux/service';

import {
  studentOwnerTag,
  studentNotificationRequest,
  studentNotificationTemplateTag,
  studentNotificationsRoot as root,
} from './request-context';

import type { StudentNotificationOwner } from './request-context';

const ruleTag = 'StudentNotificationRule' as const;
const templatePageSize = 100;
type OptionsRequest = StudentNotificationOwner & { eventKey: string; academicMediumId?: string | null };
type StudentNotificationCatalogue = AcademicNotificationCatalogue & { canAccessWholeSchoolScope?: boolean };

export type StudentNotificationCatalogueState = Omit<AcademicNotificationCatalogueQueryState, 'currentData'> & {
  currentData?: StudentNotificationCatalogue;
};

const studentNotificationApi = api
  .enhanceEndpoints({ addTagTypes: [ruleTag, studentNotificationTemplateTag] })
  .injectEndpoints({
    endpoints: (builder) => ({
      studentNotificationCatalogue: builder.query<StudentNotificationCatalogue, StudentNotificationOwner>({
        query: (identity) => ({ url: `${root}/catalogue`, ...studentNotificationRequest(identity) }),
      }),
      studentNotificationRules: builder.query<PagedResultDto<AcademicNotificationRuleListItem>, AcademicNotificationRulesQuery>({
        query: ({ scope, eventKey, skipCount, maxResultCount, ...identity }) => ({
          url: `${root}/rules`,
          params: {
            academicYearId: scope.academicYearId ?? undefined,
            boardId: scope.boardId ?? undefined,
            mediumId: scope.mediumId ?? undefined,
            classId: scope.classId ?? undefined,
            divisionId: scope.divisionId ?? undefined,
            eventKey, skipCount, maxResultCount,
          },
          ...studentNotificationRequest(identity),
        }),
        providesTags: (_, __, identity) => [studentOwnerTag(ruleTag, identity)],
      }),
      saveStudentNotificationRule: builder.mutation<
        AcademicNotificationRule,
        StudentNotificationOwner & { command: SaveAcademicNotificationRule }
      >({
        query: ({ command, ...identity }) => ({
          url: `${root}/rules/${encodeURIComponent(command.eventKey)}`,
          method: 'PUT', body: command, ...studentNotificationRequest(identity),
        }),
        invalidatesTags: (_, error, identity) => error ? [] : [studentOwnerTag(ruleTag, identity)],
      }),
      studentNotificationTemplateOptions: builder.query<PagedResultDto<PublishedNotificationTemplateOption>, OptionsRequest>({
        queryFn: async ({ eventKey, academicMediumId, ...identity }, _, __, fetchWithBQ) => {
          async function readPage(items: PublishedNotificationTemplateOption[]): Promise<
            QueryReturnValue<PagedResultDto<PublishedNotificationTemplateOption>, FetchBaseQueryError, FetchBaseQueryMeta>
          > {
            const result = await fetchWithBQ({
              url: `${root}/templates/options`,
              params: { eventKey, academicMediumId: academicMediumId ?? undefined, skipCount: items.length, maxResultCount: templatePageSize },
              ...studentNotificationRequest(identity),
            });
            if (result.error) return { error: result.error };
            const page = result.data as PagedResultDto<PublishedNotificationTemplateOption>;
            const combined = [...items, ...page.items];
            if (page.items.length < templatePageSize || combined.length >= page.totalCount) {
              return { data: { items: combined, totalCount: page.totalCount } };
            }
            return readPage(combined);
          }
          return readPage([]);
        },
        providesTags: (_, __, identity) => [studentOwnerTag(studentNotificationTemplateTag, identity)],
      }),
    }),
  });

export const {
  useStudentNotificationCatalogueQuery,
  useStudentNotificationRulesQuery,
  useSaveStudentNotificationRuleMutation,
  useStudentNotificationTemplateOptionsQuery,
} = studentNotificationApi;
