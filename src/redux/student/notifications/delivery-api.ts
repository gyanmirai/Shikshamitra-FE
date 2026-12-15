import type { PagedResultDto } from 'src/redux/communication/communicationTypes';
import type {
  AcademicNotificationHistoryItem,
  AcademicNotificationOperationStatus,
  AcademicNotificationRecentDeliveries,
} from 'src/redux/academic-notifications/delivery-types';

import { api } from 'src/redux/service';

import { studentNotificationRequest, studentNotificationsRoot as root } from './request-context';

import type { StudentNotificationOwner } from './request-context';

type OperationRequest = StudentNotificationOwner & { operationId: string };
type HistoryRequest = OperationRequest & {
  eventKey: string;
  sourceType: string;
  sourceId: string;
  skipCount: number;
  maxResultCount: number;
};

const studentNotificationDeliveryApi = api.injectEndpoints({
  endpoints: (builder) => ({
    studentNotificationRecentDeliveries: builder.query<
      AcademicNotificationRecentDeliveries, StudentNotificationOwner & { eventKey?: string; cursor?: string }
    >({
      query: ({ eventKey, cursor, ...identity }) => ({
        url: `${root}/history/recent`, params: { eventKey, cursor }, ...studentNotificationRequest(identity),
      }),
      keepUnusedDataFor: 0,
    }),
    studentNotificationOperation: builder.query<AcademicNotificationOperationStatus, OperationRequest>({
      query: ({ operationId, ...identity }) => ({
        url: `${root}/operations/${encodeURIComponent(operationId)}`, ...studentNotificationRequest(identity),
      }),
      keepUnusedDataFor: 0,
    }),
    studentNotificationHistory: builder.query<PagedResultDto<AcademicNotificationHistoryItem>, HistoryRequest>({
      query: ({ tenantCacheKey, userCacheKey, ...params }) => ({
        url: `${root}/history`, params, ...studentNotificationRequest({ tenantCacheKey, userCacheKey }),
      }),
      keepUnusedDataFor: 0,
    }),
  }),
});

export const {
  useStudentNotificationRecentDeliveriesQuery,
  useStudentNotificationOperationQuery,
  useStudentNotificationHistoryQuery,
} = studentNotificationDeliveryApi;
