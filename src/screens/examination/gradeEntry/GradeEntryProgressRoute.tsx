'use client';

import type { RootState } from 'src/redux/store';
import type { Standards, Organization } from 'src/types/school';

import { useSelector } from 'react-redux';
import { Box, Alert } from '@mui/material';

import GradeEntry from './gradeEntry';
import { ALL_EXAM_MONTHS, buildExamMonthOptions } from '../exam-month-filter';

import type { GradeEntryProgressScope } from './grade-entry-progress-link';

export function GradeEntryProgressRoute({ scope }: { scope: GradeEntryProgressScope }) {
  const { currentMedium, currentYear } = useSelector((state: RootState) => state.globalState);

  if (!currentYear?.id || !currentMedium?.id) {
    return <Alert severity="info">Select an academic year and medium to open the linked Marks Entry selection.</Alert>;
  }

  const standards: Standards[] = currentMedium.educationMediumStages?.flatMap(
    (stage: Organization) => stage.standards ?? []
  ) ?? [];
  const activeClass = standards.find((standard) => standard.id === scope.classId);
  const activeDivision = activeClass?.divisions?.some(({ id }) => id === scope.divisionId);
  const monthInYear = buildExamMonthOptions(currentYear, scope.month === ALL_EXAM_MONTHS)
    .some(({ value }) => value === scope.month);
  const hasScope = currentYear.id === scope.academicYearId && currentMedium.id === scope.academicMediumId
    && activeClass && activeDivision && monthInYear;

  if (!hasScope) {
    return (
      <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
        <Alert severity="warning" sx={{ mb: 1 }}>
          This Marks Entry link is outside your current academic selection. Check the academic year and medium or use the filters below.
        </Alert>
        <Box sx={{ minHeight: 0, flex: 1 }}><GradeEntry /></Box>
      </Box>
    );
  }

  return <GradeEntry key={JSON.stringify(scope)} progressScope={scope} />;
}
