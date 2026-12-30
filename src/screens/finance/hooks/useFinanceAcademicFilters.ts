import type { RootState } from 'src/redux/store';
import type { Board, Medium } from 'src/types/school';
import type {
  FinanceScopeOption,
  FinanceWorkContext,
} from 'src/redux/finance/financeWorkContextApi';

import { useSelector } from 'react-redux';
import { yearApi } from 'src/redux/year/yearApi';
import { boardApi } from 'src/redux/board/boardApi';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useGetClassByMediumQuery } from 'src/redux/class/classApi';
import { useRef, useMemo, useState, useEffect, useCallback } from 'react';
import { useGetFinanceWorkContextQuery } from 'src/redux/finance/financeWorkContextApi';

export const ALL_CLASS_OPTION = { id: 'All Classes', name: 'All Classes' };
export const ALL_DIVISION_OPTION = { id: 'All Divisions', name: 'All Divisions' };
const EMPTY_SCOPE_OPTIONS: FinanceScopeOption[] = [];
const selectAcademicYears = yearApi.endpoints.getYear.select(undefined);
const selectAcademicBoards = boardApi.endpoints.getBoards.select(undefined);

export interface FinanceAcademicFilterPayload {
  academicYearId: string;
  boardId: string;
  educationMediumId: string;
  standardId?: string;
  divisionId?: string;
}

export interface UseFinanceAcademicFiltersResult {
  academicYearId?: string;
  canViewAllTenant: boolean;
  scopeOptions: FinanceScopeOption[];
  requestCapabilities: FinanceWorkContext['requestCapabilities'] | null;
  scopeLabel: string;
  academicOptionsLoading: boolean;
  contextLoading: boolean;
  contextError: boolean;
  boards: Board[];
  mediums: Medium[];
  classes: any[];
  divisions: any[];
  selectedBoard: string;
  selectedMedium: string;
  selectedStandardId: string;
  selectedDivisionId: string;
  isReady: boolean;
  classOptions: Array<{ id: string; name: string }>;
  divisionOptions: Array<{ id: string; name: string }>;
  isDivisionDisabled: boolean;
  filterPayload: FinanceAcademicFilterPayload | null;
  setSelectedBoard: (boardId: string) => void;
  setSelectedMedium: (mediumId: string) => void;
  setSelectedStandardId: (standardId: string) => void;
  setSelectedDivisionId: (divisionId: string) => void;
  classesLoading: boolean;
}

export function useFinanceAcademicFilters({
  enabled = true,
  includeWorkContext = true,
  reuseAcademicHierarchy = false,
  initialScope,
}: {
  enabled?: boolean;
  includeWorkContext?: boolean;
  reuseAcademicHierarchy?: boolean;
  initialScope?: { boardId: string; mediumId: string; classId?: string; divisionId?: string };
} = {}): UseFinanceAcademicFiltersResult {
  const { currentYear } = useSelector((state: RootState) => state.globalState);
  const hierarchyLoading = useSelector(
    (state: RootState) =>
      !state.globalState.currentYear?.boards?.length &&
      (selectAcademicYears(state).isLoading || selectAcademicBoards(state).isLoading)
  );
  const {
    currentData: workContext,
    isLoading: contextLoading,
    isFetching: contextFetching,
    isError: contextError,
  } = useGetFinanceWorkContextQuery(
    { academicYearId: currentYear?.id ?? '' },
    { skip: !enabled || !currentYear?.id || !includeWorkContext }
  );
  const currentWorkContext =
    !contextError && workContext?.academicYearId === currentYear?.id ? workContext : null;
  const canViewAllTenant = currentWorkContext?.canViewAllTenant === true;
  const scopeOptions = currentWorkContext?.scopeOptions ?? EMPTY_SCOPE_OPTIONS;
  const restrictToScope = includeWorkContext && !canViewAllTenant;

  const [selectedBoard, setSelectedBoardState] = useState('');
  const [selectedMedium, setSelectedMediumState] = useState('');
  const [requestedStandardId, setSelectedStandardIdState] = useState(ALL_CLASS_OPTION.id);
  const [requestedDivisionId, setSelectedDivisionIdState] = useState(ALL_DIVISION_OPTION.id);
  const initializedYearId = useRef<string | null>(null);

  const boards = useMemo<Board[]>(() => {
    const yearBoards: Board[] = currentYear?.boards ?? [];
    if (!restrictToScope) return yearBoards;
    return yearBoards
      .map((board) => ({
        ...board,
        educationMediums: (board.educationMediums ?? []).filter((medium) =>
          scopeOptions.some((scope) => scope.boardId === board.id && scope.mediumId === medium.id)
        ),
      }))
      .filter((board) => board.educationMediums.length > 0);
  }, [currentYear?.boards, restrictToScope, scopeOptions]);

  const mediumScope = useMemo(
    () =>
      scopeOptions.filter(
        (scope) => scope.boardId === selectedBoard && scope.mediumId === selectedMedium
      ),
    [scopeOptions, selectedBoard, selectedMedium]
  );
  const selectedStandardId =
    !restrictToScope || mediumScope.some((scope) => scope.standardId === requestedStandardId)
      ? requestedStandardId
      : ALL_CLASS_OPTION.id;
  const selectedDivisionId =
    !restrictToScope ||
    mediumScope.some(
      (scope) => scope.standardId === selectedStandardId && scope.divisionId === requestedDivisionId
    )
      ? requestedDivisionId
      : ALL_DIVISION_OPTION.id;

  const mediums = useMemo<Medium[]>(() => {
    if (!selectedBoard) return [];
    const board = boards.find((b) => b.id === selectedBoard);
    return (board as Board)?.educationMediums ?? [];
  }, [boards, selectedBoard]);

  const isReady = Boolean(
    enabled &&
    currentYear?.id &&
    initializedYearId.current === currentYear.id &&
    boards.some(
      (board) =>
        board.id === selectedBoard &&
        board.educationMediums?.some((medium) => medium.id === selectedMedium)
    )
  );
  const academicOptionsLoading = Boolean(hierarchyLoading || contextLoading || contextFetching);
  const initializingScope =
    initializedYearId.current !== currentYear?.id && Boolean(boards[0]?.educationMediums?.length);

  // The board response already includes server-scoped standards and divisions, in academic order.
  // Reuse that projection for adjustment filters, which only need their identifiers and labels.
  const hierarchyBoards = useSelector((state: RootState) =>
    reuseAcademicHierarchy
      ? (selectAcademicBoards(state).data?.items as Board[] | undefined)
      : undefined
  );
  const hierarchyClasses = useMemo(() => {
    if (!isReady || !hierarchyBoards) return undefined;
    const medium = hierarchyBoards
      .find((board) => board.id === selectedBoard && board.academicYearId === currentYear?.id)
      ?.educationMediums?.find((item) => item.id === selectedMedium);
    const stages = medium?.educationMediumStages;
    if (
      !Array.isArray(stages) ||
      !stages.every((stage) =>
        Array.isArray(stage.standards) &&
        stage.standards.every((standard) => Array.isArray(standard.divisions))
      )
    ) return undefined;
    return stages.flatMap((stage) => stage.standards);
  }, [isReady, hierarchyBoards, selectedBoard, selectedMedium, currentYear?.id]);

  // Subscribe by medium so class/division changes and table remounts reuse the
  // same reference data. currentData excludes options belonging to a previous medium.
  const { currentData: mediumClasses, isFetching: classesFetching } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetClassByMediumQuery,
    params: selectedMedium,
    options: { skip: !isReady || hierarchyClasses !== undefined, refetchOnMountOrArgChange: false },
  });
  const classes = useMemo(() => {
    const available = hierarchyClasses ?? mediumClasses ?? [];
    if (!restrictToScope) return available;
    return available
      .filter((standard: { id: string }) =>
        mediumScope.some((scope) => scope.standardId === standard.id)
      )
      .map((standard: { id: string; divisions?: { id: string }[] }) => ({
        ...standard,
        divisions: (standard.divisions ?? []).filter((division) =>
          mediumScope.some(
            (scope) => scope.standardId === standard.id && scope.divisionId === division.id
          )
        ),
      }));
  }, [hierarchyClasses, mediumClasses, mediumScope, restrictToScope]);

  const divisions = useMemo(() => {
    if (!selectedStandardId || selectedStandardId === 'All Classes') return [];
    return classes.find((cls: { id: string }) => cls.id === selectedStandardId)?.divisions ?? [];
  }, [classes, selectedStandardId]);

  const isDivisionDisabled = !selectedStandardId || selectedStandardId === 'All Classes';

  const classOptions = useMemo(() => [ALL_CLASS_OPTION, ...(classes ?? [])], [classes]);

  const divisionOptions = useMemo(() => {
    if (isDivisionDisabled) return [ALL_DIVISION_OPTION];
    return [ALL_DIVISION_OPTION, ...divisions];
  }, [divisions, isDivisionDisabled]);

  const resetClassAndDivision = useCallback(() => {
    setSelectedStandardIdState('All Classes');
    setSelectedDivisionIdState('All Divisions');
  }, []);

  const setSelectedBoard = useCallback(
    (boardId: string) => {
      setSelectedBoardState(boardId);
      const board = boards.find((b) => b.id === boardId);
      const firstMedium = board?.educationMediums?.[0]?.id ?? '';
      setSelectedMediumState(firstMedium);
      resetClassAndDivision();
    },
    [boards, resetClassAndDivision]
  );

  const setSelectedMedium = useCallback(
    (mediumId: string) => {
      setSelectedMediumState(mediumId);
      resetClassAndDivision();
    },
    [resetClassAndDivision]
  );

  const setSelectedStandardId = useCallback((standardId: string) => {
    setSelectedStandardIdState(standardId);
    setSelectedDivisionIdState('All Divisions');
  }, []);

  const setSelectedDivisionId = useCallback((divisionId: string) => {
    setSelectedDivisionIdState(divisionId);
  }, []);

  useEffect(() => {
    if (!enabled || !currentYear?.id || !boards.length) return;
    const yearChanged = initializedYearId.current !== currentYear.id;
    initializedYearId.current = currentYear.id;
    const board = boards.find((item) => item.id === selectedBoard);

    if (yearChanged || !board) {
      const requestedBoard = boards.find((item) => item.id === initialScope?.boardId);
      const requestedMedium = requestedBoard?.educationMediums?.find(
        (medium) => medium.id === initialScope?.mediumId
      );
      const firstBoard = requestedMedium && requestedBoard ? requestedBoard : boards[0];
      setSelectedBoardState(firstBoard.id);
      setSelectedMediumState(requestedMedium?.id ?? firstBoard.educationMediums?.[0]?.id ?? '');
      setSelectedStandardIdState(
        requestedMedium ? (initialScope?.classId ?? ALL_CLASS_OPTION.id) : ALL_CLASS_OPTION.id
      );
      setSelectedDivisionIdState(
        requestedMedium && initialScope?.classId ? (initialScope.divisionId ?? ALL_DIVISION_OPTION.id) : ALL_DIVISION_OPTION.id
      );
    } else if (!board.educationMediums?.some((medium) => medium.id === selectedMedium)) {
      setSelectedMediumState(board.educationMediums?.[0]?.id ?? '');
      resetClassAndDivision();
    }
  }, [enabled, currentYear?.id, boards, selectedBoard, selectedMedium, initialScope, resetClassAndDivision]);

  const filterPayload = useMemo<FinanceAcademicFilterPayload | null>(() => {
    if (!isReady) return null;

    const payload: FinanceAcademicFilterPayload = {
      academicYearId: currentYear!.id,
      boardId: selectedBoard,
      educationMediumId: selectedMedium,
    };

    // Only include standardId if not 'All Classes'
    if (selectedStandardId && selectedStandardId !== 'All Classes') {
      payload.standardId = selectedStandardId;
    }

    // Only include divisionId if not 'All Divisions'
    if (selectedDivisionId && selectedDivisionId !== 'All Divisions') {
      payload.divisionId = selectedDivisionId;
    }

    return payload;
  }, [isReady, currentYear, selectedBoard, selectedMedium, selectedStandardId, selectedDivisionId]);

  return {
    academicYearId: currentYear?.id,
    canViewAllTenant,
    scopeOptions,
    requestCapabilities: currentWorkContext?.requestCapabilities ?? null,
    scopeLabel: currentWorkContext?.scopeLabel ?? '',
    academicOptionsLoading,
    contextLoading: Boolean(contextLoading || contextFetching),
    contextError,
    boards,
    mediums,
    classes: classes ?? [],
    divisions,
    selectedBoard,
    selectedMedium,
    selectedStandardId,
    selectedDivisionId,
    isReady,
    classOptions,
    divisionOptions,
    isDivisionDisabled,
    filterPayload,
    setSelectedBoard,
    setSelectedMedium,
    setSelectedStandardId,
    setSelectedDivisionId,
    classesLoading: Boolean(academicOptionsLoading || initializingScope || classesFetching),
  };
}
