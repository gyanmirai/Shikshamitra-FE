import type { IParams } from 'src/components/customizabaleTable/types';

import { parseTableDate } from 'src/components/customizabaleTable/utils';

export const unassignedFeeStructureFilter = {
  column: 'isFeeStructureAssigned',
  type: 'equals',
  valueType: 'enum',
  value: 1,
};

export function serializeFinanceTableFilters(
  filters: IParams['filters'],
  columnAliases: Record<string, string> = {}
) {
  if (!filters.length) return undefined;
  return JSON.stringify(
    filters.map(({ column, type, value, valueType }) => ({
      column: columnAliases[column] ?? column,
      type,
      value:
        valueType === 'date'
          ? parseTableDate(value)?.startOf('day').format('YYYY-MM-DDTHH:mm:ssZ')
          : value,
    }))
  );
}
