import { useState, useEffect } from 'react';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useGetHrPolicyAssignmentsQuery } from 'src/redux/hr/hr-policy-api';

export function usePolicyAssignmentData({
  academicYearId,
  showAssignments,
  assignmentSearch,
}: {
  academicYearId?: string;
  showAssignments: boolean;
  assignmentSearch: string;
}) {
  const skipAssignments = !academicYearId || !showAssignments;
  const [assignmentPage, setAssignmentPage] = useState({ number: 1, size: 20 });
  useEffect(() => {
    setAssignmentPage((current) => ({ ...current, number: 1 }));
  }, [academicYearId, assignmentSearch]);
  const assignmentListArgs = {
    academicYearId,
    maxResultCount: assignmentPage.size,
    skipCount: (assignmentPage.number - 1) * assignmentPage.size,
    search: assignmentSearch,
  };

  const {
    currentData: assignments,
    isFetching: assignmentsLoading,
    error: assignmentsError,
    refetch: refetchAssignments,
    tableProps: assignmentTableProps,
  } = useHrTableQuery(
    {
      table: 'hr-policy-assignments',
      query: assignmentListArgs,
      page: assignmentPage.number - 1,
      size: assignmentPage.size,
      resetPage: () => setAssignmentPage((current) => ({ ...current, number: 1 })),
      skip: skipAssignments,
    },
    useGetHrPolicyAssignmentsQuery(assignmentListArgs, { skip: skipAssignments })
  );
  return {
    assignments,
    assignmentsLoading,
    assignmentsError,
    refetchAssignments,
    assignmentTableProps,
    assignmentPage,
    setAssignmentPage,
    assignmentListArgs,
  };
}
