import { useRef, useEffect, useCallback } from 'react';

export function createPayslipWorker() {
  return new Worker(new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url), {
    type: 'module',
  });
}

// Only the settings page always needs a preview. Prepare code while the settings
// load, without sharing a worker or any document bytes across viewers.
export function usePayslipRenderer() {
  const prepared = useRef<Worker | undefined>(undefined);
  useEffect(() => {
    if (typeof Worker === 'undefined') return undefined;
    let worker: Worker;
    try {
      worker = createPayslipWorker();
    } catch {
      // The viewer retries on demand and displays its normal failure state.
      return undefined;
    }
    prepared.current = worker;
    const dispose = () => {
      if (prepared.current !== worker) return;
      prepared.current = undefined;
      worker.terminate();
    };
    worker.onerror = dispose;
    worker.onmessageerror = dispose;
    import('src/components/preview-document/pdf-preview/pdfjs').catch(dispose);
    return dispose;
  }, []);
  return useCallback(() => {
    const worker = prepared.current;
    prepared.current = undefined;
    return worker;
  }, []);
}
