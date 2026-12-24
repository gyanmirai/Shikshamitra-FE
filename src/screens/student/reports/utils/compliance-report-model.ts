import type {
  RecordsReportType,
  RecordsReportInput,
  RecordsReportFormat,
  ComplianceReportType,
  StudentListReportType,
  ScopedRecordsReportType,
  StudentSummaryReportType,
  RecordsReportAdmissionTrack,
} from 'src/redux/student/records/student-record-reports-api';

import { formatDateOnly } from 'src/utils/date-only';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';

import { formatBirthdayDate } from '../../records/student-birthday-filters';

export const complianceReportDefinitions: Record<
  ComplianceReportType,
  { title: string; description: string; columns: string }
> = {
  UdiseBaseline: {
    title: 'UDISE+ Student Status',
    description:
      'Review recorded student identity fields, UDISE sync statuses and missing identifiers for internal reconciliation.',
    columns:
      'GR Number, Student, Board, Medium, Class, Division, masked Aadhaar, APAAR, PEN and UDISE Code, verification, consent, sync status and Last UDISE Export.',
  },
  GujaratCompliance: {
    title: 'GSEB Compliance',
    description:
      'Review recorded GSEB student identity and compliance statuses for internal reconciliation.',
    columns:
      'GR Number, Student, Board, Medium, Class, Division, masked Aadhaar, APAAR, PEN and UDISE Code, verification, consent, sync status and Last UDISE Export.',
  },
  IdentityExceptions: {
    title: 'Aadhaar & APAAR Issues',
    description:
      'Review missing compliance records, verification issues and outstanding APAAR consent.',
    columns:
      'GR Number, Student, Class, Division, masked Aadhaar and APAAR, verification statuses, APAAR Consent, Issues and Issue Count.',
  },
  EligibilityTracking: {
    title: 'Benefits & Certificates',
    description:
      'Review recorded RTE status, scholarship progress and caste certificate verification.',
    columns:
      'GR Number, Student, Class, Division, RTE Status, Scholarship Scheme, Scholarship Status, masked Application Number, masked Caste Certificate and Caste Certificate Verification.',
  },
};

const studentListAndSummaryReportDefinitions: Record<
  StudentSummaryReportType | StudentListReportType,
  { title: string; description: string }
> = {
  DivisionStrength: {
    title: 'Class & Division Strength',
    description: 'Review active students, seat capacity and occupancy by division.',
  },
  GenderStrength: {
    title: 'Gender by Class & Division',
    description: 'Compare recorded gender counts across classes and divisions.',
  },
  GenderSummary: {
    title: 'Gender Distribution',
    description: 'Count active students by recorded gender across the selected scope.',
  },
  MotherTongueSummary: {
    title: 'Mother Tongue Distribution',
    description: 'Review student counts and percentages by recorded mother tongue.',
  },
  ReligionSummary: {
    title: 'Religion Distribution',
    description: 'Review student counts and percentages by recorded religion.',
  },
  CasteCategorySummary: {
    title: 'Caste Category Distribution',
    description: 'Review student counts and percentages by recorded caste category.',
  },
  BloodGroupSummary: {
    title: 'Blood Group Distribution',
    description: 'Review recorded blood groups, percentages and Rh-positive and Rh-negative totals.',
  },
  AgeSummary: {
    title: 'Age Distribution',
    description: 'Count active students by age in completed years on the selected date.',
  },
  DivisionStudentList: {
    title: 'Students by Division',
    description: 'List active students with serial numbers that restart in each division.',
  },
  GrNumberStudentList: {
    title: 'Students by GR Number',
    description: 'List active students in GR number order.',
  },
  AgeStudentList: {
    title: 'Student Age List',
    description: 'Review student ages in years, months and days on the selected date.',
  },
  StudentContactList: {
    title: 'Student Contact List',
    description: 'List active students with their GR number, class, division and primary phone.',
  },
  BirthdayWishList: {
    title: 'Student Birthdays',
    description: 'Find student birthdays and ages within the selected academic scope and dates.',
  },
  LeftStudentList: {
    title: 'Student Exits',
    description: 'Review completed withdrawals, transfers and graduations by exit date and last placement.',
  },
  AddressLabels: {
    title: 'Address Labels',
    description: 'Print one label per active student using the local address first, or the permanent address when the local address is missing.',
  },
  StudentDetailForm: {
    title: 'Student Information',
    description: 'Print the selected student’s recorded identity, placement, GR number, guardian, contact and address details.',
  },
  StudentRegister: {
    title: 'Student Register',
    description: 'List students enrolled during the selected academic year in GR number order, with their recorded status.',
  },
  StudentRegisterWithAddress: {
    title: 'Student Register with Address',
    description: 'List students enrolled during the selected academic year in GR number order, with status and their local and permanent addresses.',
  },
  NewStudentAdmissions: {
    title: 'New Student Admissions',
    description: 'List students newly activated through Admissions or direct registration within the selected dates.',
  },
  AdmissionCategoryList: {
    title: 'Students by Admission Type',
    description: 'List students by their original recorded admission category, including records with no category.',
  },
  StudentDataVerification: {
    title: 'Student Data Quality',
    description: 'Find active students with missing or invalid student information.',
  },
};

export const scopedStudentReportDefinitions: Record<
  ScopedRecordsReportType,
  { title: string; description: string; columns?: string }
> = { ...complianceReportDefinitions, ...studentListAndSummaryReportDefinitions };

export function requiresReportAgeAsOf(type: RecordsReportType) {
  return type === 'AgeSummary' || type === 'AgeStudentList';
}

export function studentReportPopulation(type: RecordsReportType) {
  if (type === 'LeftStudentList') return 'Students who left';
  if (type === 'StudentDetailForm') return 'One selected student';
  if (type === 'StudentRegister' || type === 'StudentRegisterWithAddress')
    return 'Students enrolled in the selected academic year';
  if (type === 'NewStudentAdmissions') return 'Newly activated students';
  return Object.hasOwn(studentListAndSummaryReportDefinitions, type)
    ? 'Active students'
    : undefined;
}

export function formatReportExitDates({ exitFrom, exitTo }: RecordsReportInput) {
  if (exitFrom && exitTo)
    return `${formatDateOnly(exitFrom, 'DD-MM-YYYY')} – ${formatDateOnly(exitTo, 'DD-MM-YYYY')}`;
  if (exitFrom) return `From ${formatDateOnly(exitFrom, 'DD-MM-YYYY')}`;
  if (exitTo) return `Through ${formatDateOnly(exitTo, 'DD-MM-YYYY')}`;
  return 'All dates in the selected academic year';
}

export function formatReportBirthdayDates({ birthdayFrom, birthdayTo }: RecordsReportInput) {
  return `${formatBirthdayDate(birthdayFrom, 'DD-MM-YYYY')} – ${formatBirthdayDate(birthdayTo, 'DD-MM-YYYY')}`;
}

export function formatReportAdmissionDates({ admissionFrom, admissionTo }: RecordsReportInput) {
  return admissionFrom && admissionTo
    ? `${formatDateOnly(admissionFrom, 'DD-MM-YYYY')} – ${formatDateOnly(admissionTo, 'DD-MM-YYYY')}`
    : undefined;
}

export const reportAdmissionTrackLabels: Record<RecordsReportAdmissionTrack, string> = {
  General: 'General',
  Rte: 'RTE',
  Management: 'Management',
  Staff: 'Staff',
  NotRecorded: 'Not recorded',
};

export function studentReportExportFormat(type: RecordsReportType): RecordsReportFormat {
  return type === 'AddressLabels' || type === 'StudentDetailForm' ? 'pdf' : 'excel';
}

export function studentReportFormatLabel(format: RecordsReportFormat = 'excel') {
  return format === 'pdf' ? 'PDF' : 'Excel';
}

const baseTitles: Partial<Record<RecordsReportType, string>> = {
  Directory: 'Student directory',
  Changes: 'Record changes',
  Documents: 'Document issuance',
  Transitions: 'Year-end and transitions',
};
export function studentReportTitle(type: RecordsReportType) {
  return (
    baseTitles[type] ??
    scopedStudentReportDefinitions[type as ScopedRecordsReportType]?.title ??
    type
  );
}
export function studentReportSourceGrants(type: RecordsReportType): string[] {
  if (type === 'BirthdayWishList') return ['Students.Records.Birthdays.View'];
  if (type === 'LeftStudentList')
    return ['Students.Records.StudentList.View', 'Students.Records.Transitions.View'];
  if (type === 'NewStudentAdmissions')
    return [
      'Students.Records.StudentList.View',
      'Students.Admissions.Applications.View',
      'Students.Onboarding.View',
    ];
  if (type === 'AdmissionCategoryList')
    return ['Students.Records.StudentList.View', 'Students.Admissions.Applications.View'];
  if (Object.hasOwn(studentListAndSummaryReportDefinitions, type))
    return ['Students.Records.StudentList.View'];
  if (type in complianceReportDefinitions)
    return ['Students.Records.StudentList.View', 'Students.IdentityCompliance.View'];
  const grants = {
    Directory: ['Students.Records.StudentList.View'],
    Changes: ['Students.Records.Changes.View'],
    Documents: ['Students.Records.Certificates.View', 'Students.Records.StudentICard.View'],
    Transitions: ['Students.Records.Transitions.View'],
  };
  return grants[type as keyof typeof grants] ?? [];
}
export function reportRegenerationInput(input: RecordsReportInput): RecordsReportInput {
  const { clientKey: _clientKey, skipCount: _skip, maxResultCount: _size, ...scope } = input;
  // Saved requests serialize unset filters as null. Leave them out of preview query strings.
  const selectedFilters = Object.fromEntries(
    Object.entries(scope).filter(([, value]) => value !== null && value !== undefined)
  );
  return { ...selectedFilters, reportType: input.reportType, skipCount: 0, maxResultCount: 100 };
}
export function reportJobActions(
  status: string,
  canDownload: boolean,
  canGenerate: boolean,
  canReadSource: boolean
) {
  return {
    download: status === 'Completed' && canDownload,
    cancel: canGenerate && ['Queued', 'Generating'].includes(status),
    regenerate:
      canGenerate &&
      canReadSource &&
      ['Completed', 'Failed', 'Expired', 'Cancelled'].includes(status),
  };
}
const complianceStatusColumns = new Set(['aadhaar verification', 'apaar verification', 'apaar consent', 'udise sync status', 'caste certificate verification', 'scholarship status', 'rte status', 'rte recorded']);

export function reportCellValue(column: string, value: string | null) {
  if (!value) return '—';
  if (
    complianceStatusColumns.has(column.toLowerCase())
  )
    return value.replace(/([a-z])([A-Z])/g, '$1 $2');
  return value;
}
export function complianceStatusColor(column: string, value: string) {
  if (!complianceStatusColumns.has(column.toLowerCase()) || value === '—') return undefined;
  const normalized = value.replace(/\s/g, '').toLowerCase();
  if (['verified', 'granted', 'ready', 'exported', 'approved', 'disbursed'].includes(normalized)) return 'success' as const;
  if (['rejected', 'mismatch', 'expired', 'refused', 'revoked'].includes(normalized)) return 'error' as const;
  if (['pending', 'requested', 'notready', 'needscorrection'].includes(normalized)) return 'warning' as const;
  if (['applied', 'eligible', 'yes'].includes(normalized)) return 'info' as const;
  return 'default' as const;
}
export function getStudentReportError(error: unknown, fallback: string) {
  const problem = parseApiProblemDetail(error);
  if (problem.errorCode === 'Students:Records:RestrictedFields')
    return 'The current Student Records policy restricts fields needed by this report.';
  if (problem.errorCode === 'Students:Records:ReportAuthorityChanged')
    return 'The saved report’s data or access has changed. Generate a new report.';
  return problem.detail || fallback;
}
