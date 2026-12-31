import type {
  FinanceDashboardAcademicClass,
  FinanceDashboardScope,
} from 'src/redux/finance/financeDashboardApi';

import { Grid, Button } from '@mui/material';
import Link from 'next/link';
import { fNumber, fPercent } from 'src/utils/format-number';
import { financePaths } from 'src/constants/finance-menu';
import { DashboardCard } from 'src/components/dashboard-card/dashboard-card';
import { FormSectionCard } from 'src/components/form-section-card';
import { useAssignmentStudentsQuery } from 'src/redux/finance/studentFeeAssignment';
import {
  serializeFinanceTableFilters,
  unassignedFeeStructureFilter,
} from 'src/screens/finance/components/financeTableQuery';

import { percentOf } from '../finance-phase2-model';

const unassignedFilter = serializeFinanceTableFilters([unassignedFeeStructureFilter]);

type AssignmentScopeGroup = { id: string; name: string; scope: FinanceDashboardScope };

function assignmentGroups(classes: FinanceDashboardAcademicClass[], scope: FinanceDashboardScope) {
  const groups = new Map<string, AssignmentScopeGroup>();
  classes.forEach((row) => {
    if (
      (scope.boardId && row.boardId !== scope.boardId) ||
      (scope.mediumId && row.mediumId !== scope.mediumId) ||
      (scope.classId && row.classId !== scope.classId)
    )
      return;
    const group = !scope.boardId
      ? {
          id: row.boardId,
          name: row.boardName ?? row.boardMedium.split(' / ')[0],
          scope: { boardId: row.boardId },
        }
      : !scope.mediumId
        ? {
            id: row.mediumId,
            name: row.mediumName ?? row.boardMedium.split(' / ')[1],
            scope: { boardId: row.boardId, mediumId: row.mediumId },
          }
        : {
            id: row.classId,
            name: row.className,
            scope: {
              boardId: row.boardId,
              mediumId: row.mediumId,
              classId: row.classId,
              divisionId: scope.divisionId,
            },
          };
    groups.set(group.id, group);
  });
  return [...groups.values()].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { numeric: true })
  );
}

function AssignmentGroup({
  group,
  academicYearId,
  scopeKey,
}: {
  group: AssignmentScopeGroup;
  academicYearId: string;
  scopeKey: string;
}) {
  const params = {
    academicYearId,
    scopeKey,
    boardId: group.scope.boardId,
    educationMediumId: group.scope.mediumId,
    standardId: group.scope.classId,
    divisionId: group.scope.divisionId,
    skipCount: 0,
    maxResultCount: 1,
  };
  const eligible = useAssignmentStudentsQuery(params);
  const missing = useAssignmentStudentsQuery({ ...params, filters: unassignedFilter });
  const eligibleCount = eligible.isError ? undefined : eligible.currentData?.totalCount;
  const missingCount = missing.isError ? undefined : missing.currentData?.totalCount;
  const assigned =
    eligibleCount == null || missingCount == null
      ? null
      : Math.max(0, eligibleCount - missingCount);
  const coverage = percentOf(assigned, eligibleCount);

  return (
    <DashboardCard
      title={group.name}
      value={coverage == null ? '—' : fPercent(coverage)}
      description={
        assigned == null || missingCount == null
          ? 'Coverage unavailable'
          : `${fNumber(assigned)} assigned · ${fNumber(missingCount)} missing`
      }
      icon="mdi:account-cog-outline"
      titleInfo="Students with a fee structure assigned as a percentage of eligible students in this academic group."
      density="overview"
      showDetailIcons={false}
      color="text.secondary"
      bgColor="background.neutral"
      href={financePaths.fees.structureAssign}
    />
  );
}

export function FinanceAssignmentCoverage({
  classes,
  scope,
  academicYearId,
  scopeKey,
}: {
  classes: FinanceDashboardAcademicClass[];
  scope: FinanceDashboardScope;
  academicYearId: string;
  scopeKey: string;
}) {
  const groups = assignmentGroups(classes, scope);
  return (
    <FormSectionCard
      title="Academic Structure Assignment"
      icon="mdi:account-group-outline"
      descriptionTooltip="Assignment readiness by selected board, medium or class."
      action={
        <Button
          component={Link}
          href={`${financePaths.fees.structureAssign}?status=unassigned`}
          size="small"
          color="inherit"
        >
          Missing students
        </Button>
      }
    >
      <Grid container spacing={1.5}>
        {groups.slice(0, 6).map((group) => (
          <Grid key={group.id} size={{ xs: 12, sm: 6, lg: 4 }}>
            <AssignmentGroup group={group} academicYearId={academicYearId} scopeKey={scopeKey} />
          </Grid>
        ))}
      </Grid>
      {groups.length > 6 && (
        <Button
          component={Link}
          href={financePaths.fees.structureAssign}
          size="small"
          color="inherit"
        >
          View all academic groups
        </Button>
      )}
    </FormSectionCard>
  );
}
