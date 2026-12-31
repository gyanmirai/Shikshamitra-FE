const trigger = (url: string, init?: RequestInit, blob = false) => ({
  unwrap: async () => {
    const response = await fetch(url, init);
    if (!response.ok) throw new Error('Synthetic export failed');
    return blob ? response.blob() : response.json();
  },
});
export const useCreateHrTableExportMutation = () => [
  (body: unknown) =>
    trigger('/synthetic-hr/exports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
];
export const useDownloadHrTableExportMutation = () => [
  ({ id, receive }: { id: string; receive: (file: Blob) => void }) => {
    const controller = new AbortController();
    const request = trigger(`/synthetic-hr/exports/${id}/download`, { signal: controller.signal }, true);
    return { abort: () => controller.abort(), unwrap: async () => receive(await request.unwrap()) };
  },
];
export const useLazyHrTableExportStatusQuery = () => [
  (id: string) => trigger(`/synthetic-hr/exports/${id}`),
];
export const useCancelHrTableExportMutation = () => [() => ({ unwrap: async () => undefined })];
