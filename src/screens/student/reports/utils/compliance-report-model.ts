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
    title: 'Generic UDISE+ Student Export',
    description:
      'Current student baseline and saved identity/compliance statuses for school review. This is not an official UDISE submission file.',
    columns:
      'Student, GR number, board, medium, class, division, masked Aadhaar/APAAR/PEN/UDISE identifiers, verification, consent, sync status and last recorded UDISE export.',
  },
  GujaratCompliance: {
    title: 'Gujarat/GSEB Student Compliance Report',
    description:
      'Existing GSEB student fields and saved identity statuses for reconciliation. Only records whose stored board type is GSEB are included; this is not state certification.',
    columns:
      'Student, GR number, GSEB board, medium, class, division, masked Aadhaar/APAAR/PEN/UDISE identifiers, verification, consent, sync status and last recorded UDISE export.',
  },
  IdentityExceptions: {
    title: 'Aadhaar/APAAR Exception Report',
    description:
      'Includes missing compliance records, Aadhaar or APAAR verification other than Verified, or APAAR consent other than Granted. This reports saved statuses, not an eligibility decision.',
    columns:
      'Student, GR number, board, medium, class, division, masked Aadhaar and APAAR, verification statuses and APAAR consent.',
  },
  EligibilityTracking: {
    title: 'RTE/Scholarship/Caste Certificate Tracking Report',
    description:
      'Existing RTE, scholarship and caste-certificate tracking values. No eligibility or benefit approval is inferred.',
    columns:
      'Student, GR number, board, medium, class, division, recorded RTE flag, scholarship status/scheme, masked application and caste-certificate references, and certificate verification.',
  },
};

const studentListAndSummaryReportDefinitions: Record<
  StudentSummaryReportType | StudentListReportType,
  { title: string; description: string }
> = {
  DivisionStrength: {
    title: 'Student Strength Division Wise Summary',
    description: 'Count active students by class and division for the selected academic year.',
  },
  GenderStrength: {
    title: 'Genderwise Student Strength Summary',
    description: 'Count active students by class, division and recorded gender.',
  },
  GenderSummary: {
    title: 'Genderwise Summary',
    description: 'Count active students by recorded gender across the selected scope.',
  },
  MotherTongueSummary: {
    title: 'Mother Tongue Wise Report',
    description: 'Count active students by recorded mother tongue across the selected scope.',
  },
  ReligionSummary: {
    title: 'Religion Wise Report',
    description: 'Count active students by recorded religion across the selected scope.',
  },
  CasteCategorySummary: {
    title: 'Caste Category Wise Report',
    description: 'Count active students by recorded caste category across the selected scope.',
  },
  BloodGroupSummary: {
    title: 'Blood Group Wise Report',
    description: 'Count active students by recorded blood group across the selected scope.',
  },
  AgeSummary: {
    title: 'Age Wise Summary',
    description: 'Count active students by age in completed years on the selected date.',
  },
  DivisionStudentList: {
    title: 'Student List – Division Wise Serial No',
    description: 'List active students with serial numbers that restart in each division.',
  },
  GrNumberStudentList: {
    title: 'Student List – ID No Wise',
    description: 'List active students in GR number order.',
  },
  AgeStudentList: {
    title: 'Agewise List',
    description: 'List active students and their age in completed years on the selected date.',
  },
  StudentContactList: {
    title: 'Student Contact List',
    description: 'List active students with their GR number, class, division and primary phone.',
  },
  BirthdayWishList: {
    title: 'All Birthday Wish List Report',
    description: 'List birthdays by day and month within the selected dates and academic scope.',
  },
  LeftStudentList: {
    title: 'Left Student List',
    description: 'List students who left, with their recorded exit date and last placement.',
  },
  AddressLabels: {
    title: 'Address Label Report',
    description: 'Print one label per active student using the local address first, or the permanent address when the local address is missing.',
  },
  StudentDetailForm: {
    title: 'Student Detail Information Form',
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
    title: 'New Student Admission Report',
    description: 'List students newly activated through Admissions or direct registration within the selected dates.',
  },
  AdmissionCategoryList: {
    title: 'Admission Categorywise List',
    description: 'List students by their original recorded admission category, including records with no category.',
  },
  StudentDataVerification: {
    title: 'Verify Student Data',
    description: 'Find active students with missing dates of birth, GR numbers, divisions or primary phone numbers.',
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
    return `${formatDateOnly(exitFrom, 'DD/MM/YYYY')} – ${formatDateOnly(exitTo, 'DD/MM/YYYY')}`;
  if (exitFrom) return `From ${formatDateOnly(exitFrom, 'DD/MM/YYYY')}`;
  if (exitTo) return `Through ${formatDateOnly(exitTo, 'DD/MM/YYYY')}`;
  return 'All dates in the selected academic year';
}

export function formatReportBirthdayDates({ birthdayFrom, birthdayTo }: RecordsReportInput) {
  return `${formatBirthdayDate(birthdayFrom, 'DD/MM/YYYY')} – ${formatBirthdayDate(birthdayTo, 'DD/MM/YYYY')}`;
}

export function formatReportAdmissionDates({ admissionFrom, admissionTo }: RecordsReportInput) {
  return admissionFrom && admissionTo
    ? `${formatDateOnly(admissionFrom, 'DD/MM/YYYY')} – ${formatDateOnly(admissionTo, 'DD/MM/YYYY')}`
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
export function reportCellValue(column: string, value: string | null) {
  if (!value) return '—';
  if (
    [
      'Aadhaar verification',
      'APAAR verification',
      'APAAR consent',
      'UDISE sync status',
      'Caste certificate verification',
      'Scholarship status',
    ].includes(column)
  )
    return value.replace(/([a-z])([A-Z])/g, '$1 $2');
  return value;
}
export function getStudentReportError(error: unknown, fallback: string) {
  const problem = parseApiProblemDetail(error);
  if (problem.errorCode === 'Students:Records:RestrictedFields')
    return 'The current Student Records policy restricts fields needed by this report.';
  if (problem.errorCode === 'Students:Records:ReportAuthorityChanged')
    return 'The saved report’s data or access has changed. Generate a new report.';
  return problem.detail || fallback;
}
