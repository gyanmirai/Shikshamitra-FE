import { writeTableWorkbook } from './table-workbook';

import type { TableWorkbook } from './table-workbook';

const worker = globalThis as unknown as {
  onmessage: (event: MessageEvent<TableWorkbook>) => void;
  postMessage: (result: ArrayBuffer | null, transfers?: Transferable[]) => void;
};

worker.onmessage = ({ data }) => {
  try {
    const bytes = writeTableWorkbook(data);
    worker.postMessage(bytes, [bytes]);
  } catch {
    worker.postMessage(null);
  }
};
