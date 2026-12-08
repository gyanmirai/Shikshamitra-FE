'use client';

import type { RootState } from 'src/redux/store';
import type { AcademicYear } from 'src/types/school';
import type {
  AdmissionReportJob,
  AdmissionReportRequest,
} from 'src/redux/student/admissions/admission-reports-api';

import { useSelector } from 'react-redux';
import { useState, useEffect } from 'react';
import { Box, Button } from '@mui/material';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import CommonReport from 'src/components/common-report';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { studentPaths, studentPermissions } from 'src/constants/student-menu';
import { useGetAdmissionReportOptionsQuery } from 'src/redux/student/admissions/admission-reports-api';

import AdmissionReportFilters from './admission-report-filters';
import AdmissionReportHistory from './admission-report-history';
import AdmissionReportPreview from './admission-report-preview';
import { recordsQueryUrl } from '../../records/records-url-state';
import {
  reportTypes,
  reportDefinitions,
  isReportAccessError,
  latestReportHistoryUrl,
} from './admission-report-model';

const categories = [
  {
    id: 'admissions',
    name: 'Admissions Reports',
    icon: GlobalIcons.generateReport,
  },
];

export default function AdmissionReports() {
  const owner = useSelector(
    (state: RootState) =>
      `${state.auth.sessionContext?.tenantId ?? ''}:${state.auth.user?.sub ?? ''}`
  );
  const currentYear = useSelector((state: RootState) => state.globalState.currentYear);
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  return (
    <ReportWorkspace
      key={owner}
      owner={owner}
      currentYear={currentYear}
      permissions={permissions}
    />
  );
}

function ReportWorkspace({
  owner,
  currentYear,
  permissions,
}: {
  owner: string;
  currentYear: Partial<AcademicYear>;
  permissions: RootState['auth']['permissions'];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const pickerOpen = params.get('view') === 'picker';
  const [savedJob, setSavedJob] = useState<AdmissionReportJob | null>(null);
  const [previewRequest, setPreviewRequest] = useState<AdmissionReportRequest | null>(null);
  const canAdd = hasGrantedPermission(permissions, studentPermissions.enrollment.reports.generate);
  const savedRequest = pickerOpen ? savedJob?.request : undefined;
  const yearId = savedRequest?.academicYearId ?? currentYear?.id ?? '';
  const options = useGetAdmissionReportOptionsQuery(
    { owner, academicYearId: yearId },
    {
      skip: !yearId,
      refetchOnMountOrArgChange: true,
    }
  );
  const catalogDenied = isReportAccessError(options.error);
  const catalog = catalogDenied ? undefined : options.currentData;
  const permittedTypes = reportTypes.filter((type) => catalog?.reportTypes.includes(type));
  const savedType = pickerOpen ? savedJob?.reportType : undefined;
  const canPreview = permittedTypes.length > 0;
  const canGenerate = Boolean(canAdd && catalog?.canGenerate);
  const pickerTitle = savedRequest
    ? 'Saved Report Filters'
    : canGenerate
      ? 'Generate Report'
      : 'Preview Report';
  const yearName =
    catalog?.academicYearName ??
    (currentYear?.id === yearId ? currentYear?.name : 'Saved report year') ??
    'Selected academic year';
  const activePreview =
    pickerOpen &&
    previewRequest &&
    previewRequest.academicYearId === yearId &&
    permittedTypes.includes(previewRequest.reportType)
      ? previewRequest
      : null;

  useEffect(() => {
    if (!pickerOpen) {
      setSavedJob(null);
      setPreviewRequest(null);
    }
  }, [pickerOpen]);

  const historyHref = recordsQueryUrl(pathname, params.toString(), { view: undefined });
  const pickerHref = recordsQueryUrl(pathname, params.toString(), { view: 'picker' });
  const closePicker = () => router.replace(historyHref, { scroll: false });

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        height: 1,
        minHeight: 0,
        minWidth: 0,
      }}
    >
      <CustomBreadcrumbs
        heading={pickerOpen ? pickerTitle : 'Reports'}
        headingComponent="h1"
        description={
          pickerOpen
            ? 'Choose a report, configure the scope, and preview matching records.'
            : 'View the Excel reports you’ve generated for Admissions.'
        }
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Admissions', href: studentPaths.enrollment.root },
          ...(pickerOpen
            ? [{ name: 'Reports', href: historyHref }, { name: pickerTitle }]
            : [{ name: 'Reports' }]),
        ]}
        isBack={pickerOpen}
        onBack={closePicker}
        action={
          !pickerOpen ? (
            <Button
              component={RouterLink}
              href={pickerHref}
              scroll={false}
              variant="contained"
              size="small"
              disabled={!yearId || options.isFetching || options.isError || !canPreview}
              startIcon={
                <Iconify icon={canGenerate ? GlobalIcons.generateReport : GlobalIcons.eye} />
              }
            >
              {canGenerate || (canAdd && !catalog) ? 'Generate report' : 'Preview report'}
            </Button>
          ) : undefined
        }
      />

      {options.isError && !catalogDenied && (
        <StudentFeedback
          notificationKey="admissions-report-options-error"
          presentation="toast"
          severity="error"
          toastAction={
            <Button size="small" color="inherit" onClick={() => options.refetch()}>
              Retry
            </Button>
          }
        >
          Report configuration could not be loaded.
        </StudentFeedback>
      )}
      {!yearId && (
        <StudentFeedback
          notificationKey="admissions-report-academic-year"
          presentation="inline"
          severity="info"
        >
          Select an academic year to open the report picker.
        </StudentFeedback>
      )}
      {!pickerOpen && (catalogDenied || (catalog && !canPreview)) && (
        <StudentFeedback
          notificationKey="admissions-report-picker-access"
          presentation="inline"
          severity="warning"
        >
          There are no reports available with your access in the selected academic year.
        </StudentFeedback>
      )}

      {pickerOpen ? (
        <Box sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
          {catalogDenied || (savedType && catalog && !permittedTypes.includes(savedType)) ? (
            <EmptyContent title="This report is unavailable with your current access." />
          ) : options.isError && !catalog ? (
            <EmptyContent title="Report configuration unavailable." />
          ) : (
            <CommonReport
              key={`${yearId}-${savedJob?.id ?? 'new'}`}
              categories={permittedTypes.length > 0 ? categories : []}
              initialReportId={savedType}
              isLoading={!catalog && options.isFetching}
              emptyText="No reports are available in this academic year."
              subCategories={permittedTypes.map((type) => ({
                id: type,
                categoryId: categories[0].id,
                ...reportDefinitions[type],
                configurationHelp: reportDefinitions[type].description,
                render: () =>
                  catalog && (
                    <AdmissionReportFilters
                      key={type}
                      reportType={type}
                      yearId={yearId}
                      yearName={yearName}
                      options={catalog}
                      savedRequest={savedType === type ? savedRequest : undefined}
                      onPreview={setPreviewRequest}
                    />
                  ),
              }))}
            />
          )}
        </Box>
      ) : (
        <AdmissionReportHistory
          owner={owner}
          onOpenFilters={(job) => {
            setSavedJob(job);
            router.push(pickerHref, { scroll: false });
          }}
        />
      )}
      {activePreview && (
        <AdmissionReportPreview
          owner={owner}
          request={activePreview}
          canGenerate={canGenerate}
          onClose={() => setPreviewRequest(null)}
          onQueued={() =>
            router.replace(latestReportHistoryUrl(pathname, params.toString()), { scroll: false })
          }
        />
      )}
    </Box>
  );
}
