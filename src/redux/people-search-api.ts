import { api } from './service';

export type PeopleSearchScope = 'all' | 'students' | 'staff';

export type PeopleSearchMatch = {
  id: string;
  name: string;
  identifier: string | null;
  hasPhoto: boolean;
  academicYearId?: string | null;
  academicYearName?: string | null;
  boardName?: string | null;
  standardName?: string | null;
  divisionName?: string | null;
  jobTitle?: string | null;
  department?: string | null;
};

type SearchRequest = {
  owner: string;
  query: string;
  scope: PeopleSearchScope;
  academicYearId?: string;
};

export type PeopleSearchResponse = {
  students: PeopleSearchMatch[];
  staff: PeopleSearchMatch[];
  hasMoreStudents: boolean;
  hasMoreStaff: boolean;
};

const peopleSearchApi = api.injectEndpoints({
  endpoints: (builder) => ({
    searchPeople: builder.query<PeopleSearchResponse, SearchRequest>({
      query: ({ owner, ...body }) => ({
        url: '/people-search',
        method: 'POST',
        body,
        cache: 'no-store',
        expectedSessionOwner: owner,
      }),
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useSearchPeopleQuery } = peopleSearchApi;
