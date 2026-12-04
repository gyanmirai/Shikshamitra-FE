import type { StudentDirectoryOptions } from 'src/redux/student/records/student-records-types';

export type DirectoryAcademicScope = {
  board: string;
  medium: string;
  classes: string[];
  divisions: string[];
  ready: boolean;
};

const ids = (raw: string | null) => [...new Set((raw ?? '').split(',').filter(Boolean))];
export const UNFILTERED_PLACEMENT = 'all';

export function directoryScope(
  params: URLSearchParams,
  options?: StudentDirectoryOptions,
  defaultToFirstPlacement = false
): DirectoryAcademicScope {
  const placementIds = (key: 'class' | 'division', firstId?: string) => {
    const saved = params.get(key);
    if (defaultToFirstPlacement) {
      if (saved === UNFILTERED_PLACEMENT) return [];
      if (saved === null && firstId) return [firstId];
    }
    return ids(saved);
  };
  const board =
    options?.boards.find((item) => item.id === params.get('board'))?.id ??
    options?.boards[0]?.id ??
    '';
  const mediums = options?.mediums.filter((item) => item.parentId === board) ?? [];
  const medium =
    mediums.find((item) => item.id === params.get('medium'))?.id ?? mediums[0]?.id ?? '';
  const standards = options?.standards.filter((item) => item.parentId === medium) ?? [];
  const requestedClasses = placementIds('class', standards[0]?.id);
  const classes = requestedClasses.filter((id) => standards.some((item) => item.id === id));
  const scopedDivisions =
    classes.length === 1
      ? (options?.divisions ?? []).filter((item) => item.parentId === classes[0])
      : [];
  const requestedDivisions = placementIds('division', scopedDivisions[0]?.id);
  const divisions = requestedDivisions.filter((id) =>
    scopedDivisions.some((item) => item.id === id)
  );
  const validRequestedScope =
    (!params.get('board') || params.get('board') === board) &&
    (!params.get('medium') || params.get('medium') === medium) &&
    classes.length <= 1 &&
    divisions.length <= 1 &&
    classes.length === requestedClasses.length &&
    divisions.length === requestedDivisions.length;
  return {
    board,
    medium,
    classes,
    divisions,
    ready: Boolean(board && medium && validRequestedScope),
  };
}

export function directoryBulkScopeReady(scope: DirectoryAcademicScope, population: string) {
  return (
    scope.ready &&
    population === 'Active' &&
    scope.classes.length === 1 &&
    scope.divisions.length === 1
  );
}
