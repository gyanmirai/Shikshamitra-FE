import { SubjectAssignmentStatus } from '../curriculum-management/subjectAssignment/enum/subjectType';

export type AssignedSubjectOption = {
  id: string;
  status?: SubjectAssignmentStatus;
  electiveGroupName?: string;
  subjects?: { subjectId?: string; subjectName?: string; subject?: { name?: string } }[];
};

export function learningTaskSubjects(items: AssignedSubjectOption[] = []) {
  const allOptions: { value: string; label: string }[] = [];
  items.forEach((item) => {
    if (item.status === SubjectAssignmentStatus.Draft) return;
    if (item.subjects && item.subjects.length > 1 && item.electiveGroupName) {
      // Elective group — each subject as its own dropdown entry
      item.subjects.forEach((sub, index) => {
        const subId = sub.subjectId || String(index);
        allOptions.push({
          value: `${item.id}::${subId}`,
          label: sub.subjectName || `${item.electiveGroupName} ${index + 1}`,
        });
      });
    } else {
      // Regular single subject
      allOptions.push({
        value: `${item.id}::${item.subjects?.[0]?.subjectId || item.id}`,
        label: item.subjects?.[0]?.subject?.name || item.subjects?.[0]?.subjectName || '',
      });
    }
  });
  return allOptions;
}

export type ChapterOption = {
  id: string;
  chapterNumber?: number;
  chapterNo?: number;
  chapterName?: string;
  name?: string;
};
