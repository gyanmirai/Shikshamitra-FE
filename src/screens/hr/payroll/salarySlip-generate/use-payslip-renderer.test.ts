import { it, vi, expect, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';

import { usePayslipRenderer } from './use-payslip-renderer';

vi.mock('src/components/preview-document/pdf-preview/pdfjs', () => ({}));

class TestWorker {
  static current: TestWorker;

  terminate = vi.fn();

  onerror?: () => void;

  constructor() {
    TestWorker.current = this;
  }
}

afterEach(() => vi.unstubAllGlobals());

it('hands the prepared worker to one preview only and transfers cleanup to its viewer', () => {
  vi.stubGlobal('Worker', TestWorker);
  const { result, unmount } = renderHook(usePayslipRenderer);
  const worker = TestWorker.current;
  expect(result.current()).toBe(worker);
  expect(result.current()).toBeUndefined();
  unmount();
  expect(worker.terminate).not.toHaveBeenCalled();
});

it('releases an unused worker when settings are closed before the first sample', () => {
  vi.stubGlobal('Worker', TestWorker);
  const { unmount } = renderHook(usePayslipRenderer);
  unmount();
  expect(TestWorker.current.terminate).toHaveBeenCalledOnce();
});

it('discards a failed worker so a late preview can start its own', () => {
  vi.stubGlobal('Worker', TestWorker);
  const { result, unmount } = renderHook(usePayslipRenderer);
  TestWorker.current.onerror?.();
  expect(result.current()).toBeUndefined();
  unmount();
  expect(TestWorker.current.terminate).toHaveBeenCalledOnce();
});
