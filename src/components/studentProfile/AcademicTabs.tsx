'use client';

import type { RootState } from 'src/redux/store';
import type { StudentRecordProfile } from 'src/redux/student/student-profile-types';
import type { StudentAcademicSection } from 'src/redux/student/records/student-profile-academic-api';

import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { hasGrantedPermission } from 'src/utils/permissions';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { recordsQueryUrl } from 'src/screens/student/records/records-url-state';
import { academicPermissions, academicActionPermissions } from 'src/constants/academic-menu';

import { StudentAcademicPanel } from './student-academic-panel';
import { StudentProfileSectionLayout } from './student-profile-section-layout';

const tabs = [
  { value: 'timetable', label: 'Timetable' },
  { value: 'subject-performance', label: 'Subject Performance' },
  { value: 'learning-tasks', label: 'Homework & Assignments' },
  { value: 'exams', label: 'Examination' },
] as const;

const icons = {
  timetable: GlobalIcons.calendar,
  'subject-performance': GlobalIcons.usage,
  'learning-tasks': GlobalIcons.notebook,
  exams: GlobalIcons.documentIcon,
};

const permissionsBySection = {
  timetable: `${academicPermissions.timetable.management}.View`,
  'subject-performance': academicActionPermissions.studentAcademic360,
  'learning-tasks': `${academicPermissions.homework.learningTasks}.View`,
  exams: `${academicPermissions.examination.schedule}.View`,
};

const help = {
  timetable: 'The published weekly timetable for this student’s class and division.',
  'subject-performance':
    'Subject averages from released exam marks for the selected academic year.',
  'learning-tasks': 'Published homework and assignments for the subjects taken by this student.',
  exams: 'Scheduled papers and published result status for this student.',
};

const defaultTab = tabs[0];

export default function AcademicTabs({ student }: { student?: StudentRecordProfile }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const current =
    tabs.find((tab) => tab.value === params.get('academicSection')) ??
    tabs.find((tab) => hasGrantedPermission(permissions, permissionsBySection[tab.value])) ??
    defaultTab;
  const context = {
    studentId: student?.studentId ?? '',
    academicYearId: student?.academicYearId ?? '',
    placementKey: `${student?.standardId ?? ''}:${student?.divisionId ?? ''}`,
  };
  const subjectContext = `${context.academicYearId}:${context.placementKey}`;
  const requestedSubject = current.value === 'exams' ? params.get('academicSubject') : null;
  const examSubject =
    params.get('academicSubjectContext') === subjectContext
      ? (requestedSubject ?? undefined)
      : undefined;
  useEffect(() => {
    if (!requestedSubject || examSubject || !context.academicYearId) return;
    router.replace(
      recordsQueryUrl(pathname, params.toString(), {
        academicSubject: undefined,
        academicSubjectContext: undefined,
      }),
      { scroll: false }
    );
  }, [requestedSubject, examSubject, context.academicYearId, pathname, params, router]);
  const canRead =
    student?.recordsAccess === 'Full' &&
    hasGrantedPermission(permissions, permissionsBySection[current.value]);
  const canViewResults = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.resultCreation}.View`
  );
  const canOpenExamMarks =
    canViewResults && hasGrantedPermission(permissions, permissionsBySection.exams);
  const href = (section: StudentAcademicSection, subjectId?: string) =>
    recordsQueryUrl(pathname, params.toString(), {
      view: 'academic',
      tab: undefined,
      academicSection: section,
      academicSubject: subjectId,
      academicSubjectContext: subjectId ? subjectContext : undefined,
    });

  return (
    <StudentProfileSectionLayout
      idPrefix="student-academic"
      label="Academic sections"
      tabs={tabs.map((tab) => ({ ...tab, icon: icons[tab.value] }))}
      current={current.value}
      href={href}
    >
      <StudentAcademicPanel
        key={`${context.studentId}:${subjectContext}:${current.value}:${examSubject ?? ''}`}
        context={context}
        section={current.value}
        title={current.label}
        icon={icons[current.value]}
        descriptionTooltip={help[current.value]}
        canRead={canRead}
        canViewResults={canViewResults}
        examSubject={examSubject}
        examHref={canOpenExamMarks ? (subjectId) => href('exams', subjectId) : undefined}
        clearExamSubject={() => router.replace(href('exams'), { scroll: false })}
      />
    </StudentProfileSectionLayout>
  );
}
