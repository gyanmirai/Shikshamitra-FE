import { useCallback } from 'react';
import { useLazyGetEmployeeOptionsQuery } from 'src/redux/hr/employeeApi';

import { buildPayslipEmployeeSearch } from './payslip-selection';

export function usePayslipEmployeeSearch() {
  const [searchEmployees] = useLazyGetEmployeeOptionsQuery();
  return useCallback(
    async (query: string, page: number) => {
      const result = await searchEmployees(buildPayslipEmployeeSearch(query, page)).unwrap();
      return {
        data: result.items.map((item) => ({ id: item.id, label: item.fullName })),
        hasMore: result.hasMore,
      };
    },
    [searchEmployees]
  );
}
