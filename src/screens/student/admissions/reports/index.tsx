'use client';

import type { RootState } from 'src/redux/store';
import type { AcademicYear } from 'src/types/school';
import type {
  AdmissionReportJob,
  AdmissionReportRequest,
} from 'src/redux/student/admissions/admission-reports-api';

import { useSelector } from 'react-redux';
import { useState, useEffect } from 'react';
import CommonReport from 'src/components/common-report';
import { EmptyContent } from 'src/components/empty-content';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { studentPaths, studentPermissions } from 'src/constants/student-menu';
import { Box, Stack, Button, Typography, CircularProgress } from '@mui/material';
import { useGetAdmissionReportOptionsQuery } from 'src/redux/student/admissions/admission-reports-api';
import StudentReportGenerateButton from '../../components/student-report-generate-button';

import AdmissionReportFilters from './admission-report-filters';
import AdmissionReportHistory from './admission-report-history';
import AdmissionReportPreview from './admission-report-preview';
import { recordsQueryUrl } from '../../records/records-url-state';
import { useAdmissionReportQueue } from './use-admission-report-queue';
import {
  reportTypes,
  reportDefinitions,
  isReportAccessError,
  admissionReportScope,
  latestReportHistoryUrl,
} from './admission-report-model';

const categories = [
  {
    id: 'admissions',
    name: 'Admissions Reports',
    icon: 'mdi:file-document-multiple-outline',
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
  const [recentJob, setRecentJob] = useState<AdmissionReportJob | null>(null);
  const [openingHistory, setOpeningHistory] = useState(false);
  const [previewRequest, setPreviewRequest] = useState<AdmissionReportRequest | null>(null);
  const canAdd = hasGrantedPermission(permissions, studentPermissions.enrollment.reports.generate);
  const savedRequest =
    pickerOpen && savedJob
      ? { ...savedJob.request, format: savedJob.format ?? savedJob.request.format ?? 'excel' }
      : undefined;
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
      setOpeningHistory(false);
      setSavedJob(null);
      setPreviewRequest(null);
    }
  }, [pickerOpen]);

  const historyHref = recordsQueryUrl(pathname, params.toString(), { view: undefined });
  const pickerHref = recordsQueryUrl(pathname, params.toString(), { view: 'picker' });
  const { queueReport, isQueueing } = useAdmissionReportQueue({
    owner,
    scope: pickerOpen ? yearId : null,
    onQueued: (job) => {
      setRecentJob(job);
      setOpeningHistory(true);
      router.replace(latestReportHistoryUrl(pathname, params.toString()), { scroll: false });
    },
  });
  const queueBusy = isQueueing || (pickerOpen && openingHistory);
  const closePicker = () => {
    if (!queueBusy) router.replace(historyHref, { scroll: false });
  };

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
            ? 'Choose a report and configure its filters to preview records or queue an export.'
            : 'View the PDF and Excel reports you’ve generated for Admissions.'
        }
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Admissions', href: studentPaths.enrollment.root },
          ...(pickerOpen
            ? [
                { name: 'Reports', href: queueBusy ? undefined : historyHref },
                { name: pickerTitle },
              ]
            : [{ name: 'Reports' }]),
        ]}
        isBack={pickerOpen}
        onBack={closePicker}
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

      {queueBusy && (
        <Stack role="status" direction="row" alignItems="center" spacing={1}>
          <CircularProgress size={16} aria-hidden="true" />
          <Typography variant="body2" color="text.secondary">
            {openingHistory ? 'Opening report history…' : 'Queueing report…'}
          </Typography>
        </Stack>
      )}

      {pickerOpen ? (
        <Box inert={queueBusy} sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
          {catalogDenied || (savedType && catalog && !permittedTypes.includes(savedType)) ? (
            <EmptyContent title="This report is unavailable with your current access." />
          ) : options.isError && !catalog ? (
            <EmptyContent title="Report configuration unavailable." />
          ) : (
            <CommonReport
              fitConfiguration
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
                      owner={owner}
                      savedRequest={savedType === type ? savedRequest : undefined}
                      onPreview={setPreviewRequest}
                      onQueue={canGenerate ? queueReport : undefined}
                      isQueueing={queueBusy}
                    />
                  ),
              }))}
            />
          )}
        </Box>
      ) : (
        <AdmissionReportHistory
          actions={
            <StudentReportGenerateButton
              canGenerate={canGenerate}
              href={pickerHref}
              disabled={!yearId || options.isFetching || options.isError || !canPreview}
            />
          }
          owner={owner}
          canGenerate={canAdd}
          recentJob={recentJob}
          onHistoryLoaded={() => setRecentJob(null)}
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
          scopeText={
            (activePreview.reportType === 'Decisions' ||
              activePreview.reportType === 'Documents' ||
              activePreview.reportType === 'Overview') &&
            catalog
              ? admissionReportScope(activePreview, catalog, yearName)
              : undefined
          }
          allowDecisionQueueSelection
          onQueue={canGenerate ? (request) => queueReport(request, true) : undefined}
          isQueueing={queueBusy}
          onClose={() => setPreviewRequest(null)}
        />
      )}
    </Box>
  );
}
