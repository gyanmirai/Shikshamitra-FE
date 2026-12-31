export enum StudentRecordsReportTitle {
  // ── Student Lists ─────────────────────────────────────────────────────────
  AddressLabelReport,
  StudentContactList,
  StudentDetailInformationForm,
  StudentListDivisionWiseSerialNo,
  StudentListIDNoWise,
  StudentRegister,
  StudentRegisterWithAddress,
  NewStudentAdmissionReport,

  // ── Birthday & Dates ──────────────────────────────────────────────────────
  AllBirthdayWishListReport,
  LeftStudentList,

  // ── Summaries ─────────────────────────────────────────────────────────────
  StudentStrengthDivisionWiseSummary,
  AgeWiseSummary,
  AgewiseList,
  GenderwiseStudentStrengthSummary,
  GenderwiseSummary,
  AdmissionCategorywiseList,
  VerifyStudentData,

  // ── Demographics ──────────────────────────────────────────────────────────
  ReligionWiseReport,
  CasteCategoryWiseReport,
  BloodGroupWiseReport,
  MotherTongueWiseReport,

  // ── Compliance ────────────────────────────────────────────────────────────
  GenericUdiseStudentExport,
  GujaratGsebStudentComplianceReport,
  AadhaarApaarExceptionReport,
  RteScholarshipCasteCertificateTrackingReport,

  // ── Attendance ────────────────────────────────────────────────────────────
  DailyStrengthGenderWiseSummary,
  DailyStrengthAttendanceSummary,
  MonthlyAttendanceSummary,
  MonthlyAttendanceRegister,
  MonthlyStrengthSummary,
  StudentAbsentDaysReport,
  AbsentDaysReportDateRange,
  MonthlyStrengthReportDateRange,
}

// ─── Category identifiers (match CommonReport category IDs) ──────────────────

export const StudentRecordsReportCategory = {
  StudentLists: 'Student Lists',
  BirthdayAndDates: 'Birthday & Dates',
  Summaries: 'Summaries',
  Demographics: 'Demographics',
  Compliance: 'Compliance',
  Attendance: 'Attendance',
} as const;

// ─── API type-string map ──────────────────────────────────────────────────────
/**
 * Maps each StudentRecordsReportTitle enum value to the API `reportType`
 * string that the backend Student Report API expects.
 */
export const StudentRecordsReportApiTypeMap: Record<StudentRecordsReportTitle, string> = {
  // Student Lists
  [StudentRecordsReportTitle.AddressLabelReport]: 'Address Label Report',
  [StudentRecordsReportTitle.StudentContactList]: 'Student Contact List',
  [StudentRecordsReportTitle.StudentDetailInformationForm]: 'Student Detail Information Form',
  [StudentRecordsReportTitle.StudentListDivisionWiseSerialNo]:
    'Student List - Division Wise Serial No',
  [StudentRecordsReportTitle.StudentListIDNoWise]: 'Student List - ID No Wise',
  [StudentRecordsReportTitle.StudentRegister]: 'Student Register',
  [StudentRecordsReportTitle.StudentRegisterWithAddress]: 'Student Register With Address',
  [StudentRecordsReportTitle.NewStudentAdmissionReport]: 'New Student Admission Report',

  // Birthday & Dates
  [StudentRecordsReportTitle.AllBirthdayWishListReport]: 'Student Birthdays',
  [StudentRecordsReportTitle.LeftStudentList]: 'Student Exits',

  // Summaries
  [StudentRecordsReportTitle.StudentStrengthDivisionWiseSummary]:
    'Class & Division Strength',
  [StudentRecordsReportTitle.AgeWiseSummary]: 'Age Distribution',
  [StudentRecordsReportTitle.AgewiseList]: 'Student Age List',
  [StudentRecordsReportTitle.GenderwiseStudentStrengthSummary]:
    'Gender by Class & Division',
  [StudentRecordsReportTitle.GenderwiseSummary]: 'Gender Distribution',
  [StudentRecordsReportTitle.AdmissionCategorywiseList]: 'Students by Admission Type',
  [StudentRecordsReportTitle.VerifyStudentData]: 'Student Data Quality',

  // Demographics
  [StudentRecordsReportTitle.ReligionWiseReport]: 'Religion Distribution',
  [StudentRecordsReportTitle.CasteCategoryWiseReport]: 'Caste Category Distribution',
  [StudentRecordsReportTitle.BloodGroupWiseReport]: 'Blood Group Distribution',
  [StudentRecordsReportTitle.MotherTongueWiseReport]: 'Mother Tongue Distribution',

  // Compliance
  [StudentRecordsReportTitle.GenericUdiseStudentExport]: 'UDISE+ Student Status',
  [StudentRecordsReportTitle.GujaratGsebStudentComplianceReport]:
    'GSEB Compliance',
  [StudentRecordsReportTitle.AadhaarApaarExceptionReport]: 'Aadhaar & APAAR Issues',
  [StudentRecordsReportTitle.RteScholarshipCasteCertificateTrackingReport]:
    'Benefits & Certificates',

  // Attendance
  [StudentRecordsReportTitle.DailyStrengthGenderWiseSummary]: 'Daily Strength & Gender Summary',
  [StudentRecordsReportTitle.DailyStrengthAttendanceSummary]: 'Daily Strength & Attendance',
  [StudentRecordsReportTitle.MonthlyAttendanceSummary]: 'Monthly Attendance Summary',
  [StudentRecordsReportTitle.MonthlyAttendanceRegister]: 'Monthly Attendance Register',
  [StudentRecordsReportTitle.MonthlyStrengthSummary]: 'Monthly Strength Report',
  [StudentRecordsReportTitle.StudentAbsentDaysReport]: 'Student Absent Days Report',
  [StudentRecordsReportTitle.AbsentDaysReportDateRange]: 'Absent Days Report (Date Range)',
  [StudentRecordsReportTitle.MonthlyStrengthReportDateRange]:
    'Monthly Strength Report (Date Range)',
};

// ─── Ordered options list ─────────────────────────────────────────────────────
/**
 * Ordered list of { name, label } used to look up the human-readable title
 * for a given StudentRecordsReportTitle enum value.
 */
export const StudentRecordsReportTitleOptions: {
  name: StudentRecordsReportTitle;
  label: string;
}[] = [
  // Student Lists
  { name: StudentRecordsReportTitle.AddressLabelReport, label: 'Address Label Report' },
  { name: StudentRecordsReportTitle.StudentContactList, label: 'Student Contact List' },
  {
    name: StudentRecordsReportTitle.StudentDetailInformationForm,
    label: 'Student Detail Information Form',
  },
  {
    name: StudentRecordsReportTitle.StudentListDivisionWiseSerialNo,
    label: 'Student List – Division Wise Serial No',
  },
  { name: StudentRecordsReportTitle.StudentListIDNoWise, label: 'Student List – ID No Wise' },
  { name: StudentRecordsReportTitle.StudentRegister, label: 'Student Register' },
  {
    name: StudentRecordsReportTitle.StudentRegisterWithAddress,
    label: 'Student Register With Address',
  },
  {
    name: StudentRecordsReportTitle.NewStudentAdmissionReport,
    label: 'New Student Admission Report',
  },

  // Birthday & Dates
  {
    name: StudentRecordsReportTitle.AllBirthdayWishListReport,
    label: 'Student Birthdays',
  },
  { name: StudentRecordsReportTitle.LeftStudentList, label: 'Student Exits' },

  // Summaries
  {
    name: StudentRecordsReportTitle.StudentStrengthDivisionWiseSummary,
    label: 'Class & Division Strength',
  },
  { name: StudentRecordsReportTitle.AgeWiseSummary, label: 'Age Distribution' },
  { name: StudentRecordsReportTitle.AgewiseList, label: 'Student Age List' },
  {
    name: StudentRecordsReportTitle.GenderwiseStudentStrengthSummary,
    label: 'Gender by Class & Division',
  },
  { name: StudentRecordsReportTitle.GenderwiseSummary, label: 'Gender Distribution' },
  {
    name: StudentRecordsReportTitle.AdmissionCategorywiseList,
    label: 'Students by Admission Type',
  },
  { name: StudentRecordsReportTitle.VerifyStudentData, label: 'Student Data Quality' },

  // Demographics
  { name: StudentRecordsReportTitle.ReligionWiseReport, label: 'Religion Distribution' },
  {
    name: StudentRecordsReportTitle.CasteCategoryWiseReport,
    label: 'Caste Category Distribution',
  },
  { name: StudentRecordsReportTitle.BloodGroupWiseReport, label: 'Blood Group Distribution' },
  { name: StudentRecordsReportTitle.MotherTongueWiseReport, label: 'Mother Tongue Distribution' },

  // Compliance
  {
    name: StudentRecordsReportTitle.GenericUdiseStudentExport,
    label: 'UDISE+ Student Status',
  },
  {
    name: StudentRecordsReportTitle.GujaratGsebStudentComplianceReport,
    label: 'GSEB Compliance',
  },
  {
    name: StudentRecordsReportTitle.AadhaarApaarExceptionReport,
    label: 'Aadhaar & APAAR Issues',
  },
  {
    name: StudentRecordsReportTitle.RteScholarshipCasteCertificateTrackingReport,
    label: 'Benefits & Certificates',
  },

  // Attendance
  {
    name: StudentRecordsReportTitle.DailyStrengthGenderWiseSummary,
    label: 'Daily Strength & Gender Summary',
  },
  {
    name: StudentRecordsReportTitle.DailyStrengthAttendanceSummary,
    label: 'Daily Strength & Attendance',
  },
  {
    name: StudentRecordsReportTitle.MonthlyAttendanceSummary,
    label: 'Monthly Attendance Summary',
  },
  {
    name: StudentRecordsReportTitle.MonthlyAttendanceRegister,
    label: 'Monthly Attendance Register',
  },
  {
    name: StudentRecordsReportTitle.MonthlyStrengthSummary,
    label: 'Monthly Strength Report',
  },
  {
    name: StudentRecordsReportTitle.StudentAbsentDaysReport,
    label: 'Student Absent Days Report',
  },
  {
    name: StudentRecordsReportTitle.AbsentDaysReportDateRange,
    label: 'Absent Days Report (Date Range)',
  },
  {
    name: StudentRecordsReportTitle.MonthlyStrengthReportDateRange,
    label: 'Monthly Strength Report (Date Range)',
  },
];
