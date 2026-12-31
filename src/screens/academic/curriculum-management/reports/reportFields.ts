import { CurriculumReportTitle } from 'src/enums/curriuculum-reports';

/**
 * Fields to render for each report type.
 * Only fields listed here will be visible.
 */
export const CurriculumReportFieldsMap: Record<number, string[]> = {
  [CurriculumReportTitle.ChapterProgressReport]: [
    'organization',
    'classes',
    'divisions',
    'subjects',
    'chapters',
  ],
  [CurriculumReportTitle.SubjectWiseChapterCoverage]: [
    'organization',
    'classes',
    'divisions',
    'subjects',
  ],
  [CurriculumReportTitle.ChapterDescriptionSummary]: [
    'organization',
    'classes',
    'divisions',
    'subjects',
    'chapters',
  ],
  [CurriculumReportTitle.TimelineReport]: ['organization', 'classes', 'divisions', 'subjects'],
  [CurriculumReportTitle.ClassWiseChapterAssignmentReport]: [
    'organization',
    'classes',
    'divisions',
    'subjects',
  ],
  [CurriculumReportTitle.CurriculumCompletionReport]: [
    'organization',
    'classes',
    'divisions',
    'subjects',
  ],
  [CurriculumReportTitle.ChapterRevisionAndRevisitTracker]: [
    'organization',
    'classes',
    'divisions',
    'subjects',
    'chapters',
  ],
};

/**
 * Fields that must have a value before the form can be submitted.
 * All other visible fields are optional.
 */
export const CurriculumReportRequiredFieldsMap: Record<number, string[]> = {
  // All four filters required
  [CurriculumReportTitle.ChapterProgressReport]: [
    'organization',
    'classes',
    'divisions',
    'subjects',
  ],
  [CurriculumReportTitle.SubjectWiseChapterCoverage]: [
    'organization',
    'classes',
    'divisions',
    'subjects',
  ],
  [CurriculumReportTitle.ChapterDescriptionSummary]: [
    'organization',
    'classes',
    'divisions',
    'subjects',
  ],
  // Only org + classes required; division & subject are optional
  [CurriculumReportTitle.TimelineReport]: ['organization', 'classes'],
  // Org + classes + subject required; division optional
  [CurriculumReportTitle.ClassWiseChapterAssignmentReport]: ['organization', 'classes', 'subjects'],
  // Only org required; everything else optional
  [CurriculumReportTitle.CurriculumCompletionReport]: ['organization'],
  // Org + classes required; division, subject, chapter optional
  [CurriculumReportTitle.ChapterRevisionAndRevisitTracker]: ['organization', 'classes'],
};
