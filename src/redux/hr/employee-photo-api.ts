import { api } from 'src/redux/service';
import { isAuthSessionOwnerCurrent, getAuthSessionCacheRevision } from 'src/redux/session-cache';

type PhotoRequest = {
  employeeId: string;
  owner: string;
  receive: (photo: Blob) => void;
};

// Use an imperative GET so private image bytes and preview URLs never enter the Redux cache.
export const employeePhotoApi = api.injectEndpoints({
  endpoints: (builder) => ({
    previewEmployeePhoto: builder.mutation<null, PhotoRequest>({
      async queryFn({ employeeId, owner, receive }, { signal }, _options, baseQuery) {
        const revision = getAuthSessionCacheRevision();
        const request = {
          url: `/employees/${encodeURIComponent(employeeId)}/profile-picture`,
          method: 'GET',
          cache: 'no-store' as const,
          expectedSessionOwner: owner,
          responseHandler: async (response: Response) => (response.ok ? response.blob() : null),
        };
        const result = await baseQuery(request);
        if (result.error) return { error: result.error };
        if (signal.aborted || !isAuthSessionOwnerCurrent(revision, owner)) return { data: null };
        const photo = result.data;
        if (
          !(photo instanceof Blob) ||
          !photo.size ||
          !/^image\/(jpeg|png|webp|gif|bmp)$/i.test(photo.type)
        ) {
          return { error: { status: 'CUSTOM_ERROR', error: 'The staff photo is unavailable.' } };
        }
        receive(photo);
        return { data: null };
      },
    }),
  }),
});

export const { usePreviewEmployeePhotoMutation } = employeePhotoApi;
