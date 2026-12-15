import type {
  StudentDirectoryOption,
  StudentDirectoryOptions,
} from 'src/redux/student/records/student-records-types';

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
  defaultToFirstPlacement = false,
  allowAllScope = false
): DirectoryAcademicScope {
  const placementIds = (key: 'class' | 'division', firstId?: string) => {
    const saved = params.get(key);
    if (defaultToFirstPlacement) {
      if (saved === UNFILTERED_PLACEMENT) return [];
      if (saved === null && firstId) return [firstId];
    }
    return ids(saved);
  };
  const hierarchyId = (key: 'board' | 'medium', choices: StudentDirectoryOption[]) =>
    choices.find((item) => item.id === params.get(key))?.id ??
    (allowAllScope ? '' : (choices[0]?.id ?? ''));
  const board = hierarchyId('board', options?.boards ?? []);
  const mediums =
    options?.mediums.filter((item) => (allowAllScope && !board) || item.parentId === board) ?? [];
  const medium = hierarchyId('medium', mediums);
  const standards =
    options?.standards.filter(
      (item) =>
        item.parentId === medium ||
        (allowAllScope && !medium && mediums.some((choice) => choice.id === item.parentId))
    ) ?? [];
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
    ready: Boolean(options && (allowAllScope || (board && medium)) && validRequestedScope),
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
