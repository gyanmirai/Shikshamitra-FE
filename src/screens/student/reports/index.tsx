'use client';

import type { RootState } from 'src/redux/store';
import type { RecordsReportJob } from 'src/redux/student/records/student-record-reports-api';

import { useSelector } from 'react-redux';
import { useState, useEffect } from 'react';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import CommonReport from 'src/components/common-report';
import { studentPaths } from 'src/constants/student-menu';
import { hasGrantedPermission } from 'src/utils/permissions';
import { StudentFeedback } from 'src/components/student-feedback';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { Box, Stack, Button, Typography, CircularProgress } from '@mui/material';

import { recordsQueryUrl } from '../records/records-url-state';
import StudentReportHistory from './components/StudentReportHistory';
import { studentReportJobFormat } from './utils/student-report-file';
import { useStudentReportQueue } from './hooks/use-student-report-queue';
import { studentReportCatalog, studentReportCategories } from './student-report-catalog';
import { StudentRecordsAiReportButton } from './components/StudentRecordsAiReportButton';

export default function StudentReportsScreen() {
  const owner = useSelector(
    (state: RootState) =>
      `${state.auth.sessionContext?.tenantId ?? ''}:${state.auth.user?.sub ?? ''}`
  );
  const currentYearId = useSelector((state: RootState) => state.globalState.currentYear?.id);
  const permissions = useSelector((state: RootState) => state.auth.permissions);

  return (
    <StudentReportsWorkspace
      key={owner}
      owner={owner}
      currentYearId={currentYearId}
      permissions={permissions}
    />
  );
}

function StudentReportsWorkspace({
  owner,
  currentYearId,
  permissions,
}: {
  owner: string;
  currentYearId?: string;
  permissions: RootState['auth']['permissions'];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const pickerOpen = params.get('view') === 'picker';
  const [savedJob, setSavedJob] = useState<RecordsReportJob | null>(null);
  const [recentJob, setRecentJob] = useState<RecordsReportJob | null>(null);
  const [openingHistory, setOpeningHistory] = useState(false);
  const savedRequest =
    pickerOpen && savedJob
      ? { ...savedJob.request, format: studentReportJobFormat(savedJob) }
      : undefined;
  const yearId = savedRequest?.academicYearId ?? currentYearId;
  const canView = hasGrantedPermission(permissions, 'Students.Records.Reports.View');
  const canGenerate = hasGrantedPermission(permissions, 'Students.Records.Reports.Add');
  const pickerTitle = savedRequest
    ? 'Saved Report Filters'
    : canGenerate
      ? 'Generate Report'
      : 'Preview Report';
  const historyHref = recordsQueryUrl(pathname, params.toString(), { view: undefined });
  const pickerHref = recordsQueryUrl(pathname, params.toString(), { view: 'picker' });
  const { queueReport, isQueueing } = useStudentReportQueue({
    owner,
    yearId: pickerOpen ? currentYearId : undefined,
    savedRequest,
    permissions,
    onQueued: (job) => {
      setRecentJob(job);
      setOpeningHistory(true);
      router.replace(
        recordsQueryUrl(pathname, params.toString(), {
          view: undefined,
          page: undefined,
          type: undefined,
          search: undefined,
          sort: undefined,
          direction: undefined,
        }),
        { scroll: false }
      );
    },
  });
  const queueBusy = isQueueing || (pickerOpen && openingHistory);
  const catalog = studentReportCatalog({ savedRequest, queueBusy, onQueue: queueReport });

  useEffect(() => {
    if (!pickerOpen) {
      setSavedJob(null);
      setOpeningHistory(false);
    }
  }, [pickerOpen]);

  return (
    <Box
      sx={{
        height: 1,
        minHeight: 0,
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
      }}
    >
      <CustomBreadcrumbs
        heading={pickerOpen ? pickerTitle : 'Reports'}
        headingComponent="h1"
        description={
          pickerOpen
            ? 'Choose a report and configure its filters to preview records or queue an export.'
            : 'View the PDF and Excel reports you’ve generated for Student Records.'
        }
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Student Records', href: studentPaths.records.root },
          ...(pickerOpen
            ? [
                { name: 'Reports', href: queueBusy ? undefined : historyHref },
                { name: pickerTitle },
              ]
            : [{ name: 'Reports' }]),
        ]}
        isBack={pickerOpen}
        onBack={() => {
          if (!queueBusy) router.replace(historyHref, { scroll: false });
        }}
      />
      {queueBusy && (
        <Stack role="status" direction="row" alignItems="center" spacing={1}>
          <CircularProgress size={16} aria-hidden="true" />
          <Typography variant="body2" color="text.secondary">
            {openingHistory ? 'Opening report history…' : 'Queueing report…'}
          </Typography>
        </Stack>
      )}
      {canView && !yearId && (
        <StudentFeedback
          notificationKey="student-records-report-academic-year"
          presentation="inline"
          severity="info"
        >
          Select an academic year to open the report picker.
        </StudentFeedback>
      )}
      {pickerOpen && canView && yearId ? (
        <Box inert={queueBusy} sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
          <CommonReport
            animateSelection
            fitConfiguration
            key={`${yearId}-${savedJob?.id ?? 'new'}`}
            categories={studentReportCategories}
            initialReportId={
              catalog.find((report) => report.reportType === savedRequest?.reportType)?.id
            }
            subCategories={catalog}
          />
        </Box>
      ) : (
        <StudentReportHistory
          actions={
            !pickerOpen && (
              <>
                <StudentRecordsAiReportButton />
                <Button
                  variant="contained"
                  size="small"
                  disabled={!canView || !yearId}
                  onClick={() => router.push(pickerHref, { scroll: false })}
                  startIcon={<Iconify icon={canGenerate ? GlobalIcons.report : 'mdi:eye-outline'} />}
                >
                  {canGenerate ? 'Generate report' : 'Preview report'}
                </Button>
              </>
            )
          }
          recentJob={recentJob}
          onHistoryLoaded={() => setRecentJob(null)}
          onOpenFilters={(job) => {
            setSavedJob(job);
            router.push(pickerHref, { scroll: false });
          }}
        />
      )}
    </Box>
  );
}
