import type { TableWorkbook } from './table-workbook';

export async function renderTableWorkbook(
  workbook: TableWorkbook,
  signal: AbortSignal
): Promise<ArrayBuffer> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const failure = () => new Error('The Excel workbook could not be prepared. Try exporting again.');
    let worker: Worker;
    try {
      worker = new Worker(new URL('./table-workbook.worker.ts', import.meta.url), {
        type: 'module',
      });
    } catch {
      reject(failure());
      return;
    }
    const cleanup = () => {
      signal.removeEventListener('abort', abort);
      worker.terminate();
    };
    const abort = () => {
      cleanup();
      reject(signal.reason);
    };
    const fail = () => {
      cleanup();
      reject(failure());
    };
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = fail;
    worker.onmessageerror = fail;
    worker.onmessage = ({ data }: MessageEvent<ArrayBuffer | null>) => {
      if (data === null) fail();
      else {
        cleanup();
        resolve(data);
      }
    };
    try {
      worker.postMessage(workbook);
    } catch {
      fail();
    }
  });
}
