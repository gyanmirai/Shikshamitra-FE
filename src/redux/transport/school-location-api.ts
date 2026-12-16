import { transportType } from 'src/redux/tagTypes';

import { transportApi } from './transportApi';

export type SchoolAddress = {
  schoolName: string;
  address1: string;
  address2: string;
  address3: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

export type SchoolPin = {
  placeId: string;
  latitude: number;
  longitude: number;
};

type SchoolLocation = { address: SchoolAddress; location: SchoolPin | null };

const url = '/transport/settings/school-location';

export const schoolLocationApi = transportApi.injectEndpoints({
  endpoints: (builder) => ({
    getSchoolLocation: builder.query<SchoolLocation, string>({
      query: () => ({ url }),
      transformResponse: (response: { data: SchoolLocation }) => response.data,
    providesTags: (_result, _error, tenantId) => [{ type: transportType.locationOptions, id: tenantId }],
    }),
    saveSchoolLocation: builder.mutation<SchoolPin, { tenantId: string; body: SchoolPin }>({
      query: ({ body }) => ({ url, method: 'PUT', body }),
      transformResponse: (response: { data: SchoolPin }) => response.data,
      invalidatesTags: (result, _error, { tenantId }) =>
        result ? [{ type: transportType.locationOptions, id: tenantId }] : [],
    }),
  }),
});

export const { useGetSchoolLocationQuery, useSaveSchoolLocationMutation } = schoolLocationApi;
