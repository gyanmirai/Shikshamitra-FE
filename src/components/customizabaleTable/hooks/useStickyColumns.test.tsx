import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { IColumn } from '../types';

import { useStickyColumns } from './useStickyColumns';

const tableUniqId = 'sticky-columns-test';
const columns: IColumn[] = [
  { id: 'name', label: 'Name', sticky: true, stickyPosition: 'left', width: 100 },
  { id: 'status', label: 'Status', sticky: true, stickyPosition: 'left', width: 80 },
];
const props = {
  columns,
  columnVisibility: { name: true, status: true },
  headerRefs: [],
  paginatedData: [],
  isLoading: false,
  tableUniqId,
};

describe('useStickyColumns measurement lifecycle', () => {
  const frames = new Map<number, FrameRequestCallback>();
  let table: HTMLElement;
  let nextFrameId: number;

  const advanceMeasurementDelay = () => {
    act(() => {
      vi.advanceTimersByTime(100);
    });
  };

  function advanceFrame() {
    act(() => {
      const pending = [...frames];
      pending.forEach(([id, callback]) => {
        if (frames.delete(id)) callback(0);
      });
    });
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    nextFrameId = 0;
    frames.clear();
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => {
      nextFrameId += 1;
      const id = nextFrameId;
      frames.set(id, callback);
      return id;
    });
    vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation((id) => {
      frames.delete(id);
    });

    table = document.createElement('div');
    table.id = tableUniqId;
    const header = document.createElement('div');
    header.id = `${tableUniqId}-column-name`;
    vi.spyOn(header, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 140, 20));
    table.append(header);
    document.body.append(table);
  });

  afterEach(() => {
    cleanup();
    table.remove();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('never looks up the table if unmounted before the delay expires', () => {
    const { unmount } = renderHook(() => useStickyColumns(props));
    const lookup = vi.spyOn(document, 'getElementById');

    unmount();
    advanceMeasurementDelay();

    expect(lookup).not.toHaveBeenCalledWith(tableUniqId);
    expect(frames.size).toBe(0);
  });

  it.each([false, true])(
    'cancels the pending animation frame on unmount (first frame ran: %s)',
    (firstFrameRan) => {
      const { unmount } = renderHook(() => useStickyColumns(props));
      advanceMeasurementDelay();
      if (firstFrameRan) advanceFrame();
      expect(frames.size).toBe(1);

      unmount();

      expect(frames.size).toBe(0);
    }
  );

  it('measures a mounted table after the delay and two frames', () => {
    const { result } = renderHook(() => useStickyColumns(props));
    expect(result.current.getStickyStyle(columns[1]).left).toBe(100);

    advanceMeasurementDelay();
    advanceFrame();
    expect(result.current.getStickyStyle(columns[1]).left).toBe(100);
    advanceFrame();

    expect(result.current.getStickyStyle(columns[1]).left).toBe(140);
  });

  it('cancels stale measurement when visibility changes and measures the current columns', () => {
    const { result, rerender } = renderHook(useStickyColumns, { initialProps: props });
    advanceMeasurementDelay();
    advanceFrame();
    expect(frames.size).toBe(1);

    rerender({ ...props, columnVisibility: { name: false, status: true } });
    expect(frames.size).toBe(0);
    advanceMeasurementDelay();
    advanceFrame();
    advanceFrame();

    expect(result.current.stickyMap.left).toEqual({ status: 0 });
  });
});
