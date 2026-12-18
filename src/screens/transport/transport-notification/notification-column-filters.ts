import type { IParams } from 'src/components/customizabaleTable/types';

export function notificationColumnFilter(column: string, label: string, value: string, displayValue = value, valueType = 'enum') {
  return value ? [{ column, label, value, displayValue, valueType, type: 'equals' }] : [];
}

export function notificationColumnFilterValue(filters: IParams['filters'], column: string): string {
  return String(filters.filter((filter) => filter.column === column).at(-1)?.value ?? '');
}
