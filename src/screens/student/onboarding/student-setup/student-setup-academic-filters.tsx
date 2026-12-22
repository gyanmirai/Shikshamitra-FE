import type { ReactNode } from 'react';
import type { StudentOnboardingFilterOptions } from 'src/redux/student/onboarding/student-onboarding-types';

import { Box, Paper } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { readAcademicFilterIds } from 'src/utils/student-academic-filter-query';

import { studentAcademicFilterRowSx } from '../../student-academic-filter-layout';

export const ALL_DIVISIONS = '__all__';
export const UNASSIGNED_DIVISION = '__unassigned__';

export function resolveStudentSetupAcademicScope(
  options: StudentOnboardingFilterOptions | undefined,
  params: Pick<URLSearchParams, 'get'>,
  showUnassigned: boolean,
  allowAllClassesAndDivisions: boolean
) {
  const pick = (items: { id: string }[], key: string, defaultToFirst = true) => {
    const ids = readAcademicFilterIds(params.get(key));
    const selected = ids.length === 1 ? items.find((item) => item.id === ids[0]) : undefined;
    return selected?.id ?? (defaultToFirst ? items[0]?.id : undefined) ?? '';
  };
  const board = pick(options?.boards ?? [], 'board');
  const medium = pick(
    options?.mediums.filter(({ parentId }) => parentId === board) ?? [],
    'medium'
  );
  const standard = pick(
    options?.standards.filter(({ parentId }) => parentId === medium) ?? [],
    'class',
    !allowAllClassesAndDivisions
  );
  const divisions = options?.divisions.filter(({ parentId }) => parentId === standard) ?? [];
  const selectedDivision = params.get('division');
  const division =
    standard && showUnassigned && selectedDivision === UNASSIGNED_DIVISION
      ? UNASSIGNED_DIVISION
      : pick(divisions, 'division', !allowAllClassesAndDivisions) ||
        (!allowAllClassesAndDivisions && standard && showUnassigned ? UNASSIGNED_DIVISION : '');
  return { board, medium, class: standard, division };
}

export function StudentSetupFilters({
  options,
  allowAllScope = false,
  taskFilters = false,
  showAllClasses = !taskFilters,
  showUnassigned = false,
  isLoading = false,
  disabled = false,
  selectedBoardId,
  selectedMediumId,
  selectedStandardId,
  selectedDivisionId,
  onBoardChange,
  onMediumChange,
  onStandardChange,
  onDivisionChange,
  actions,
}: {
  options?: StudentOnboardingFilterOptions;
  allowAllScope?: boolean;
  taskFilters?: boolean;
  showAllClasses?: boolean;
  showUnassigned?: boolean;
  isLoading?: boolean;
  disabled?: boolean;
  selectedBoardId: string;
  selectedMediumId: string;
  selectedStandardId: string;
  selectedDivisionId: string;
  onBoardChange: (value: string) => void;
  onMediumChange: (value: string) => void;
  onStandardChange: (value: string) => void;
  onDivisionChange: (value: string) => void;
  actions?: ReactNode;
}) {
  const mediums = (options?.mediums ?? []).filter(
    (item) => !selectedBoardId || item.parentId === selectedBoardId
  );
  const standards = (options?.standards ?? []).filter((item) =>
    selectedMediumId
      ? item.parentId === selectedMediumId
      : mediums.some((medium) => medium.id === item.parentId)
  );
  const classIds = readAcademicFilterIds(selectedStandardId);
  const selectedClass =
    classIds.length === 1 ? standards.find((standard) => standard.id === classIds[0]) : undefined;
  const divisions = selectedClass
    ? (options?.divisions ?? []).filter((division) => division.parentId === selectedClass.id)
    : [];
  const divisionIds = selectedClass
    ? readAcademicFilterIds(selectedDivisionId).filter((id) =>
        divisions.some((division) => division.id === id)
      )
    : [];
  const classValue = classIds.join(',') || (showAllClasses ? ALL_DIVISIONS : '');
  const divisionValue =
    selectedClass && showUnassigned && selectedDivisionId === UNASSIGNED_DIVISION
      ? UNASSIGNED_DIVISION
      : taskFilters
        ? divisionIds.length === 1
          ? divisionIds[0]
          : ''
        : divisionIds.join(',') || ALL_DIVISIONS;
  // Older worklist links can still carry multiple IDs. Keep their scope until staff replaces it.
  const classOptions = [
    ...(showAllClasses ? [{ id: ALL_DIVISIONS, name: 'All Classes' }] : []),
    ...(!taskFilters && classIds.length > 1 ? [{ id: classValue, name: 'Multiple Classes' }] : []),
    ...standards,
  ];
  const divisionOptions = [
    ...(!taskFilters ? [{ id: ALL_DIVISIONS, name: 'All Divisions' }] : []),
    ...(showUnassigned && selectedClass ? [{ id: UNASSIGNED_DIVISION, name: 'Unassigned' }] : []),
    ...(!taskFilters && divisionIds.length > 1
      ? [{ id: divisionValue, name: 'Multiple Divisions' }]
      : []),
    ...divisions,
  ];

  return (
    <Paper
      variant="outlined"
      data-testid="student-setup-academic-filters"
      sx={{ p: 1, flexShrink: 0, borderRadius: 2 }}
    >
      <Box sx={studentAcademicFilterRowSx}>
        <CustomSelect
          fullWidth
          options={
            allowAllScope
              ? [{ id: '', name: 'All boards' }, ...(options?.boards ?? [])]
              : (options?.boards ?? [])
          }
          label="Board"
          value={selectedBoardId}
          isLoading={isLoading}
          disabled={disabled}
          onChange={(value) => onBoardChange(String(value))}
          labelKey="name"
          valueKey="id"
        />
        <CustomSelect
          fullWidth
          options={allowAllScope ? [{ id: '', name: 'All mediums' }, ...mediums] : mediums}
          label="Medium"
          value={selectedMediumId}
          onChange={(value) => onMediumChange(String(value))}
          labelKey="name"
          valueKey="id"
          isLoading={isLoading}
          disabled={disabled || (!allowAllScope && !selectedBoardId)}
        />
        <CustomSelect
          fullWidth
          options={classOptions}
          label="Class"
          value={classValue}
          onChange={(value) => onStandardChange(value === ALL_DIVISIONS ? '' : String(value))}
          labelKey="name"
          valueKey="id"
          isLoading={isLoading}
          disabled={disabled || (!allowAllScope && !selectedMediumId)}
        />
        <CustomSelect
          fullWidth
          options={divisionOptions}
          label="Division"
          value={divisionValue}
          onChange={(value) => onDivisionChange(String(value))}
          labelKey="name"
          valueKey="id"
          isLoading={isLoading}
          disabled={disabled || !selectedClass}
        />
        {actions}
      </Box>
    </Paper>
  );
}
