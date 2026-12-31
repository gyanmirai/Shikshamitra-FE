import type { ISubjectFormValues } from './type';

export const getNoOfLectureInitialValues = (
  editData: ISubjectFormValues | null,
  selectedClass?: string
): ISubjectFormValues => {
  const subjects =
    editData?.subjects?.map(
      (
        {
          subjectId,
          subjectName,
          subjectCode,
          subjectColor,
          weeklyLectures,
          electiveGroupId,
          subjectType,
          electiveGroupName,
          ...rest
        },
        index: number
      ) => ({
        ...rest,
        id: subjectId || `subject-${index}`,
        subjectId,
        name: subjectName || electiveGroupName || '',
        subjectCode,
        subjectColor,
        noOfLecture: weeklyLectures || 0,
        electiveGroupId: electiveGroupId || null,
        subjectType: electiveGroupId ? 1 : 0,
      })
    ) ?? [];

  const totalLectures = subjects.reduce((sum, subj) => sum + (Number(subj.noOfLecture) || 0), 0);

  return {
    id: editData?.id || '',
    className: editData?.standardName ? editData.standardName : selectedClass || '',
    subjects,
    totalLectures,
    classId: editData?.standardId || selectedClass || '',
  };
};
