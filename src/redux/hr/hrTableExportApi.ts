import { api } from 'src/redux/service';

export type HrTableExportStatus = {
  id: string;
  name?: string;
  status: 'Queued' | 'Running' | 'Completed' | 'Failed' | 'Cancelled';
  error: string | null;
  rowCount: number;
  expiresAt: string;
};

export const hrTableExportApi = api.injectEndpoints({
  endpoints: (builder) => ({
    createHrTableExport: builder.mutation<
      HrTableExportStatus,
      {
        table: string;
        query: Record<string, unknown>;
        columns: Array<{ id: string; label: string }>;
        format: 'excel' | 'pdf';
      }
    >({ query: (body) => ({ url: '/hr/table-exports', method: 'POST', body }) }),
    hrTableExportStatus: builder.query<HrTableExportStatus, string>({
      query: (id) => `/hr/table-exports/${id}`,
    }),
    downloadHrTableExport: builder.mutation<
      void,
      { id: string; format: 'excel' | 'pdf'; receive: (file: Blob) => void }
    >({
      extraOptions: { binaryDownload: true },
      async queryFn({ id, format, receive }, { signal }, _options, baseQuery) {
        const result = await baseQuery({
          url: `/hr/table-exports/${encodeURIComponent(id)}/download`,
          cache: 'no-store',
        });
        if (result.error) return { error: result.error };
        const type =
          format === 'pdf'
            ? 'application/pdf'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        const file = result.data;
        if (!(file instanceof Blob) || !file.size || file.type.split(';')[0] !== type) {
          return { error: { status: 'CUSTOM_ERROR', error: 'The export file was unavailable.' } };
        }
        // Forward private file bytes directly to the active table, outside the Redux cache.
        if (!signal.aborted) receive(file);
        return { data: undefined };
      },
    }),
    cancelHrTableExport: builder.mutation<void, string>({
      query: (id) => ({ url: `/hr/table-exports/${id}/cancel`, method: 'POST' }),
    }),
  }),
});

export const {
  useCreateHrTableExportMutation,
  useLazyHrTableExportStatusQuery,
  useDownloadHrTableExportMutation,
  useCancelHrTableExportMutation,
} = hrTableExportApi;
