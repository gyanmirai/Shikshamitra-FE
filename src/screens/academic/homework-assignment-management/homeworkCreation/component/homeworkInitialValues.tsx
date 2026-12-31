import type { TeacherProfile } from 'src/screens/academic/curriculum-management/subjectAssignment/component/type';

import dayjs from 'dayjs';
import { learningTaskNow, learningTaskDateTime } from 'src/utils/learning-task-date-time';

import type { IHomework , DivisionHomeworkMeta } from '../type';


export const getHomeworkInitialValues = (
  editData?: Partial<IHomework | null>,
  classes?: string
): IHomework => ({
  id: editData?.id || '',
  title: editData?.title || '',
  description: editData?.description || '',
  class: editData?.standardId || editData?.class || classes || '',
  classId: editData?.standardId || editData?.classId || '',

  divisions:
    editData?.divisionSchedules?.map((div: DivisionHomeworkMeta) => ({
      divisionId: div.divisionId,
      divisionName: div.divisionName,
      createdAt: div.createdAt ? dayjs(div.createdAt) : null,
      publishDate: div.publishAt
        ? learningTaskDateTime(div.publishAt)
        : div.publishDate
          ? learningTaskDateTime(
              dayjs.isDayjs(div.publishDate) ? div.publishDate.toISOString() : div.publishDate
            )
          : learningTaskNow(),
      dueDate: div.dueAt
        ? learningTaskDateTime(div.dueAt)
        : div.dueDate
          ? learningTaskDateTime(
              dayjs.isDayjs(div.dueDate) ? div.dueDate.toISOString() : div.dueDate
            )
          : learningTaskNow(),
      status: div.status ?? 0,
    })) || [],
  subject: editData?.subject || '',
  subjectId: editData?.subjectId || '',
  chapter: editData?.chapterName || editData?.chapter || '',
  homeworkTypeId: editData?.homeworkTypeId || '',
  homeworkType: editData?.homeworkType || '',
  submissionType: editData?.submissionType ?? 0,
  attachments: editData?.attachments ?? [],
  createdBy: editData?.createdBy || ({} as TeacherProfile),
  content: editData?.content || '',
  submission: editData?.submission || '',
  chapterId: editData?.chapterId || undefined,
  chapterIds: editData?.chapterIds || (editData?.chapterId ? [editData.chapterId] : []),
  homeworkId: undefined,
  standardId: editData?.standardId || '',
});
