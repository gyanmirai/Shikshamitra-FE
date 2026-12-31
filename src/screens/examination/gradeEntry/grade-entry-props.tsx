import type { GradeEntryProgressScope } from './grade-entry-progress-link';

export type GradeEntryProps = {
  searchParams?: { subject?: string; assignmentType?: string; examId?: string };
  progressScope?: GradeEntryProgressScope;
};
