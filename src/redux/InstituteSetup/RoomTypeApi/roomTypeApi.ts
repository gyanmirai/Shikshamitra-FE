import { api } from 'src/redux/service';
import { instituteSetupType } from 'src/redux/tagTypes';
import { getAuthSessionCacheRevision } from 'src/redux/session-cache';

export interface RoomTypeRecord {
  id: string;
  roomTypeName: string;
  shortName: string;
}

type RoomTypePage = { items: RoomTypeRecord[]; totalCount: number };

export const roomTypeApi = api.injectEndpoints({
  endpoints: (builder) => ({
    getRoomTypes: builder.query<RoomTypePage, void>({
      async queryFn(_arg, _api, _options, baseQuery) {
        const sessionRevision = getAuthSessionCacheRevision();
        const items: RoomTypeRecord[] = [];
        let page: RoomTypePage;
        do {
          // eslint-disable-next-line no-await-in-loop -- The API can return fewer rows than requested.
          const result = await baseQuery({
            url: '/app/room-type',
            params: {
              SkipCount: items.length,
              MaxResultCount: 100,
              Sorting: 'CreationTime desc, Id desc',
            },
          });
          if (result.error) return { error: result.error };
          if (sessionRevision !== getAuthSessionCacheRevision()) {
            return {
              error: {
                status: 'CUSTOM_ERROR',
                error: 'The authentication session changed. Please retry the request.',
              },
            };
          }
          page = result.data as RoomTypePage;
          if (
            !Array.isArray(page?.items) ||
            !Number.isSafeInteger(page.totalCount) ||
            page.totalCount < 0 ||
            (!page.items.length && items.length < page.totalCount)
          ) {
            return {
              error: {
                status: 'CUSTOM_ERROR',
                error: 'Unable to load the complete room type list.',
              },
            };
          }
          items.push(...page.items);
        } while (items.length < page.totalCount);
        return { data: { items, totalCount: page.totalCount } };
      },
      providesTags: [instituteSetupType.roomTypes],
    }),

    addRoomType: builder.mutation({
      query: (data) => ({
        url: '/app/room-type',
        method: 'POST',
        data,
      }),
      invalidatesTags: (_result, error) => (error ? [] : [instituteSetupType.roomTypes]),
    }),

    getRoomTypeById: builder.query({
      query: (id) => ({
        url: `/app/room-type/${id}`,
        method: 'GET',
      }),
      providesTags: [instituteSetupType.roomTypes],
    }),

    updateRoomType: builder.mutation({
      query: ({ id, body }) => ({
        url: `/app/room-type/${id}`,
        method: 'PUT',
        body,
      }),
      invalidatesTags: (_result, error) =>
        error
          ? []
          : [
              instituteSetupType.roomTypes,
              instituteSetupType.rooms,
              instituteSetupType.roomDetails,
            ],
    }),

    deleteRoomType: builder.mutation({
      query: (id) => ({
        url: `/app/room-type/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, error) =>
        error
          ? []
          : [
              instituteSetupType.roomTypes,
              instituteSetupType.rooms,
              instituteSetupType.roomDetails,
            ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetRoomTypesQuery,
  useAddRoomTypeMutation,
  useUpdateRoomTypeMutation,
  useDeleteRoomTypeMutation,
  useGetRoomTypeByIdQuery,
  useLazyGetRoomTypesQuery,
} = roomTypeApi;
