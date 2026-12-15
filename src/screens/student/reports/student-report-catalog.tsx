import type { ReportCategory, ReportSubCategory } from 'src/components/common-report/types';
import type {
  RecordsReportInput,
  StudentListReportType,
  ScopedRecordsReportType,
  StudentSummaryReportType,
} from 'src/redux/student/records/student-record-reports-api';

import ScopedStudentReportForm from './components/ScopedStudentReportForm';
import { complianceReportCatalog } from './student-compliance-report-catalog';
import { scopedStudentReportDefinitions } from './utils/compliance-report-model';

type ReportCategoryId =
  'Student Lists' | 'Birthday & Dates' | 'Summaries' | 'Demographics' | 'Compliance';

export const studentReportCategories: (ReportCategory & { id: ReportCategoryId })[] = [
  { name: 'Student Lists', id: 'Student Lists', icon: 'mdi:account-multiple-outline' },
  { name: 'Birthday & Dates', id: 'Birthday & Dates', icon: 'mdi:calendar-star-outline' },
  { name: 'Summaries', id: 'Summaries', icon: 'mdi:chart-box-outline' },
  { name: 'Demographics', id: 'Demographics', icon: 'mdi:account-group-outline' },
  { name: 'Compliance', id: 'Compliance', icon: 'mdi:file-check-outline' },
];

const reports: [
  StudentSummaryReportType | StudentListReportType,
  Exclude<ReportCategoryId, 'Compliance'>,
  string,
][] = [
  ['AddressLabels', 'Student Lists', 'address-label-report'],
  ['StudentContactList', 'Student Lists', 'student-contact-list'],
  ['StudentDetailForm', 'Student Lists', 'student-detail-information-form'],
  ['DivisionStudentList', 'Student Lists', 'student-list-division-wise'],
  ['GrNumberStudentList', 'Student Lists', 'student-list-id-wise'],
  ['StudentRegister', 'Student Lists', 'student-register'],
  ['StudentRegisterWithAddress', 'Student Lists', 'student-register-with-address'],
  ['NewStudentAdmissions', 'Student Lists', 'new-student-admission-report'],
  ['BirthdayWishList', 'Birthday & Dates', 'all-birthday-wish-list'],
  ['LeftStudentList', 'Birthday & Dates', 'left-student-list'],
  ['DivisionStrength', 'Summaries', 'student-strength-division-wise'],
  ['AgeSummary', 'Summaries', 'age-wise-summary'],
  ['AgeStudentList', 'Summaries', 'agewise-list'],
  ['GenderStrength', 'Summaries', 'genderwise-student-strength'],
  ['GenderSummary', 'Summaries', 'genderwise-summary'],
  ['AdmissionCategoryList', 'Summaries', 'admission-categorywise-list'],
  ['StudentDataVerification', 'Summaries', 'verify-student-data'],
  ['ReligionSummary', 'Demographics', 'religion-wise-report'],
  ['CasteCategorySummary', 'Demographics', 'caste-category-wise-report'],
  ['BloodGroupSummary', 'Demographics', 'blood-group-wise-report'],
  ['MotherTongueSummary', 'Demographics', 'mother-tongue-wise-report'],
];

export function studentReportCatalog({
  savedRequest,
  queueBusy,
  onQueue,
}: {
  savedRequest?: RecordsReportInput;
  queueBusy: boolean;
  onQueue: (request: RecordsReportInput, previewed?: boolean) => Promise<void>;
}): (ReportSubCategory & { reportType: ScopedRecordsReportType })[] {
  const renderReport = (reportType: ScopedRecordsReportType) => (
    <ScopedStudentReportForm
      key={reportType}
      reportType={reportType}
      savedRequest={savedRequest?.reportType === reportType ? savedRequest : undefined}
      queueBusy={queueBusy}
      onQueue={onQueue}
    />
  );
  return [
    ...reports.map(([reportType, categoryId, id]) => ({
      reportType,
      name: scopedStudentReportDefinitions[reportType].title,
      description: scopedStudentReportDefinitions[reportType].description,
      configurationHelp: scopedStudentReportDefinitions[reportType].description,
      id,
      categoryId,
      icon: '',
      render: () => renderReport(reportType),
    })),
    ...complianceReportCatalog(renderReport),
  ];
}
