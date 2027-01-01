import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useState, useEffect, useCallback } from 'react';

import type { IData, IColumn } from '../types';

interface UseStickyColumnsProps {
  columns: IColumn[];
  columnVisibility: Record<string, boolean>;
  headerRefs: (number | null)[];
  paginatedData: IData[];
  isLoading: boolean;
  tableUniqId: string;
}

function getConfiguredWidth({ width, minWidth }: IColumn) {
  if (typeof width === 'number') return width;
  return typeof minWidth === 'number' ? minWidth : 100;
}

/**
 * Seed explicit sticky positions from configured widths so the edge columns
 * are visible on the first render. Header measurement refines these offsets.
 */
const computeInitialStickyMap = (
  cols: IColumn[],
  visibility: Record<string, boolean>,
  mobile: boolean
): { left: Record<string, number>; right: Record<string, number> } => {
  const visibleCols = cols.filter((c) => visibility[c.id] !== false);
  const leftOffsets: Record<string, number> = {};
  let leftAccum = 0;

  visibleCols.forEach((col) => {
    if (col.sticky && (!mobile || col.stickyOnMobile !== false) && col.stickyPosition === 'left') {
      leftOffsets[col.id] = leftAccum;
      leftAccum += getConfiguredWidth(col);
    }
  });

  const rightOffsets: Record<string, number> = {};
  let rightAccum = 0;

  visibleCols.reverse().forEach((col) => {
    if (col.sticky && (!mobile || col.stickyOnMobile !== false) && col.stickyPosition === 'right') {
      rightOffsets[col.id] = rightAccum;
      rightAccum += getConfiguredWidth(col);
    }
  });

  return { left: leftOffsets, right: rightOffsets };
};

export const useStickyColumns = ({
  columns,
  columnVisibility,
  headerRefs,
  paginatedData,
  isLoading,
  tableUniqId,
}: UseStickyColumnsProps) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [stickyMap, setStickyMap] = useState<{
    left: Record<string, number>;
    right: Record<string, number>;
  }>(() => computeInitialStickyMap(columns, columnVisibility, isMobile));

  useEffect(() => {
    let frameId: number | undefined;
    const timeoutId = setTimeout(() => {
      const table = document.getElementById(`${tableUniqId}`);
      if (!table) return;
      frameId = requestAnimationFrame(() => {
        frameId = requestAnimationFrame(() => {
          frameId = undefined;
          const leftSticky: { col: IColumn; idx: number }[] = [];
          const rightSticky: { col: IColumn; idx: number }[] = [];

          const totalVisibleColumns = columns.filter((col) => columnVisibility[col.id]);

          const half = Math.ceil(totalVisibleColumns.length / 2);

          totalVisibleColumns.forEach((col, idx) => {
            if (col.sticky && (!isMobile || col.stickyOnMobile !== false)) {
              if (col.stickyPosition === 'left') {
                leftSticky.push({ col, idx });
              } else if (col.stickyPosition === 'right') {
                rightSticky.push({ col, idx });
              } else if (idx < half) {
                leftSticky.push({ col, idx });
              } else {
                rightSticky.push({ col, idx });
              }
            }
          });

          const leftOffsets: Record<string, number> = {};
          let left = 0;
          leftSticky.forEach(({ col }) => {
            const el = table
              .querySelector(`#${tableUniqId}-column-${col.id}`)
              ?.getBoundingClientRect()?.width;

            const width = el ?? getConfiguredWidth(col);
            leftOffsets[col.id as string] = left;
            left += width;
          });

          const rightOffsets: Record<string, number> = {};
          let right = 0;
          [...rightSticky].reverse().forEach(({ col }) => {
            const el = table
              .querySelector(`#${tableUniqId}-column-${col.id}`)
              ?.getBoundingClientRect()?.width;

            const width = el ?? getConfiguredWidth(col);

            rightOffsets[col.id as string] = right;
            right += width;
          });

          setStickyMap({ left: leftOffsets, right: rightOffsets });
        });
      });
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      if (frameId !== undefined) cancelAnimationFrame(frameId);
    };
  }, [columnVisibility, columns, headerRefs, paginatedData, isLoading, isMobile, tableUniqId]);

  /**
   * Memoization Justification:
   * Used in rendering individual cells/headers, preventing style recalculation
   * on every render if stickiness hasn't changed.
   */
  const getStickyStyle = useCallback(
    (col: IColumn, isHeader: boolean = false): React.CSSProperties => {
      const isSticky = col.sticky && (!isMobile || col.stickyOnMobile !== false);
      const base: React.CSSProperties = {
        position: isSticky ? 'sticky' : 'static',
        zIndex: isSticky ? (isHeader ? 999 : 11) : 1,
        ...(!isHeader && !isSticky ? { backgroundColor: 'transparent', boxShadow: 'none' } : {}),
      };

      const colId = col.id as string;
      if (stickyMap.left[colId] !== undefined) {
        return { ...base, left: stickyMap.left[colId] };
      }
      if (stickyMap.right[colId] !== undefined) {
        return { ...base, right: stickyMap.right[colId] };
      }

      return base;
    },
    [isMobile, stickyMap]
  );

  return { stickyMap, getStickyStyle };
};
