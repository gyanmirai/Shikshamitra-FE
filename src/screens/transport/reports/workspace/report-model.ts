import type {
  TransportReportScope,
  TransportReportRequest,
  TransportReportPreview,
  TransportReportDefinition,
} from 'src/redux/transport/report-workspace-api';

import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import { recordsQueryUrl, positivePageValue } from 'src/screens/student/records/records-url-state';

dayjs.extend(customParseFormat);

export const reportPageSizes = [10, 25, 50, 100];
export const reportPageSize = 25;
export const allFilterValue = '__all__';

export const filterFields = {
  routeId: 'Route',
  stopId: 'Stop',
  vehicleId: 'Vehicle',
  staffId: 'Transport staff',
  standardId: 'Class',
  divisionId: 'Division',
  zoneId: 'Zone / area',
  direction: 'Service direction',
  status: 'Status',
  documentType: 'Document type',
  from: 'From date',
  to: 'To date',
  asOf: 'As of date',
  expiryDays: 'Expiring within',
} as const;

export type FilterField = keyof typeof filterFields;
export const isFilterField = (value: string): value is FilterField =>
  Object.hasOwn(filterFields, value);

export const selectLabel = (value: string) =>
  value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ');

const categoryIcons = [
  { match: /route|stop/i, icon: 'mdi:map-marker-path' },
  { match: /student|request/i, icon: 'mdi:account-school-outline' },
  { match: /attendance|safety/i, icon: 'mdi:clipboard-check-outline' },
  { match: /vehicle|fleet/i, icon: 'mdi:bus' },
  { match: /staff/i, icon: 'mdi:account-tie-outline' },
  { match: /fee|finance/i, icon: 'mdi:currency-inr' },
];

export function reportCategories(reports: TransportReportDefinition[]) {
  return [...new Set(reports.map(({ category }) => category))].map((name) => ({
    id: name,
    name,
    icon: categoryIcons.find(({ match }) => match.test(name))?.icon ?? 'mdi:chart-box-outline',
  }));
}

const oldReportKeys: Record<string, string> = {
  'route-master': 'RouteRegister',
  'route-capacity-utilization': 'RouteCapacity',
  'route-wise-student-allocation': 'StudentAllocation',
  'bus-stop-master': 'StopDistribution',
  'pickup-drop-route-timing': 'RouteSheet',
  'vehicle-master': 'VehicleRegister',
  'vehicle-availability-status': 'VehicleAvailability',
  'vehicle-fitness-inspection': 'VehicleDocuments',
  'vehicle-insurance-expiry': 'VehicleDocuments',
  'vehicle-pollution-certificate-expiry': 'VehicleDocuments',
  'vehicle-permit-status': 'VehicleDocuments',
  'vehicle-maintenance-schedule': 'VehicleMaintenance',
  'vehicle-repair-service-history': 'VehicleMaintenance',
  'driver-master': 'StaffRegister',
  'conductor-assistant-master': 'StaffRegister',
  'driver-license-expiry': 'StaffDocuments',
  'transport-registered-students': 'StudentAllocation',
  'new-transport-enrolment': 'RequestRegister',
  'trip-attendance': 'DailyAttendance',
  'missed-pickup-drop': 'AttendanceExceptions',
  'transport-fee-pending': 'FeeCollection',
  'route-wise-transport-fee': 'StudentFareRegister',
  'monthly-transportation-summary': 'MonthlySummary',
};

export function selectedReportId(params: Pick<URLSearchParams, 'get'>) {
  const legacy = params.get('reportKey');
  return params.get('report') ?? (legacy ? oldReportKeys[legacy] : undefined);
}

export function readPickerRequest(
  params: Pick<URLSearchParams, 'get'>,
  scope: TransportReportScope,
  definition: TransportReportDefinition
): TransportReportRequest {
  const request: TransportReportRequest = {
    ...scope,
    reportType: definition.id,
    format: params.get('format') === 'excel' ? 'excel' : 'pdf',
  };
  const sorting = params.get('reportSort');
  if (sorting && sorting.length <= 128 && / (asc|desc)$/.test(sorting)) request.sorting = sorting;
  // Scope always comes from the selected academic context. Only this report's filters are restored.
  definition.filters.filter(isFilterField).forEach((field) => {
    const legacy = params.get('reportKey');
    const value =
      params.get(`f_${field}`) ??
      (legacy && params.get(field === 'from' ? 'fromDate' : field === 'to' ? 'toDate' : field));
    if (!value || value.length > 128) return;
    if (field === 'expiryDays') {
      const days = Number(value);
      if ([15, 30, 60].includes(days)) request.expiryDays = days;
    } else {
      request[field] = value;
    }
  });
  return request;
}

const pickerReset = {
  view: undefined,
  report: undefined,
  reportKey: undefined,
  status: undefined,
  fromDate: undefined,
  toDate: undefined,
  format: undefined,
  reportSort: undefined,
  ...Object.fromEntries(Object.keys(filterFields).map((field) => [`f_${field}`, undefined])),
};

export function reportPickerHref(path: string, query: string, request?: TransportReportRequest) {
  return recordsQueryUrl(path, query, {
    ...pickerReset,
    view: 'picker',
    report: request?.reportType,
    format: request?.format,
    reportSort: request?.sorting ?? undefined,
    ...Object.fromEntries(
      Object.keys(filterFields)
        .filter(isFilterField)
        .map((field) => [`f_${field}`, request?.[field] ?? undefined])
    ),
  });
}

export function reportHistoryHref(path: string, query: string, latest = false) {
  return recordsQueryUrl(path, query, {
    ...pickerReset,
    ...(latest && {
      type: undefined,
      search: undefined,
      page: undefined,
      sort: undefined,
      direction: undefined,
    }),
  });
}

const historySortColumns = [
  'reportType',
  'fileName',
  'creationTime',
  'rowCount',
];

export function readHistoryState(params: Pick<URLSearchParams, 'get'>, allowed: string[]) {
  const size = Number(params.get('size'));
  const sort = params.get('sort');
  const direction = params.get('direction') === 'desc' ? ('desc' as const) : ('asc' as const);
  return {
    type: allowed.find((id) => id === params.get('type')),
    search: params.get('search')?.slice(0, 128) ?? '',
    page: positivePageValue(params.get('page'), 0, 100000),
    pageSize: reportPageSizes.includes(size) ? size : reportPageSize,
    sorts: sort && historySortColumns.includes(sort) ? [{ column: sort, direction }] : [],
  };
}

export const exportInput = (request: TransportReportRequest): TransportReportRequest => {
  const { skipCount, maxResultCount, clientKey, ...filters } = request;
  return filters;
};

export const hasReportRows = (data?: TransportReportPreview) => Boolean(data?.totalCount);

export const isReportAccessError = (error: unknown) =>
  Boolean(
    error &&
    typeof error === 'object' &&
    'status' in error &&
    (error.status === 401 || error.status === 403)
  );

export const isReportDate = (date: string) => dayjs(date, 'YYYY-MM-DD', true).isValid();

export type ReportErrors = Partial<Record<keyof TransportReportRequest, string>>;
