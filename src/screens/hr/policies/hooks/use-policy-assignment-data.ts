import { useMemo, useState, useEffect } from 'react';
import { useHrTableQuery } from 'src/screens/hr/hooks/use-hr-table-query';
import { useGetHrPolicyAssignmentsQuery } from 'src/redux/hr/hr-policy-api';
import { useGetGroupsQuery } from 'src/redux/calendar/GroupManagement/groupManagementApi';
import { useGetEmployeeQuery, EMPLOYEE_LIST_MAX_PAGE_SIZE } from 'src/redux/hr/employeeApi';

import { getItems } from '../hr-policy-workspace-utils';

import type { LookupOption } from '../types/hr-policy-workspace.types';

export function usePolicyAssignmentData({
  academicYearId,
  showAssignments,
  assignmentSearch,
  editing,
}: {
  academicYearId?: string;
  showAssignments: boolean;
  assignmentSearch: string;
  editing: boolean;
}) {
  const [employeeLookupSearch, setEmployeeLookupSearch] = useState('');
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

  const { currentData: employees, isFetching: employeesLoading } = useGetEmployeeQuery(
    { page: 1, pageSize: EMPLOYEE_LIST_MAX_PAGE_SIZE },
    { skip: skipAssignments }
  );
  const { currentData: employeeSearchResults, isFetching: employeeSearchLoading } =
    useGetEmployeeQuery(
      {
        page: 1,
        pageSize: 100,
        search: employeeLookupSearch.trim(),
      },
      {
        skip: skipAssignments || !editing || employeeLookupSearch.trim().length < 2,
      }
    );
  const { data: groups, isFetching: groupsLoading } = useGetGroupsQuery(
    { academicYearId, maxResultCount: 200, includeDetails: false },
    { skip: skipAssignments || !editing }
  );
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
  const employeeOptions = useMemo(() => {
    const options = [
      ...getItems<LookupOption>(employees),
      ...getItems<LookupOption>(employeeSearchResults),
    ];
    return Array.from(new Map(options.map((option) => [option.id, option])).values());
  }, [employeeSearchResults, employees]);
  const groupOptions = getItems<LookupOption>(groups);

  return {
    assignments,
    assignmentsLoading,
    assignmentsError,
    refetchAssignments,
    assignmentTableProps,
    assignmentPage,
    setAssignmentPage,
    assignmentListArgs,
    employeeOptions,
    employeeLookupSearch,
    setEmployeeLookupSearch,
    employeeSearchLoading,
    groupOptions,
    lookupsLoading: employeesLoading || employeeSearchLoading || groupsLoading,
  };
}
