import type { IParams } from 'src/components/customizabaleTable/types';

import { parseTableDate } from 'src/components/customizabaleTable/utils';

export function serializeRefundWorklistFilters(filters: IParams['filters']) {
  if (!filters.length) return undefined;
  return JSON.stringify(
    filters.map(({ column, type, value, valueType }) => ({
      column: column === 'name' ? 'studentNameOnly' : column,
      type,
      value:
        valueType === 'date'
          ? parseTableDate(value)?.startOf('day').format('YYYY-MM-DDTHH:mm:ssZ')
          : value,
    }))
  );
}
