import type { ReactNode } from 'react';
import type { Board, Medium, AcademicYear } from 'src/types/school';

import { Provider } from 'react-redux';
import { it, expect, describe } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { renderHook } from '@testing-library/react';
import { beginSessionRecovery, resetSessionRecovery } from 'src/redux/auth/session-recovery';
import globalStateReducer, {
  setCurrentYear,
  setCurrentBoard,
  setCurrentMedium,
} from 'src/redux/globalState/globalSlice';

import { useAcademicSelection } from './use-academic-selection';

import type { useAcademicOptions } from './use-academic-options';

const auditFields = {
  creationTime: '2026-04-01T00:00:00Z',
  creatorId: 'user-1',
  lastModificationTime: '2026-04-01T00:00:00Z',
  lastModifierId: 'user-1',
};
const medium: Medium = {
  ...auditFields,
  id: 'medium-1',
  name: 'English',
  educationBoardId: 'board-1',
  educationMediumStages: [],
};
const board: Board = {
  ...auditFields,
  id: 'board-1',
  type: 1,
  name: 'CBSE',
  academicYearId: 'year-1',
  educationMediums: [medium],
};
const year = {
  ...auditFields,
  id: 'year-1',
  name: '2026-2027',
  startDate: '2026-04-01',
  endDate: '2027-03-31',
  boards: [board],
} satisfies AcademicYear & { boards: Board[] };

function createAcademicOptions(academicYear = year, academicMedium = medium) {
  return {
    accessToken: undefined,
    recoveryOwner: undefined,
    scopeResolved: false,
    years: { items: [academicYear] },
    boardData: { items: [board] },
    isLoading: false,
    usesYearScopeOnly: false,
    isStudentModule: false,
    isCommunicationModule: true,
    isTransportModule: false,
    isAttendance: false,
    attendanceYearMessage: undefined,
    isYearOnly: true,
    scopedYears: [academicYear],
    options: [
      {
        label: '2026-2027 / CBSE / English',
        value: 'year-1-board-1-medium-1',
        academicYear,
        board,
        medium: academicMedium,
      },
    ],
    yearOptions: [],
  } satisfies ReturnType<typeof useAcademicOptions>;
}

function setup(withBoardAndMedium: boolean) {
  const store = configureStore({ reducer: { globalState: globalStateReducer } });
  store.dispatch(setCurrentYear(structuredClone(year)));
  if (withBoardAndMedium) {
    store.dispatch(setCurrentBoard(structuredClone(board)));
    store.dispatch(setCurrentMedium(structuredClone(medium)));
  }
  const initialSelection = store.getState().globalState;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );
  const hook = renderHook(useAcademicSelection, {
    wrapper,
    initialProps: createAcademicOptions() as ReturnType<typeof useAcademicOptions>,
  });
  return { store, initialSelection, ...hook };
}

describe('academic selection normalization on year-only routes', () => {
  it('keeps the previous board on HR entry but clears a year removed from scope', () => {
    const { store, rerender } = setup(true);
    const picker = { ...createAcademicOptions(), usesYearScopeOnly: true, boardData: undefined, options: [] };
    rerender(picker);
    expect(store.getState().globalState.currentMedium).toEqual(medium);
    rerender({ ...picker, scopedYears: [] });
    expect(store.getState().globalState.currentYear).toEqual({});
    expect(store.getState().globalState.currentBoard).toEqual({});
    expect(store.getState().globalState.currentMedium).toEqual({});
  });

  it.each([
    { withBoardAndMedium: false, selection: 'year only' },
    { withBoardAndMedium: true, selection: 'year, board and medium' },
  ])('keeps an equivalent saved $selection stable across refreshes', ({ withBoardAndMedium }) => {
    const { store, initialSelection, rerender } = setup(withBoardAndMedium);
    expect(store.getState().globalState).toBe(initialSelection);

    rerender(structuredClone(createAcademicOptions()));
    expect(store.getState().globalState).toBe(initialSelection);
  });

  it('updates changed year dates and medium data even when their IDs match', () => {
    const { store, rerender } = setup(true);
    const updatedYear = { ...year, endDate: '2027-04-02' };
    const updatedMedium = { ...medium, name: 'English Medium' };

    rerender(createAcademicOptions(updatedYear, updatedMedium));

    expect(store.getState().globalState.currentYear).toEqual(updatedYear);
    expect(store.getState().globalState.currentMedium).toEqual(updatedMedium);
  });
});

it('restores a previously selected syllabus medium only from the newly verified options', () => {
  const owner = { sub: 'user-1', tenantid: 'school-1' };
  const previousMedium = { ...medium, id: 'medium-2', name: 'Gujarati' };
  window.history.replaceState({}, '', '/academic/courseSubjects');
  window.sessionStorage.clear();
  resetSessionRecovery();
  beginSessionRecovery(owner, { currentYear: year, currentBoard: board, currentMedium: previousMedium });
  resetSessionRecovery();
  const store = configureStore({ reducer: { globalState: globalStateReducer } });
  const first = createAcademicOptions();
  const data = {
    ...first,
    accessToken: 'token',
    recoveryOwner: owner,
    scopeResolved: true,
    isYearOnly: false,
    isCommunicationModule: false,
    options: [...first.options, { ...first.options[0], value: 'year-1-board-1-medium-2', medium: previousMedium }],
  };
  const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
  try {
    renderHook(useAcademicSelection, { wrapper, initialProps: data });
    expect(store.getState().globalState.currentMedium).toMatchObject({ id: 'medium-2' });
  } finally {
    resetSessionRecovery();
    window.sessionStorage.clear();
    window.history.replaceState({}, '', '/');
  }
});
