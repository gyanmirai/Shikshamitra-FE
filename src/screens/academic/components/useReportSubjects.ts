import { useMemo } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useGetSubjectLookupQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Setting/Core-SubjectApi';
import { SubjectAssignmentStatus } from 'src/screens/academic/curriculum-management/subjectAssignment/enum/subjectType';
import { useGetSubjectAssignmentsQuery } from 'src/redux/academicAPI/CurriculumManagementApi/Subject-AssignmentApi.ts/subject-assignment-api';

import type { AssignedSubjectOption } from '../homework-assignment-management/learningTaskSubjects';

type Option = { id: string; name: string };
type CoreLookup = { data?: { items?: Option[] }; items?: Option[]; records?: Option[] };

function subjectChoices(items: AssignedSubjectOption[]) {
  const options = new Map<string, Option>();
  items.forEach((item) => {
    if (item.status === SubjectAssignmentStatus.Draft) return;
    const subjects = item.subjects ?? [];
    if (subjects.length > 1 && item.electiveGroupName) {
      subjects.forEach((sub, index) => {
        const id = sub.subjectId || String(index);
        const name = sub.subjectName || `${item.electiveGroupName} ${index + 1}`;
        if (!options.has(id)) options.set(id, { id, name });
      });
    } else {
      const sub = subjects[0];
      const id = sub?.subjectId || item.id;
      const name = sub?.subject?.name || sub?.subjectName || '';
      if (id && !options.has(id)) options.set(id, { id, name });
    }
  });
  return Array.from(options.values());
}

function coreChoices(data?: CoreLookup | Option[]) {
  const items = Array.isArray(data)
    ? data
    : (data?.data?.items ?? data?.items ?? data?.records ?? []);
  return items.map((item) => ({ id: item?.id ?? '', name: item?.name ?? '' }));
}

export function useReportSubjects(
  mediumId: string | undefined,
  classId: string,
  shouldLoadSubjects: boolean,
  requireName = false
) {
  const {
    data: coreSubjectData,
    isLoading: isCoreSubjectLoading,
    isError: isCoreSubjectError,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSubjectLookupQuery,
    params: { academicMediumId: mediumId, includeArchived: false },
    options: {
      skip: !shouldLoadSubjects || !!classId,
    },
  });

  const {
    data: subjectOptionsData,
    isLoading: isSubjectOptionsLoading,
    isFetching: isSubjectOptionsFetching,
    isError: isSubjectOptionsError,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetSubjectAssignmentsQuery,
    params: {
      academicMediumId: mediumId,
      standardId: classId,
      status: SubjectAssignmentStatus.Published,
    },
    options: {
      skip: !shouldLoadSubjects || !classId,
    },
  });

  const isSubjectLoading = classId ? isSubjectOptionsLoading : isCoreSubjectLoading;
  const isSubjectFetching = classId ? isSubjectOptionsFetching : false;
  const isSubjectError = classId ? isSubjectOptionsError : isCoreSubjectError;

  const subjectOptions = useMemo(() => {
    const options = classId
      ? subjectChoices(subjectOptionsData?.data?.items ?? [])
      : coreChoices(coreSubjectData);
    return requireName ? options.filter((option) => option.id && option.name) : options;
  }, [classId, subjectOptionsData, coreSubjectData, requireName]);

  return { subjectOptions, isSubjectLoading, isSubjectFetching, isSubjectError };
}
