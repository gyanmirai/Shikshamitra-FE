import type {
  TransportReportOptions,
  TransportReportRequest,
  TransportReportDefinition,
} from 'src/redux/transport/report-workspace-api';

import { it, expect, describe } from 'vitest';

import { validateReportFilters } from './report-filters';
import {
  exportInput,
  readHistoryState,
  reportCategories,
  reportPickerHref,
  selectedReportId,
  reportHistoryHref,
  readPickerRequest,
} from './report-model';

const scope = { academicYearId: 'year-1' };
const route: TransportReportDefinition = {
  id: 'RouteCapacity',
  name: 'Route capacity',
  description: 'Review available seats',
  category: 'Routes & Stops',
  icon: 'mdi:bus',
  filters: ['routeId', 'direction', 'asOf'],
  directions: ['Pickup', 'Drop'],
};
const attendance: TransportReportDefinition = {
  id: 'DailyAttendance',
  name: 'Daily attendance',
  description: 'Review daily ridership',
  category: 'Attendance',
  icon: 'mdi:clipboard-check-outline',
  filters: ['routeId', 'standardId', 'divisionId', 'status', 'from', 'to'],
  statuses: ['Completed', 'InProgress'],
};
const options: TransportReportOptions = {
  reportTypes: [route, attendance],
  canGenerate: true,
  options: {
    routeId: [{ id: 'route-1', name: 'Route 1' }],
    standardId: [{ id: 'class-1', name: 'Class 1' }],
    divisionId: [
      { id: 'division-1', name: 'A', standardId: 'class-1' },
      { id: 'division-2', name: 'B', standardId: 'class-2' },
    ],
  },
};
const year = { startDate: '2026-04-01', endDate: '2027-03-31' };
const request: TransportReportRequest = {
  ...scope,
  reportType: route.id,
  format: 'excel',
  routeId: 'route-1',
  direction: 'Pickup',
  asOf: '2026-08-01',
};

describe('transport report workspace state', () => {
  it('uses only the selected report filters and top-bar academic context during restoration', () => {
    const params = new URLSearchParams(
      'report=RouteCapacity&format=excel&f_routeId=route-1&f_direction=Pickup&f_asOf=2026-08-01&f_staffId=unrelated&academicYearId=other-year'
    );
    expect(readPickerRequest(params, scope, route)).toEqual(request);
  });

  it('preserves history criteria on picker close, then clears criteria after successful queue', () => {
    const href = reportPickerHref(
      '/reports',
      'type=DailyAttendance&search=expired&page=2&size=50&sort=status&direction=asc',
      request
    );
    const search = href.split('?')[1];
    expect(selectedReportId(new URLSearchParams(search))).toBe(route.id);
    expect(reportHistoryHref('/reports', search)).toBe(
      '/reports?type=DailyAttendance&search=expired&page=2&size=50&sort=status&direction=asc'
    );
    expect(reportHistoryHref('/reports', search, true)).toBe('/reports?size=50');
    expect(readHistoryState(new URLSearchParams(search), [attendance.id]).type).toBe(attendance.id);
    expect(readHistoryState(new URLSearchParams(search), [attendance.id]).sorts).toEqual([]);
  });

  it('recognizes the old report links without exposing filters that do not belong to the new report', () => {
    const params = new URLSearchParams(
      'reportKey=route-capacity-utilization&routeId=route-1&direction=Pickup&fromDate=2026-08-01'
    );
    expect(selectedReportId(params)).toBe(route.id);
    expect(readPickerRequest(params, scope, route)).toEqual({
      ...scope,
      reportType: route.id,
      format: 'pdf',
      routeId: 'route-1',
      direction: 'Pickup',
    });
  });

  it('groups only permitted report definitions and validates date and scoped filter choices', () => {
    expect(reportCategories([route, attendance]).map(({ name }) => name)).toEqual([
      'Routes & Stops',
      'Attendance',
    ]);
    expect(validateReportFilters(request, route, options, year)).toEqual({});
    expect(
      validateReportFilters(
        { ...request, routeId: 'other-route', direction: 'Both', asOf: '2027-04-01' },
        route,
        options,
        year
      )
    ).toEqual({
      routeId: 'Select an available route.',
      direction: 'Select an available service direction.',
      asOf: 'Choose a date in the selected academic year.',
    });
    const invalid = validateReportFilters(
      {
        ...scope,
        reportType: attendance.id,
        format: 'pdf',
        from: '2026-09-02',
        to: '2026-09-01',
        standardId: 'class-1',
        divisionId: 'division-2',
      },
      attendance,
      options,
      year
    );
    expect(invalid.divisionId).toBe('Select an available division.');
    expect(invalid.to).toBe('End date must be on or after the start date.');
  });

  it('exports all selected rows independently of preview paging and excludes the previous client key', () => {
    expect(
      exportInput({
        ...request,
        sorting: 'capacity desc',
        skipCount: 20,
        maxResultCount: 10,
        clientKey: 'old',
      })
    ).toEqual({ ...request, sorting: 'capacity desc' });
  });
});
