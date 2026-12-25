export type OpenExportFile = () => Promise<WritableStream<Uint8Array>>;

export type ExportTransfer = {
  id: string;
  format: 'excel' | 'pdf';
  receive: (file: Blob) => void;
  openFile?: OpenExportFile;
};

type PrivateResponse = { response: Response; isCurrent: () => boolean };

export async function saveExport(
  data: unknown,
  { format, receive, openFile }: ExportTransfer,
  signal: AbortSignal
) {
  const { response, isCurrent } = data as PrivateResponse;
  const type = format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const failure = { error: { status: 'CUSTOM_ERROR' as const, error: 'The export file was unavailable.' } };
  const { body, headers } = response;
  const length = headers.has('content-encoding') ? null : headers.get('content-length');
  const complete = (size: number) =>
    size > 0 && (length === null || size === Number(length)) && !signal.aborted && isCurrent();
  let output: WritableStream<Uint8Array> | undefined;
  try {
    if (!body || response.headers.get('content-type')?.split(';')[0] !== type || !isCurrent()) {
      await body?.cancel();
      return failure;
    }
    if (!openFile) {
      const file = await response.blob();
      if (!complete(file.size)) return failure;
      receive(file);
    } else {
      output = await openFile();
      let size = 0;
      const checked = new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, controller) {
          if (!isCurrent()) throw new Error('The session changed during download.');
          size += chunk.byteLength;
          controller.enqueue(chunk);
        },
      });
      await body.pipeThrough(checked).pipeTo(output, { signal, preventClose: true, preventAbort: true });
      // The browser commits a writable file on close. Recheck ownership first.
      if (!complete(size)) throw new Error('Incomplete export.');
      await output.close();
    }
    return { data: undefined };
  } catch {
    await output?.abort().catch(() => undefined);
    if (!body?.locked) await body?.cancel().catch(() => undefined);
    return failure;
  }
}
