import type { Standards, AcademicYear, Organization } from 'src/types/school';

import { Box, Paper } from '@mui/material';
import CustomSelect from 'src/components/custom-select';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useStudentAcademicScope } from 'src/hooks/use-student-academic-scope';

import { studentAcademicFilterRowSx } from '../../student-academic-filter-layout';

export function useAttendanceContext(
  academicYearOverride?: AcademicYear | null,
  options?: Parameters<typeof useStudentAcademicScope>[1]
) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const scope = useStudentAcademicScope(academicYearOverride, options);
  const { currentYear, currentMedium } = scope;
  const standards: Standards[] =
    currentMedium?.educationMediumStages?.flatMap((stage: Organization) => stage.standards) ?? [];
  const requestedClass = params.get('class') ?? '';
  const standard = standards.find((item) => item.id === requestedClass);
  const divisions = standard?.divisions ?? [];
  const requestedDivision = params.get('division') ?? '';
  const update = (values: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(values).forEach(([key, value]) =>
      value ? next.set(key, value) : next.delete(key)
    );
    router.push(`${pathname}?${next.toString()}`);
  };
  return {
    params,
    update,
    currentYear,
    currentMedium,
    boards: scope.boards,
    mediums: scope.mediums,
    currentBoard: scope.currentBoard,
    isScopeLoading: scope.isLoading,
    isScopeError: scope.isError,
    standards,
    divisions,
    standardId: standard ? requestedClass : '',
    divisionId: divisions.some((item) => item.id === requestedDivision) ? requestedDivision : '',
  };
}

export function AttendanceClassFilters({
  context,
  requireClass = false,
}: {
  context: ReturnType<typeof useAttendanceContext>;
  requireClass?: boolean;
}) {
  return (
    <Paper variant="outlined" sx={{ p: 1 }}>
      <Box sx={studentAcademicFilterRowSx}>
        <CustomSelect
          fullWidth
          size="small"
          label="Board"
          value={context.currentBoard?.id ?? ''}
          options={context.boards.map((item) => ({ value: item.id, label: item.name }))}
          onChange={(value) =>
            context.update({
              board: String(value),
              medium: undefined,
              class: undefined,
              division: undefined,
              student: undefined,
              page: undefined,
            })
          }
        />
        <CustomSelect
          fullWidth
          size="small"
          label="Medium"
          value={context.currentMedium?.id ?? ''}
          options={context.mediums.map((item) => ({ value: item.id, label: item.name }))}
          onChange={(value) =>
            context.update({
              medium: String(value),
              class: undefined,
              division: undefined,
              student: undefined,
              page: undefined,
            })
          }
        />
        <CustomSelect
          fullWidth
          size="small"
          label="Class"
          value={context.standardId}
          options={[
            { value: '', label: requireClass ? 'Select class' : 'All classes' },
            ...context.standards.map((item) => ({ value: item.id, label: item.name })),
          ]}
          onChange={(value) =>
            context.update({
              class: String(value),
              division: undefined,
              student: undefined,
              page: undefined,
              leavePage: undefined,
            })
          }
        />
        <CustomSelect
          fullWidth
          size="small"
          label="Division"
          value={context.divisionId}
          disabled={!context.standardId}
          options={[
            { value: '', label: requireClass ? 'Select division' : 'All divisions' },
            ...context.divisions.map((item) => ({ value: item.id, label: item.name })),
          ]}
          onChange={(value) =>
            context.update({ division: String(value), student: undefined, page: undefined })
          }
        />
      </Box>
    </Paper>
  );
}
