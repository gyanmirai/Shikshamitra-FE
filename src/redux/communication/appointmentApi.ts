import { communicationType } from '../tagTypes';
import { communicationApi } from './communicationApi';

import type { CommunicationAcademicScope } from './communicationTypes';

export type AppointmentStatus = 'Pending' | 'Approved' | 'Declined' | 'Cancelled';

export interface AppointmentRow {
  id: string;
  studentName: string;
  teacherName: string;
  reason: string;
  startAt: string;
  durationMinutes: number;
  status: AppointmentStatus;
  note?: string;
  createdAt: string;
}

export interface AppointmentCriteria extends CommunicationAcademicScope {
  status: AppointmentStatus;
  search?: string;
  createdFrom?: string;
  createdTo?: string;
  startFrom?: string;
  startTo?: string;
  includeItems?: boolean;
  skipCount: number;
  maxResultCount: number;
}

interface AppointmentWorklist {
  items: AppointmentRow[];
  totalCount: number;
  counts: Partial<Record<AppointmentStatus, number>>;
}

const appointmentApi = communicationApi.injectEndpoints({
  endpoints: (builder) => ({
    getAppointmentWorklist: builder.query<AppointmentWorklist, AppointmentCriteria>({
      query: (params) => ({ url: '/communication/appointments/worklist', params }),
      providesTags: [communicationType.communicationAppointments],
    }),
    decideAppointment: builder.mutation<
      void,
      {
        id: string;
        decision: 'Approved' | 'Declined';
        note: string;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/communication/appointments/worklist/${id}/decision`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) =>
        error ? [] : [communicationType.communicationAppointments],
    }),
  }),
});

export const { useGetAppointmentWorklistQuery, useDecideAppointmentMutation } = appointmentApi;
