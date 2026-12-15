import { academicPaths } from 'src/constants/academic-menu';

import { RelatedRecordsRow } from '../../components/RelatedRecordsRow';
import { RelatedRecordsCard } from '../../components/RelatedRecordsCard';

import type { SubjectDependencyCounts } from '../subjectUsage.types';

interface SubjectRelatedRecordsProps {
  allocationLabels: string[];
  electiveGroupLabels: string[];
  counts: SubjectDependencyCounts;
  isInUse: boolean;
  onNavigate: (path: string) => void;
}

const dependencyLinks = [
  {
    label: 'Class allocations',
    key: 'allocations',
    path: academicPaths.curriculum.subjectsAssignment,
  },
  { label: 'Syllabus', key: 'chapters', path: academicPaths.curriculum.chaptersManagement },
  { label: 'Timetable', key: 'timetablePeriods', path: academicPaths.timetable.management },
  { label: 'Examinations', key: 'examinations', path: academicPaths.examination.schedule },
  { label: 'Lesson plans', key: 'lessonPlans', path: academicPaths.curriculum.lessonPlan },
] as const;

export function SubjectRelatedRecords({
  allocationLabels,
  electiveGroupLabels,
  counts,
  isInUse,
  onNavigate,
}: SubjectRelatedRecordsProps) {
  const actions = isInUse ? dependencyLinks.filter(({ key }) => counts[key] > 0) : [];

  if (!allocationLabels.length && !electiveGroupLabels.length && !actions.length) return null;

  return (
    <RelatedRecordsCard
      helpText="View the classes and elective groups linked to this subject and open the related modules."
      shortcuts={actions}
      onNavigate={onNavigate}
    >
      {allocationLabels.length > 0 && (
        <RelatedRecordsRow title="Allocated Classes" labels={allocationLabels} />
      )}
      {electiveGroupLabels.length > 0 && (
        <RelatedRecordsRow title="Elective Groups" labels={electiveGroupLabels} />
      )}
    </RelatedRecordsCard>
  );
}
