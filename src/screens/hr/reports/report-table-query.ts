import type { HrReportField } from 'src/redux/hr/hrReportsApi';
import type { ReportTableCriteria } from 'src/redux/hr/hrReportingWorkspaceApi';
import type { IParams, IColumn } from 'src/components/customizabaleTable/types';

export function reportTableCriteria(
  search: string,
  filters: IParams['filters'],
  sorts: IParams['sorts']
): ReportTableCriteria {
  return {
    search,
    filters: filters.map(({ column, type, value }) => ({ column, type, value })),
    sorts: sorts.map(({ column, direction }) => ({ column, direction })),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isBound = (value: unknown) => typeof value === 'number' || typeof value === 'string';

function readFilter(input: unknown): IParams['filters'] {
  if (!isRecord(input)) return [];
  const { column, type, value, valueType, label, displayValue } = input;
  if (typeof column !== 'string' || typeof type !== 'string' || typeof valueType !== 'string')
    return [];
  const range = type === 'between' && isRecord(value) && isBound(value.min) && isBound(value.max);
  if (!range && !isBound(value) && typeof value !== 'boolean') return [];
  return [
    {
      column,
      type,
      value,
      valueType,
      label: typeof label === 'string' ? label : column,
      displayValue: typeof displayValue === 'string' ? displayValue : undefined,
    },
  ];
}

export function readReportTableState(query: Pick<URLSearchParams, 'get'>, prefix = '') {
  function readArray(key: string): unknown[] {
    try {
      const serialized = query.get(`${prefix}${key}`) || '[]';
      if (serialized.length > 32768) return [];
      const value = JSON.parse(serialized);
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  }
  const filters = readArray('filters').flatMap(readFilter);
  const sorts = readArray('sorts').filter(
    (value): value is IParams['sorts'][number] =>
      isRecord(value) &&
      typeof value.column === 'string' &&
      (value.direction === 'asc' || value.direction === 'desc')
  );
  return { searchTerm: query.get(`${prefix}search`) || '', filters, sorts };
}

export function reportFieldColumn(
  field: HrReportField
): Pick<IColumn, 'filterType' | 'valueType' | 'enumOptions'> {
  const { type } = field;
  return {
    valueType: (type === 'string' ? 'text' : type) as IColumn['valueType'],
    filterType:
      type === 'number' || type === 'money'
        ? 'number'
        : type === 'datetime'
          ? 'dateTime'
          : type === 'date'
            ? 'date'
            : type === 'boolean' || field.options?.length
              ? 'enum'
              : 'string',
    enumOptions:
      type === 'boolean'
        ? [
            { label: 'Yes', value: true },
            { label: 'No', value: false },
          ]
        : field.options?.map((option) => ({ label: option.label, value: option.id })),
  };
}
