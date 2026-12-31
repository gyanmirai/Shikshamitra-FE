import type {
  RecordsReportType,
  RecordsReportInput,
  RecordsStudentListFilters,
} from 'src/redux/student/records/student-record-reports-api';
import { formatDateOnly } from 'src/utils/date-only';

export type StudentListFilterKey = Exclude<keyof RecordsStudentListFilters, 'enhanced' | 'minimumAge' | 'maximumAge' | 'includeEmptyDivisions' | 'showClassDivisionBreakdown' | 'lastUdiseExportFrom' | 'lastUdiseExportTo'>;
export const listScopeFields = [
  ['boardId', 'boardIds'],
  ['mediumId', 'mediumIds'],
  ['standardId', 'standardIds'],
  ['divisionId', 'divisionIds'],
] as const;
export type StudentListScopeField = (typeof listScopeFields)[number][1];

const demographicReportTypes = ['ReligionSummary', 'CasteCategorySummary', 'BloodGroupSummary', 'MotherTongueSummary'] as const;

export function isDemographicReport(type: RecordsReportType) {
  return demographicReportTypes.some((report) => report === type);
}

export const enhancedStudentLists = [
  'AddressLabels',
  'StudentContactList',
  'StudentDetailForm',
  'DivisionStudentList',
  'GrNumberStudentList',
  'StudentRegister',
  'StudentRegisterWithAddress',
  'NewStudentAdmissions',
  'BirthdayWishList',
  'LeftStudentList',
  'DivisionStrength',
  'AgeSummary',
  'AgeStudentList',
  'GenderStrength',
  'GenderSummary',
  'AdmissionCategoryList',
  'StudentDataVerification',
  ...demographicReportTypes,
  'UdiseBaseline',
  'GujaratCompliance',
  'IdentityExceptions',
  'EligibilityTracking',
] as const;

export function isEnhancedStudentList(type: RecordsReportType) {
  return enhancedStudentLists.some((report) => report === type);
}

export function initializeStudentListFilters(
  request?: RecordsReportInput
): RecordsStudentListFilters {
  return {
    enhanced: true,
    ...request?.listFilters,
    ...(request?.admissionTrack && !request.listFilters?.admissionTypes ? { admissionTypes: [request.admissionTrack] } : {}),
    ...Object.fromEntries(
      listScopeFields.map(([legacy, field]) => [
        field,
        request?.listFilters?.[field] ?? (request?.[legacy] ? [request[legacy]] : []),
      ])
    ),
  };
}

type FilterDefinition = {
  field: StudentListFilterKey;
  label: string;
  choices: { value: string; label: string }[];
};
const choices = (entries: Record<string, string>) =>
  Object.entries(entries).map(([value, label]) => ({ value, label }));

const addressValues = choices({
  Local: 'Local Address',
  Permanent: 'Permanent Address',
  Missing: 'Missing Address',
});
const addressAvailability: FilterDefinition = {
  field: 'addressAvailability',
  label: 'Address Availability',
  choices: addressValues,
};
const status: FilterDefinition = {
  field: 'statuses',
  label: 'Status',
  choices: choices({
    Enrolled: 'Enrolled',
    Inactive: 'Inactive',
    Left: 'Left',
    Transferred: 'Transferred',
  }),
};
const gender: FilterDefinition = {
  field: 'genders',
  label: 'Gender',
  choices: choices({ Male: 'Male', Female: 'Female', Other: 'Other', NotRecorded: 'Not Recorded' }),
};
const birthDateAvailability: FilterDefinition = {
  field: 'birthDateAvailability',
  label: 'DOB Availability',
  choices: choices({ Recorded: 'Recorded', Missing: 'Missing or Invalid' }),
};

const verificationChoices = choices({ NotProvided: 'Not Provided', Pending: 'Pending', Verified: 'Verified', Rejected: 'Rejected', Mismatch: 'Mismatch', Expired: 'Expired' });
const identityFilters: FilterDefinition[] = [
  { field: 'aadhaarStatuses', label: 'Aadhaar Verification', choices: verificationChoices },
  { field: 'apaarStatuses', label: 'APAAR Verification', choices: verificationChoices },
  { field: 'apaarConsentStatuses', label: 'APAAR Consent', choices: choices({ NotAsked: 'Not Asked', Requested: 'Requested', Granted: 'Granted', Refused: 'Refused', Revoked: 'Revoked' }) },
];
const udiseStatus: FilterDefinition = { field: 'udiseStatuses', label: 'UDISE Sync Status', choices: choices({ NotReady: 'Not Ready', Ready: 'Ready', Exported: 'Exported', Rejected: 'Rejected', NeedsCorrection: 'Needs Correction' }) };
const availability = choices({ Recorded: 'Recorded', Missing: 'Missing' });

export const studentListReportFilters: Partial<Record<RecordsReportType, FilterDefinition[]>> = {
  UdiseBaseline: [
    ...identityFilters, udiseStatus,
    { field: 'penAvailability', label: 'PEN Availability', choices: availability },
    { field: 'udiseCodeAvailability', label: 'UDISE Code Availability', choices: availability },
  ],
  GujaratCompliance: [
    ...identityFilters, udiseStatus,
    { field: 'complianceMissingFields', label: 'Missing Information', choices: choices({ MissingRecord: 'Compliance Record', Aadhaar: 'Aadhaar', Apaar: 'APAAR', Pen: 'PEN', UdiseCode: 'UDISE Code' }) },
  ],
  IdentityExceptions: [
    { field: 'identityIssueTypes', label: 'Issue Type', choices: choices({ MissingRecord: 'Missing Compliance Record', AadhaarVerification: 'Aadhaar Verification', ApaarVerification: 'APAAR Verification', ApaarConsent: 'APAAR Consent' }) },
    ...identityFilters,
  ],
  EligibilityTracking: [
    { field: 'rteStatuses', label: 'RTE Status', choices: choices({ Yes: 'Yes', No: 'No', NotRecorded: 'Not Recorded' }) },
    { field: 'scholarshipStatuses', label: 'Scholarship Status', choices: choices({ NotApplicable: 'Not Applicable', Eligible: 'Eligible', Applied: 'Applied', Approved: 'Approved', Rejected: 'Rejected', Disbursed: 'Disbursed', NotRecorded: 'Not Recorded' }) },
    { field: 'casteCertificateStatuses', label: 'Caste Certificate Verification', choices: verificationChoices },
  ],
  ReligionSummary: [{
    field: 'demographicValues', label: 'Religion',
    choices: choices({ Hinduism: 'Hinduism', Islam: 'Islam', Christianity: 'Christianity', Sikhism: 'Sikhism', Buddhism: 'Buddhism', Jainism: 'Jainism', Judaism: 'Judaism', Zoroastrianism: 'Zoroastrianism', NotRecorded: 'Not Recorded' }),
  }],
  CasteCategorySummary: [{
    field: 'demographicValues', label: 'Caste Category',
    choices: choices({ General: 'General', OBC: 'OBC', SC: 'SC', ST: 'ST', NotRecorded: 'Not Recorded' }),
  }],
  BloodGroupSummary: [{
    field: 'demographicValues', label: 'Blood Group',
    choices: choices({ 'A+': 'A+', 'A-': 'A-', 'B+': 'B+', 'B-': 'B-', 'AB+': 'AB+', 'AB-': 'AB-', 'O+': 'O+', 'O-': 'O-', NotRecorded: 'Not Recorded' }),
  }],
  MotherTongueSummary: [{
    field: 'demographicValues', label: 'Mother Tongue',
    choices: choices({ English: 'English', Hindi: 'Hindi', Gujarati: 'Gujarati', Marathi: 'Marathi', Tamil: 'Tamil', Telugu: 'Telugu', Kannada: 'Kannada', Malayalam: 'Malayalam', Other: 'Other', NotRecorded: 'Not Recorded' }),
  }],
  DivisionStrength: [{ field: 'capacityStatuses', label: 'Capacity Status', choices: choices({ Available: 'Available', Full: 'Full', OverCapacity: 'Over Capacity', Unassigned: 'Unassigned Division' }) }],
  AgeSummary: [birthDateAvailability],
  AgeStudentList: [gender, birthDateAvailability],
  GenderStrength: [gender],
  GenderSummary: [gender],
  AdmissionCategoryList: [{ field: 'admissionTypes', label: 'Admission Type', choices: choices({ General: 'General', Rte: 'RTE', Management: 'Management', Staff: 'Staff', NotRecorded: 'Not Recorded' }) }],
  StudentDataVerification: [{ field: 'verificationIssues', label: 'Missing Details', choices: choices({ GrNumber: 'GR Number', BirthDate: 'Date of Birth', Division: 'Division', PrimaryPhone: 'Primary Phone', Gender: 'Gender', RollNumber: 'Roll Number' }) }],
  LeftStudentList: [
    {
      field: 'exitTypes',
      label: 'Exit Type',
      choices: choices({ Withdraw: 'Withdrawal', Transfer: 'Transfer', Graduate: 'Graduation' }),
    },
  ],
  AddressLabels: [
    {
      ...addressAvailability,
      choices: choices({
        Local: 'Local Address',
        Permanent: 'Permanent Address (Fallback)',
        Missing: 'Missing Address',
      }),
    },
  ],
  StudentContactList: [
    {
      field: 'contactAvailability',
      label: 'Contact Availability',
      choices: choices({ Available: 'Contact Available', Missing: 'Missing Contact' }),
    },
  ],
  StudentDetailForm: [
    {
      field: 'sections',
      label: 'Information Sections',
      choices: choices({
        'Student details': 'Personal Details',
        Placement: 'Academic Details',
        Guardian: 'Guardian',
        Contact: 'Contact',
        Address: 'Address',
      }),
    },
  ],
  DivisionStudentList: [
    gender,
    {
      field: 'rollNumberAvailability',
      label: 'Roll Number Availability',
      choices: choices({ Assigned: 'Assigned', Missing: 'Missing' }),
    },
  ],
  GrNumberStudentList: [
    {
      field: 'grNumberAvailability',
      label: 'GR Number Availability',
      choices: choices({ Assigned: 'Assigned', Missing: 'Missing' }),
    },
  ],
  StudentRegister: [status],
  StudentRegisterWithAddress: [status, addressAvailability],
  NewStudentAdmissions: [
    {
      field: 'admissionTypes',
      label: 'Admission Type',
      choices: choices({
        General: 'General',
        Rte: 'RTE',
        Management: 'Management',
        Staff: 'Staff',
      }),
    },
  ],
};

export function studentListScopeLabels(
  filters: RecordsStudentListFilters,
  options: ScopeOption[],
  field: StudentListScopeField,
  ancestors: ScopeOption[][] = []
) {
  const selected = filters[field] ?? [];
  const allLabels = {
    boardIds: 'All boards',
    mediumIds: 'All mediums',
    standardIds: 'All classes',
    divisionIds: 'All divisions',
  };
  if (!selected.length) return [allLabels[field]];
  const scopeChoices = studentListScopeChoices(options, ancestors);
  return selected.map(
    (id) => scopeChoices.find((option) => option.value === id)?.label ?? 'Saved selection'
  );
}

type ScopeOption = { id: string; name: string; parentId?: string | null };

export function studentListScopeChoices(options: ScopeOption[], ancestors: ScopeOption[][] = []) {
  const counts = new Map<string, number>();
  options.forEach((item) => counts.set(item.name, (counts.get(item.name) ?? 0) + 1));
  return options.map((item) => {
    if ((counts.get(item.name) ?? 0) < 2) return { value: item.id, label: item.name };
    let parent = item.parentId;
    const context = ancestors.flatMap((level) => {
      const option = level.find((candidate) => candidate.id === parent);
      parent = option?.parentId;
      return option ? [option.name] : [];
    });
    return { value: item.id, label: [item.name, ...context].join(' · ') };
  });
}

export function studentListFilterDescriptions(
  type: RecordsReportType,
  filters: RecordsStudentListFilters
) {
  const descriptions = (studentListReportFilters[type] ?? []).flatMap(({ field, label, choices: options }) => {
    const selected = filters[field] ?? [];
    return selected.length
      ? [
          `${label}: ${selected.map((value) => options.find((option) => option.value === value)?.label ?? value).join(', ')}`,
        ]
      : [];
  });
  if (filters.minimumAge != null) descriptions.push(`Minimum age: ${filters.minimumAge}`);
  if (filters.maximumAge != null) descriptions.push(`Maximum age: ${filters.maximumAge}`);
  if (type === 'DivisionStrength') descriptions.push(`Include empty divisions: ${filters.includeEmptyDivisions === false ? 'No' : 'Yes'}`);
  if (isDemographicReport(type)) descriptions.push(`Breakdown: ${filters.showClassDivisionBreakdown ? 'Class & Division' : 'Overall'}`);
  if (filters.lastUdiseExportFrom) descriptions.push(`Last UDISE export from: ${formatDateOnly(filters.lastUdiseExportFrom, 'DD-MM-YYYY')}`);
  if (filters.lastUdiseExportTo) descriptions.push(`Last UDISE export to: ${formatDateOnly(filters.lastUdiseExportTo, 'DD-MM-YYYY')}`);
  return descriptions;
}
