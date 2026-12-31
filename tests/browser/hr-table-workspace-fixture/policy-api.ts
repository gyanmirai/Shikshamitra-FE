export const useGetWorkCalendarPolicyHolidaysQuery = () => ({ data: [], isFetching: false });

const emptyPolicies = () => ({ unwrap: async () => ({ items: [], totalCount: 0 }) });
export const useLazyGetAttendancePoliciesQuery = () => [emptyPolicies];
export const useLazyGetPayrollPoliciesQuery = () => [emptyPolicies];
export const useLazyGetWorkCalendarPoliciesQuery = () => [emptyPolicies];
