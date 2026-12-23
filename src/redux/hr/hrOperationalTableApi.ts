import { api } from 'src/redux/service';
import { employeeType, workShiftType, payrollStructureType } from 'src/redux/tagTypes';

import { markAttendanceReadTags, attendanceRegisterReadTags } from './attendanceApi';

import type { ReportTableCriteria } from './hrReportingWorkspaceApi';

const tableReadTags = {
  'employee-onboarding-table': [employeeType.employeeApplication],
  'hr-document-settings': [employeeType.employeeDocumentConfig],
  'hr-employee-documents': [employeeType.employeeDocument, employeeType.employeeDocumentConfig],
  'hr-icard-templates': [employeeType.employeeICardTemplate],
  'hr-earning-components': [employeeType.earningComponents],
  'hr-deduction-components': [employeeType.deductionComponents],
  'hr-pf-rules': [employeeType.pf],
  'hr-professional-tax': [employeeType.pf],
  'hr-shifts': [workShiftType.workShift],
  'hr-policy-leave': [employeeType.employeeLeavePolicy],
  'esi-employee-impact': [payrollStructureType.statutoryScheme],
  'hr-manual-attendance': markAttendanceReadTags,
  'hr-attendance-register': attendanceRegisterReadTags,
  'hr-salary-documents': [employeeType.salarySlip, employeeType.hrReports],
  'payroll-monthly-workbench-table': [employeeType.runPayroll],
  'hr-payroll-registration-readiness': [employeeType.runPayroll],
};

export function operationalTableTags(table: string) {
  // An exact entry (especially the leave policy) overrides the broader family.
  if (Object.prototype.hasOwnProperty.call(tableReadTags, table))
    return tableReadTags[table as keyof typeof tableReadTags];
  if (table.startsWith('hr-policy-'))
    return [employeeType.attendanceRule, employeeType.runPayroll, employeeType.salarySlip];
  if (table.startsWith('hr-performance-')) return [employeeType.professionalReview];
  if (table.startsWith('hr-attendance-import')) return [employeeType.attendanceImport];
  return [employeeType.employee];
}

export const hrOperationalTableApi = api.injectEndpoints({
  endpoints: (builder) => ({
    hrOperationalTable: builder.query<
      unknown,
      {
        table: string;
        query: Record<string, unknown>;
        criteria: ReportTableCriteria;
        offset: number;
        size: number;
      }
    >({
      query: (body) => ({
        url: '/hr/table-query',
        method: 'POST',
        body,
        ...(body.table === 'hr-attendance-register' && { timeout: 30_000 }),
      }),
      providesTags: (_result, _error, { table }) => operationalTableTags(table),
    }),
  }),
});

export const { useHrOperationalTableQuery } = hrOperationalTableApi;
