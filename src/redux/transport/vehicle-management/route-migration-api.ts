import { transportType } from 'src/redux/tagTypes';

import { transportApi } from '../transportApi';

export type MigrationReviewItem = {
  assignmentId: string;
  memberName?: string | null;
  stopId: string;
  reason: 'DirectionNeedsReview' | 'TripNeedsReview';
  existingScheduledTripIds?: string[];
  expectedDirections?: ('Pickup' | 'Drop')[];
};

type MigrationReport = {
  routeId: string;
  tripsToCreate: number;
  linksToCreate: number;
  createdTrips: number;
  createdLinks: number;
  scheduleNeedsReview: boolean;
  reviewItems: MigrationReviewItem[];
};

type MigrationScope = { academicMediumId: string; routeId: string };
type ResolveInput = MigrationScope & { assignmentId: string; scheduledTripIds: string[] };
const migrationUrl = (routeId: string) => `/transport/routes/${routeId}/legacy-migration`;

function unwrapReport(response: MigrationReport | { data: MigrationReport }) {
  return 'data' in response ? response.data : response;
}

const routeMigrationApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    previewRouteMigration: builder.query<MigrationReport, MigrationScope>({
      query: ({ routeId, academicMediumId }) => ({
        url: migrationUrl(routeId),
        params: { academicMediumId },
      }),
      transformResponse: unwrapReport,
      providesTags: (_, __, { routeId }) => [
        { type: transportType.routeManagement, id: `migration-${routeId}` },
      ],
    }),
    applyRouteMigration: builder.mutation<MigrationReport, MigrationScope>({
      query: ({ routeId, academicMediumId }) => ({
        url: migrationUrl(routeId),
        params: { academicMediumId },
        method: 'POST',
      }),
      transformResponse: unwrapReport,
      invalidatesTags: [transportType.routeManagement],
    }),
    resolveRouteMigration: builder.mutation<void, ResolveInput>({
      query: ({ routeId, academicMediumId, assignmentId, scheduledTripIds }) => ({
        url: `${migrationUrl(routeId)}/assignments/${assignmentId}`,
        params: { academicMediumId },
        method: 'PUT',
        body: { scheduledTripIds },
      }),
      invalidatesTags: [transportType.routeManagement],
    }),
  }),
});

export const {
  usePreviewRouteMigrationQuery,
  useApplyRouteMigrationMutation,
  useResolveRouteMigrationMutation,
} = routeMigrationApi;
