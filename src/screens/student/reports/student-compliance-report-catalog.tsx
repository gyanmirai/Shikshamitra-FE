import type { ReactElement } from 'react';
import type { ReportSubCategory } from 'src/components/common-report/types';
import type { ComplianceReportType } from 'src/redux/student/records/student-record-reports-api';

import { complianceReportDefinitions } from './utils/compliance-report-model';

const reports: [ComplianceReportType, string, string][] = [
  [
    'UdiseBaseline',
    'generic-udise-student-export',
    'Review UDISE+ sync status and missing student identifiers',
  ],
  [
    'GujaratCompliance',
    'gujarat-gseb-student-compliance-report',
    'Review GSEB student compliance and verification status',
  ],
  [
    'IdentityExceptions',
    'aadhaar-apaar-exception-report',
    'Review identity verification and consent issues for follow-up',
  ],
  [
    'EligibilityTracking',
    'rte-scholarship-caste-certificate-tracking-report',
    'Review recorded RTE, scholarship and caste certificate status',
  ],
];

export function complianceReportCatalog(
  renderReport: (reportType: ComplianceReportType) => ReactElement
): (ReportSubCategory & { reportType: ComplianceReportType })[] {
  return reports.map(([reportType, id, description]) => ({
    id,
    reportType,
    name: complianceReportDefinitions[reportType].title,
    description,
    configurationHelp: description,
    categoryId: 'Compliance',
    icon: '',
    render: () => renderReport(reportType),
  }));
}
