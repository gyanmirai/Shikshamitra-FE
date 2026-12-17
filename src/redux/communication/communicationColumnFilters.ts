import type { IParams } from 'src/components/customizabaleTable/types';

export function serializeCommunicationColumnFilters(filters: IParams['filters'] = []) {
  if (!filters.length) return undefined;
  return JSON.stringify(filters.map(({ column, type, value }) => ({ column, type, value })));
}
