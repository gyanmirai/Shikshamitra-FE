import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useRemoveReasonForm } from './useRemoveReasonForm';

describe('announcement removal form', () => {
  it('submits the trimmed reason to the removal action', async () => {
    const onRemove = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const { result } = renderHook(() => useRemoveReasonForm({ onRemove, onClose }));

    await act(async () => {
      await result.current.formik.setFieldValue('reason', '  Duplicate notice  ');
    });
    await act(() => result.current.formik.submitForm());

    expect(onRemove).toHaveBeenCalledWith('Duplicate notice');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the dialog open for a blank reason', async () => {
    const onRemove = vi.fn();
    const onClose = vi.fn();
    const { result } = renderHook(() => useRemoveReasonForm({ onRemove, onClose }));

    await act(async () => {
      await result.current.formik.setFieldValue('reason', '   ');
    });
    await act(() => result.current.formik.submitForm());

    expect(result.current.formik.errors.reason).toBe('Reason is required');
    expect(onRemove).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
