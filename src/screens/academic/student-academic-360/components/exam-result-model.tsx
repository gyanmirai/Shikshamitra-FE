import dayjs from 'dayjs';
import { getResultStatus } from 'src/screens/examination/resultCreation/result-status';

import type { Academic360ExamResult } from '../types';

export type ExamStatusCategory = 'UPCOMING' | 'COMPLETED' | 'PUBLISHED';

export type ExamItem = Academic360ExamResult & {
  id?: string;
  subjectName?: string;
  examType?: string;
  academicYear?: string;
  standardName?: string;
  divisionName?: string;
  classes?: string;
  examDate?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  status?: string | null;
  score?: number | null;
  maxScore?: number | null;
  resultPublished?: boolean;
  isPassed?: boolean;
  remarks?: string | null;
  date?: string;
  scheduleDate?: string;
  studentId?: string;
  [key: string]: unknown;
};

// ─── Status Classification & Formatting Helpers ──────────────────────────────

/**
 * Determines whether grading and results are completed for an exam.
 */
export function isExamGradingCompleted(exam: ExamItem): boolean {
  if (typeof exam.resultAvailable === 'boolean') return exam.resultAvailable;
  const gradingStatus = (exam.gradingStatus || '').toLowerCase().trim();
  const resStatus = (exam.resultStatus || '').toLowerCase().trim();
  const rawStatus = (exam.status || exam.examStatus || '').toUpperCase().trim();

  if (gradingStatus === 'completed') return true;
  if (resStatus === 'completed' || resStatus.includes('published')) return true;
  if (exam.resultPublished === true) return true;

  // Fallback for legacy result records without explicit gradingStatus
  if (!exam.gradingStatus && !exam.resultStatus) {
    if (rawStatus === 'COMPLETED') return true;
    if (typeof exam.percentage === 'number' && exam.percentage > 0) return true;
    if (typeof exam.obtainedMarks === 'number' && exam.obtainedMarks > 0) return true;
    if (exam.grade) return true;
  }

  return false;
}

/**
 * Determines whether the exam belongs to 'UPCOMING' (schedule/ongoing) or 'COMPLETED' (results available)
 */
export function getExamStatusCategory(exam: ExamItem): 'UPCOMING' | 'COMPLETED' {
  if (isExamGradingCompleted(exam)) {
    return 'COMPLETED';
  }
  return 'UPCOMING';
}

export function getStatusBadgeConfig(exam: ExamItem): {
  label: string;
  color: 'default' | 'primary' | 'secondary' | 'error' | 'info' | 'success' | 'warning';
  category: 'UPCOMING' | 'COMPLETED';
} {
  const isCompleted = isExamGradingCompleted(exam);
  const category = isCompleted ? 'COMPLETED' : 'UPCOMING';
  const rawStatus = (exam.status || exam.examStatus || '').toUpperCase().trim();
  const gradingStatus = (exam.gradingStatus || '').toLowerCase().trim();

  if (isCompleted) {
    const result = getResultStatus(exam.resultStatus);
    if (rawStatus === 'ABSENT' || exam.resultStatus?.toLowerCase().includes('absent')) {
      return { label: 'Absent', color: 'error', category };
    }
    if (rawStatus === 'WITHHELD' || exam.resultStatus?.toLowerCase().includes('withheld')) {
      return { label: 'Withheld', color: 'warning', category };
    }
    if (result.color !== 'default') return { ...result, category };
    return { label: 'Completed', color: 'success', category };
  }

  if (gradingStatus === 'no result') {
    return { label: 'No result', color: 'default', category };
  }
  if (gradingStatus === 'in progress') {
    return { label: 'Grading Pending', color: 'warning', category };
  }
  if (rawStatus === 'ONGOING') {
    return { label: 'Ongoing', color: 'primary', category };
  }
  if (rawStatus === 'CANCELLED') {
    return { label: 'Cancelled', color: 'error', category };
  }
  if (rawStatus === 'COMPLETED') {
    return { label: 'Awaiting result', color: 'warning', category };
  }

  return { label: 'Upcoming', color: 'info', category };
}

export type ParsedExamDetails = {
  startDateStr: string | null;
  endDateStr: string | null;
  isDateRange: boolean;
  timeStr: string | null;
  subjectSummary: string | null;
  allSubjectsTooltip: string | null;
  totalMarksStr: string | null;
};

export function getParsedExamDetails(exam: ExamItem): ParsedExamDetails {
  // 1. Subjects Summary
  let subjectSummary: string | null = null;
  let allSubjectsTooltip: string | null = null;

  if (exam.subjectName) {
    subjectSummary = exam.subjectName;
  } else if (exam.subjects && exam.subjects.length > 0) {
    const subjectNames = exam.subjects
      .map((s) => s.subjectName || s.name)
      .filter((name): name is string => typeof name === 'string' && name.length > 0);

    if (subjectNames.length === 1) {
      subjectSummary = subjectNames[0];
    } else if (subjectNames.length === 2) {
      subjectSummary = subjectNames.join(', ');
    } else if (subjectNames.length > 2) {
      subjectSummary = `${exam.subjects.length} Subjects (${subjectNames.slice(0, 2).join(', ')} +${exam.subjects.length - 2})`;
      allSubjectsTooltip = subjectNames.join(', ');
    }
  }

  // 2. Dates
  const rawStart = exam.startDate || exam.examDate || exam.date || exam.scheduleDate;
  const rawEnd = exam.endDate;

  let startDateStr: string | null = null;
  let endDateStr: string | null = null;
  let isDateRange = false;

  if (rawStart) {
    const parsedStart = dayjs(rawStart);
    if (parsedStart.isValid()) {
      startDateStr = parsedStart.format('DD-MM-YYYY');
      if (rawEnd) {
        const parsedEnd = dayjs(rawEnd);
        if (parsedEnd.isValid()) {
          const formattedEnd = parsedEnd.format('DD-MM-YYYY');
          if (startDateStr !== formattedEnd) {
            endDateStr = formattedEnd;
            isDateRange = true;
          }
        }
      }
    } else {
      startDateStr = String(rawStart);
    }
  }

  // 3. Time
  let timeStr: string | null = null;
  if (exam.startTime && exam.endTime) {
    const parseTime = (t: string) => {
      if (t.includes('T')) {
        const p = dayjs(t);
        return p.isValid() ? p.format('hh:mm A') : t;
      }
      const p = dayjs(`2000-01-01T${t}`);
      return p.isValid() ? p.format('hh:mm A') : t;
    };
    timeStr = `${parseTime(exam.startTime)} – ${parseTime(exam.endTime)}`;
  } else if (exam.startDate && exam.endDate) {
    const startD = dayjs(exam.startDate);
    const endD = dayjs(exam.endDate);
    if (startD.isValid() && endD.isValid()) {
      const hasNonZeroTime =
        startD.format('HH:mm:ss') !== '00:00:00' || endD.format('HH:mm:ss') !== '00:00:00';
      if (hasNonZeroTime) {
        timeStr = `${startD.format('hh:mm A')} – ${endD.format('hh:mm A')}`;
      }
    }
  }

  // 4. Total Marks
  let totalMarksStr: string | null = null;
  const marks =
    typeof exam.totalMarks === 'number' && exam.totalMarks > 0
      ? exam.totalMarks
      : typeof exam.maxScore === 'number' && exam.maxScore > 0
        ? exam.maxScore
        : typeof exam.maxMarks === 'number' && exam.maxMarks > 0
          ? exam.maxMarks
          : null;
  if (marks !== null) {
    totalMarksStr = `${marks} Marks`;
  }

  return {
    startDateStr,
    endDateStr,
    isDateRange,
    timeStr,
    subjectSummary,
    allSubjectsTooltip,
    totalMarksStr,
  };
}
