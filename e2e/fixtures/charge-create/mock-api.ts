import { useCallback, useState } from 'react';
const noApprovalMode = new URLSearchParams(window.location.search).has('approvalNotRequired');
export const useLazyGetEligibleChargeStudentsQuery = 'students';
export const useLazyGetClassByMediumQuery = 'classes';
export const useGetClassByMediumQuery = 'classes';
export const useGetChargeCategoriesQuery = 'categories';
export const usePostChargeMutation = 'create';
export const useUpdateChargeMutation = 'update';
export const useGetChargeByIdQuery = 'details';
const categories = {
  items: [
    {
      id: 'category',
      name: 'Transport Pass Replacement',
      isActive: true,
      isApprovalRequired: !noApprovalMode,
    },
    { id: 'category2', name: 'Exam fee', isActive: true, isApprovalRequired: true },
  ],
};
const classes = [
  {
    id: 'class3',
    name: 'Class 3',
    divisions: [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
    ],
  },
  { id: 'class4', name: 'Class 4', divisions: [{ id: 'c', name: 'C' }] },
];
const students = [
  {
    studentId: 'diya',
    studentName: 'Diya Synthetic Student',
    grNo: 10092,
    rollNo: 2,
    standardId: 'class3',
    standardName: 'Class 3',
    divisionId: 'a',
    divisionName: 'A',
    gender: 1,
    hasFeeStructureAssignment: true,
    hasChargeInCategory: false,
  },
  {
    studentId: 'meera',
    studentName: 'Meera Synthetic Student',
    grNo: 10094,
    rollNo: 9,
    standardId: 'class3',
    standardName: 'Class 3',
    divisionId: 'a',
    divisionName: 'A',
    gender: 1,
    hasFeeStructureAssignment: true,
    hasChargeInCategory: true,
  },
  {
    studentId: 'jay',
    studentName: 'Jay Synthetic Student',
    grNo: 10093,
    rollNo: 12,
    standardId: 'class3',
    standardName: 'Class 3',
    divisionId: 'b',
    divisionName: 'B',
    gender: 0,
    hasFeeStructureAssignment: true,
    hasChargeInCategory: true,
  },
];
export default function useQueryAndMutation({ type, currentQueryAndMutation: kind }: any) {
  const [data, setData] = useState<any>(kind === 'classes' ? classes : undefined);
  const [loading, setLoading] = useState(false);
  const trigger = useCallback(
    (params: any) => {
      if (kind === 'create' || kind === 'update') {
        (window as any).lastChargePayload = params;
        return {
          unwrap: async () => ({
            data: {
              status:
                noApprovalMode &&
                new URLSearchParams(window.location.search).has('admin') &&
                params.body?.chargeCategoryId === 'category'
                  ? 1
                  : 0,
            },
          }),
        };
      }
      if (kind === 'classes') {
        setData(classes);
        return Promise.resolve({ data: classes });
      }
      if (kind === 'students') {
        setLoading(true);
        return new Promise((resolve) =>
          setTimeout(() => {
            setLoading(false);
            const error = (window as any).failStudentLookup;
            (window as any).failStudentLookup = false;
            if (error) {
              resolve({ error: { status: 503 } });
              return;
            }
            const candidates = students.filter(
              (student) =>
                params.classIds.includes(student.standardId) &&
                (!params.divisionIds?.length || params.divisionIds.includes(student.divisionId))
            );
            const search = params.search?.trim().toLowerCase() ?? '';
            const matches = candidates.filter(
              (student) =>
                (!search ||
                  student.studentName.toLowerCase().includes(search) ||
                  String(student.grNo).includes(search) ||
                  String(student.rollNo) === search) &&
                (!params.divisionFilterId || student.divisionId === params.divisionFilterId) &&
                (params.gender == null || student.gender === params.gender) &&
                (params.rollNoFrom == null || student.rollNo >= params.rollNoFrom) &&
                (params.rollNoTo == null || student.rollNo <= params.rollNoTo) &&
                (params.charged == null || student.hasChargeInCategory === params.charged)
            );
            const offset = (params.page - 1) * params.pageSize;
            resolve({
              data: {
                items: matches.slice(offset, offset + params.pageSize),
                candidateStudentIds: candidates.map((student) => student.studentId),
                matchingStudentIds: matches.map((student) => student.studentId),
                matchingStudentNames: Object.fromEntries(
                  matches.map((student) => [student.studentId, student.studentName])
                ),
                totalCount: matches.length,
              },
            });
          }, 1200)
        );
      }
      return Promise.resolve({ data: [] });
    },
    [kind]
  );
  if (type === 'query' && kind === 'classes')
    return {
      currentData: classes,
      data: classes,
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: () => Promise.resolve({ data: classes }),
    };
  if (type === 'query')
    return {
      data: kind === 'categories' ? categories : null,
      currentData: kind === 'categories' ? categories : null,
      isLoading: false,
      isFetching: false,
      isError: false,
      refetch: () => Promise.resolve({ data: categories }),
    };
  return [trigger, { data, isLoading: loading }];
}
