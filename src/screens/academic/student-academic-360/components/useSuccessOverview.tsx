import type { LabelColor } from 'src/components/label';

import { useState } from 'react';

import { getRecordedExamPercentage } from '../types';
import { type SuccessOverviewProps } from './achievement-display';

export function useSuccessOverview({ data }: SuccessOverviewProps) {
  const [isCompletenessExpanded, setIsCompletenessExpanded] = useState(true);

  const health = data?.academicHealth;
  const alerts = data?.alerts || [];
  const upcoming = data?.upcomingItems || [];
  const achievements = data?.achievements || [];
  const completeness = data?.dataCompleteness;
  const attendance = data?.attendance;
  const hasAttendanceRecords = (attendance?.totalDays ?? 0) > 0;
  const learningTasks = data?.learningTasks;
  const exams = data?.exams || [];
  const kpis = data?.kpis || [];

  // Extract KPI metrics
  const attendanceKpi = kpis.find((k) => k.key === 'attendance');
  const homeworkKpi = kpis.find((k) => k.key === 'homework' || k.key === 'homeworkCompletion');
  const examKpi = kpis.find((k) => k.key === 'examAverage' || k.key === 'examResult');

  // Consistency & Improvement factors
  const consistencyFactor = health?.factors?.find((f) => /consistency/i.test(f.label || ''));
  const improvementFactor = health?.factors?.find((f) => /improv/i.test(f.label || ''));

  // Completeness category helpers
  const isItemMissing = (keywords: string[]) => {
    const missing = completeness?.missingItems || [];
    return missing.some((item) =>
      keywords.some((kw) => item.toLowerCase().includes(kw.toLowerCase()))
    );
  };

  const isItemAvailable = (keywords: string[], fallbackCheck: boolean) => {
    if (isItemMissing(keywords)) return false;
    const available = completeness?.availableItems || [];
    if (
      available.some((item) => keywords.some((kw) => item.toLowerCase().includes(kw.toLowerCase())))
    ) {
      return true;
    }
    return fallbackCheck;
  };

  const completenessCategories = [
    {
      label: 'Attendance History',
      isAvailable: isItemAvailable(
        ['attendance'],
        Boolean(
          attendance?.totalDays ||
          (attendanceKpi?.displayValue && !/no data|pending/i.test(attendanceKpi.displayValue))
        )
      ),
    },
    {
      label: 'Homework & Assignments',
      isAvailable: isItemAvailable(
        ['homework', 'assignment'],
        Boolean(
          learningTasks?.totalAssigned !== undefined ||
          (homeworkKpi?.displayValue && !/no data|pending/i.test(homeworkKpi.displayValue))
        )
      ),
    },
    {
      label: 'Examination Results',
      isAvailable: isItemAvailable(
        ['exam', 'examination', 'result'],
        exams.length > 0 ||
          Boolean(examKpi?.displayValue && !/no data|pending/i.test(examKpi.displayValue))
      ),
    },
    {
      label: 'Subject Performance',
      isAvailable: isItemAvailable(
        ['subject', 'performance'],
        (data?.subjectPerformance || []).length > 0
      ),
    },
    {
      label: 'Student Profile Record',
      isAvailable: isItemAvailable(
        ['profile', 'student record'],
        Boolean(
          data?.student?.grNo ||
          data?.student?.rollNo ||
          data?.student?.studentName ||
          data?.student?.firstName
        )
      ),
    },
  ];

  // Derive smart academic insights
  const scores = exams.map(getRecordedExamPercentage).filter((score) => score !== null);
  const examAvg = scores.length
    ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
    : undefined;

  const academicInsights: Array<{
    id: string;
    icon: string;
    title: string;
    description: string;
    color: 'success' | 'warning' | 'info';
  }> = [
    {
      id: 'attendance',
      icon: 'mdi:calendar-alert-outline',
      title:
        hasAttendanceRecords && attendance?.percentage != null
          ? `Attendance: ${attendance.percentage}% (${attendance.presentDays || 0} Present)`
          : 'Attendance needs attention',
      description:
        hasAttendanceRecords && attendance?.percentage != null
          ? `${attendance.presentDays || 0} days present out of ${attendance.totalDays || 0} tracked sessions.`
          : 'No attendance records are currently available. Configure attendance to view performance.',
      color: attendance?.percentage != null && attendance.percentage >= 75 ? 'success' : 'warning',
    },
    {
      id: 'exams',
      icon: 'mdi:chart-line-variant',
      title:
        examAvg !== undefined
          ? `Exam average: ${examAvg}%`
          : examKpi?.displayValue && !/no data/i.test(examKpi.displayValue)
            ? `Exam average: ${examKpi.displayValue}`
            : 'Examination assessment',
      description:
        exams.length > 0
          ? `Cumulative score calculated across ${exams.length} completed examination records.`
          : 'No completed examination records are available for this student.',
      color: examAvg !== undefined && examAvg >= 60 ? 'info' : 'warning',
    },
    {
      id: 'homework',
      icon: 'mdi:clipboard-check-outline',
      title: homeworkKpi?.displayValue
        ? `Homework completion: ${homeworkKpi.displayValue}`
        : 'Homework & assignments',
      description: learningTasks?.late
        ? `${learningTasks.late} assignments marked late requiring timely completion.`
        : learningTasks?.totalAssigned
          ? `${learningTasks.submitted ?? 0} of ${learningTasks.totalAssigned} assigned tasks submitted.`
          : 'No assigned homework records are available.',
      color: learningTasks?.late ? 'warning' : 'success',
    },
    {
      id: 'growth',
      icon: 'mdi:trending-up',
      title: `Academic trajectory: ${health?.trend || 'Not available'}`,
      description: health?.status
        ? consistencyFactor?.earned !== undefined
          ? `${health.status}. Consistency: ${consistencyFactor.earned}/10.`
          : `${health.status}. Consistency data is not available.`
        : 'Regular monitoring recommended across all core subjects.',
      color: 'success',
    },
  ];

  const healthScoreColor: LabelColor = health?.status?.toLowerCase().includes('support')
    ? 'warning'
    : health?.score && health.score >= 75
      ? 'success'
      : 'info';

  const completenessColor: LabelColor =
    (completeness?.percentage ?? 0) >= 80 && (completeness?.missingItems || []).length === 0
      ? 'success'
      : (completeness?.percentage ?? 0) >= 50
        ? 'warning'
        : 'error';
  return {
    data,
    isCompletenessExpanded,
    setIsCompletenessExpanded,
    health,
    alerts,
    upcoming,
    achievements,
    completeness,
    attendance,
    hasAttendanceRecords,
    learningTasks,
    exams,
    attendanceKpi,
    homeworkKpi,
    examKpi,
    consistencyFactor,
    improvementFactor,
    completenessCategories,
    examAvg,
    academicInsights,
    healthScoreColor,
    completenessColor,
  };
}
