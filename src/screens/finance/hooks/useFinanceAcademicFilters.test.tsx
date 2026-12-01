import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useFinanceAcademicFilters } from './useFinanceAcademicFilters';

const testState = vi.hoisted(() => ({
  tenantWide: false,
  contextYearId: null as string | null,
  extraScope: [] as { boardId: string; mediumId: string; standardId: string; divisionId: string }[],
  currentYear: {
    id: 'year-1',
    boards: [{ id: 'board-1', educationMediums: [{ id: 'medium-1' }] }],
  },
}));
const classQueryCalls = vi.hoisted(() => [] as any[]);

vi.mock('react-redux', () => ({
  useSelector: (selector: (state: unknown) => unknown) =>
    selector({ globalState: { currentYear: testState.currentYear } }),
}));

vi.mock('src/redux/customQueryAndMutation', () => ({
  default: (args: any) => {
    classQueryCalls.push(args);
    return {
      currentData: [
        { id: 'class-1', divisions: [{ id: 'division-1' }, { id: 'division-2' }] },
        { id: 'class-2', divisions: [] },
      ],
      isFetching: false,
    };
  },
}));

vi.mock('src/redux/class/classApi', () => ({ useGetClassByMediumQuery: vi.fn() }));
vi.mock('src/redux/finance/financeWorkContextApi', () => ({
  useGetFinanceWorkContextQuery: vi.fn((_params, _options) => ({
    currentData: {
      academicYearId: testState.contextYearId ?? testState.currentYear.id,
      canViewAllTenant: testState.tenantWide,
      scopeLabel: 'Class 1 A',
      scopeOptions: [
        {
          boardId: 'board-1',
          mediumId: 'medium-1',
          stageId: 'stage-1',
          standardId: 'class-1',
          divisionId: 'division-1',
        },
        ...testState.extraScope,
      ],
      requestCapabilities: { adjustment: { submit: false } },
    },
    isLoading: false,
    isError: false,
  })),
}));

describe('finance academic filters', () => {
  beforeEach(() => {
    testState.tenantWide = false;
    testState.contextYearId = null;
    testState.extraScope = [];
    classQueryCalls.length = 0;
    testState.currentYear = {
      id: 'year-1',
      boards: [{ id: 'board-1', educationMediums: [{ id: 'medium-1' }] }],
    };
  });

  it('exposes tenant-wide access only from the current server context', () => {
    testState.tenantWide = true;
    const { result } = renderHook(() => useFinanceAcademicFilters());
    expect(result.current.canViewAllTenant).toBe(true);
  });

  it('does not infer tenant-wide access for a restricted user', () => {
    const { result } = renderHook(() => useFinanceAcademicFilters());
    expect(result.current.canViewAllTenant).toBe(false);
  });

  it('does not reuse tenant-wide access from another academic year', () => {
    testState.tenantWide = true;
    testState.contextYearId = 'previous-year';
    const { result } = renderHook(() => useFinanceAcademicFilters());
    expect(result.current.canViewAllTenant).toBe(false);
    expect(result.current.scopeOptions).toEqual([]);
    expect(result.current.filterPayload).toBeNull();
    expect(result.current.boards).toEqual([]);
  });

  it('gates class and table queries during an academic-year transition with reused board IDs', () => {
    const { rerender } = renderHook(() => useFinanceAcademicFilters());
    classQueryCalls.length = 0;
    testState.currentYear = {
      id: 'year-2',
      boards: [{ id: 'board-1', educationMediums: [{ id: 'medium-1' }] }],
    };
    rerender();
    expect(classQueryCalls.some((call) => call.options?.skip === true)).toBe(true);
  });

  it('keeps class and division when the same academic year refreshes', () => {
    const { result, rerender } = renderHook(() => useFinanceAcademicFilters());
    act(() => {
      result.current.setSelectedStandardId('class-1');
      result.current.setSelectedDivisionId('division-1');
    });

    testState.currentYear = {
      id: 'year-1',
      boards: [{ id: 'board-1', educationMediums: [{ id: 'medium-1' }] }],
    };
    rerender();

    expect(result.current.selectedStandardId).toBe('class-1');
    expect(result.current.selectedDivisionId).toBe('division-1');
    expect(result.current.filterPayload).toMatchObject({
      standardId: 'class-1',
      divisionId: 'division-1',
    });
  });

  it('skips the finance work context when a screen only needs academic selectors', async () => {
    const { useGetFinanceWorkContextQuery } =
      await import('src/redux/finance/financeWorkContextApi');
    renderHook(() => useFinanceAcademicFilters({ includeWorkContext: false }));
    expect(vi.mocked(useGetFinanceWorkContextQuery)).toHaveBeenCalledWith(
      { academicYearId: 'year-1' },
      { skip: true }
    );
  });

  it('clears class and division when the academic year changes', () => {
    const { result, rerender } = renderHook(() => useFinanceAcademicFilters());
    act(() => {
      result.current.setSelectedStandardId('class-1');
      result.current.setSelectedDivisionId('division-1');
    });

    testState.currentYear = {
      id: 'year-2',
      boards: [{ id: 'board-1', educationMediums: [{ id: 'medium-1' }] }],
    };
    rerender();

    expect(result.current.selectedStandardId).toBe('All Classes');
    expect(result.current.selectedDivisionId).toBe('All Divisions');
  });

  it('clears the division while preserving the selected class when selecting another class', () => {
    testState.extraScope.push({ boardId: 'board-1', mediumId: 'medium-1', standardId: 'class-2', divisionId: 'division-3' });
    const { result } = renderHook(() => useFinanceAcademicFilters());
    act(() => {
      result.current.setSelectedStandardId('class-1');
      result.current.setSelectedDivisionId('division-1');
    });
    act(() => {
      result.current.setSelectedStandardId('class-2');
    });
    expect(result.current.selectedStandardId).toBe('class-2');
    expect(result.current.selectedDivisionId).toBe('All Divisions');
    expect(result.current.filterPayload).toMatchObject({ standardId: 'class-2' });
    expect(result.current.filterPayload).not.toHaveProperty('divisionId');
  });

  it('clears class and division when the medium changes', () => {
    testState.currentYear.boards[0].educationMediums.push({ id: 'medium-2' });
    testState.extraScope.push({ boardId: 'board-1', mediumId: 'medium-2', standardId: 'class-2', divisionId: 'division-3' });
    const { result } = renderHook(() => useFinanceAcademicFilters());
    act(() => {
      result.current.setSelectedStandardId('class-1');
      result.current.setSelectedDivisionId('division-1');
    });
    act(() => {
      result.current.setSelectedMedium('medium-2');
    });
    expect(result.current.selectedStandardId).toBe('All Classes');
    expect(result.current.selectedDivisionId).toBe('All Divisions');
    expect(result.current.filterPayload).toMatchObject({ educationMediumId: 'medium-2' });
    expect(result.current.filterPayload).not.toHaveProperty('standardId');
    expect(result.current.filterPayload).not.toHaveProperty('divisionId');
  });

  it('limits review and creation to the same permitted academic scope', () => {
    testState.currentYear.boards.push({ id: 'board-2', educationMediums: [{ id: 'medium-2' }] });
    const { result } = renderHook(() => useFinanceAcademicFilters());
    expect(result.current.boards.map((board) => board.id)).toEqual(['board-1']);
    expect(result.current.classOptions.map((standard) => standard.id)).toEqual(['All Classes', 'class-1']);
    act(() => result.current.setSelectedStandardId('class-1'));
    expect(result.current.divisionOptions.map((division) => division.id)).toEqual(['All Divisions', 'division-1']);
    act(() => result.current.setSelectedDivisionId('division-2'));
    expect(result.current.filterPayload).not.toHaveProperty('divisionId');
    expect(result.current.scopeOptions).toEqual([
      {
        boardId: 'board-1',
        mediumId: 'medium-1',
        stageId: 'stage-1',
        standardId: 'class-1',
        divisionId: 'division-1',
      },
    ]);
    expect(result.current.requestCapabilities?.adjustment.submit).toBe(false);
  });
});
