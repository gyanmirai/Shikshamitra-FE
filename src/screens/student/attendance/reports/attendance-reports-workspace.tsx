'use client';

import type { RootState } from 'src/redux/store';
import type { AttendanceReportJob } from 'src/redux/student/attendance-management/report-api';

import { useState } from 'react';
import { useSelector } from 'react-redux';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { RouterLink } from 'src/routes/components';
import CommonReport from 'src/components/common-report';
import { useRouter, useSearchParams } from 'next/navigation';
import { hasGrantedPermission } from 'src/utils/permissions';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { studentPaths, studentPermissions } from 'src/constants/student-menu';
import { Box, Stack, Button, Typography, CircularProgress } from '@mui/material';
import { attendanceLiveRegisterHref } from 'src/constants/attendance-report-links';

import AttendanceReportScreen from './index';
import { recordsQueryUrl } from '../../records/records-url-state';
import { readAttendanceReportView } from './attendance-report-view';
import { useAttendanceReportQueue } from './use-attendance-report-queue';
import AttendanceReportHistory from './components/attendance-report-history';
import { AttendanceAiReportButton } from './components/AttendanceAiReportButton';
import AttendanceRegisterConfiguration from './components/attendance-register-configuration';
import {
  registerReportType,
  attendancePickerHref,
  attendanceHistoryHref,
  attendanceReportTypes,
  readAttendanceReportType,
  attendanceReportDefinitions,
} from './attendance-report-model';

const categories = [
  { id: 'registers', name: 'Attendance Registers', icon: 'mdi:clipboard-check-outline' },
  { id: 'daily-summaries', name: 'Daily Summaries', icon: 'mdi:chart-box-outline' },
  { id: 'monthly-summaries', name: 'Monthly Summaries', icon: 'mdi:calendar-month-outline' },
];

export default function AttendanceReportsWorkspace() {
  const view = readAttendanceReportView(useSearchParams());
  const owner = useSelector(
    (state: RootState) =>
      `${state.auth.sessionContext?.tenantId ?? ''}:${state.auth.user?.sub ?? ''}`
  );

  return view === 'register' ? (
    <AttendanceReportScreen />
  ) : (
    <GeneratedAttendanceReports key={owner} owner={owner} pickerOpen={view === 'picker'} />
  );
}

function GeneratedAttendanceReports({ owner, pickerOpen }: { owner: string; pickerOpen: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const permissions = useSelector((state: RootState) => state.auth.permissions);
  const canGenerate = hasGrantedPermission(
    permissions,
    studentPermissions.attendance.generateReports
  );
  const [recentJob, setRecentJob] = useState<AttendanceReportJob | null>(null);
  const pickerTitle = canGenerate ? 'Generate Report' : 'Preview Report';
  const home = studentPaths.attendance.reports;
  const historyHref = attendanceHistoryHref(params.get('history') ?? '');
  const initialReportType = readAttendanceReportType(params.get('report')) ?? registerReportType;
  const { busy, queue } = useAttendanceReportQueue(owner, (job) => {
    setRecentJob(job);
    router.replace(home, { scroll: false });
  });
  const openingHistory = recentJob !== null;
  const navigationLocked = busy || (pickerOpen && openingHistory);

  return (
    <Stack sx={{ height: 1, gap: 1, minHeight: 0, minWidth: 0 }}>
      <CustomBreadcrumbs
        heading={pickerOpen ? pickerTitle : 'Generated Reports'}
        headingComponent="h1"
        description={
          pickerOpen
            ? 'Choose the attendance scope to preview records or queue an export.'
            : 'View the PDF and Excel attendance reports you’ve generated.'
        }
        links={[
          { name: 'Student', href: studentPaths.dashboard },
          { name: 'Attendance', href: studentPaths.attendance.markAttendance },
          ...(pickerOpen
            ? [
                { name: 'Reports', href: navigationLocked ? undefined : historyHref },
                { name: pickerTitle },
              ]
            : [{ name: 'Reports' }]),
        ]}
        isBack={pickerOpen}
        onBack={() => {
          if (!navigationLocked) router.replace(historyHref, { scroll: false });
        }}
      />
      {(busy || openingHistory) && (
        <Stack role="status" direction="row" alignItems="center" gap={1}>
          <CircularProgress size={16} aria-hidden="true" />
          <Typography variant="body2" color="text.secondary">
            {openingHistory ? 'Opening report history…' : 'Queueing report…'}
          </Typography>
        </Stack>
      )}
      {pickerOpen ? (
        <Box inert={navigationLocked} sx={{ flex: 1, minHeight: 0, minWidth: 0 }}>
          <CommonReport
            animateSelection
            fitConfiguration
            categories={categories}
            initialReportId={initialReportType}
            synchronizeSelection
            onReportChange={(report) => {
              if (!report) return;
              const target = report.id === registerReportType ? undefined : report.id;
              if ((params.get('report') ?? undefined) !== target) {
                router.replace(recordsQueryUrl(home, params.toString(), { report: target }), {
                  scroll: false,
                });
              }
            }}
            subCategories={attendanceReportTypes.map((reportType) => {
              const { categoryId, name, description, icon } =
                attendanceReportDefinitions[reportType];
              return {
                id: reportType,
                categoryId,
                name,
                description,
                configurationHelp: description,
                icon,
                render: () => (
                  <AttendanceRegisterConfiguration
                    key={reportType}
                    owner={owner}
                    reportType={reportType}
                    busy={navigationLocked}
                    onQueue={canGenerate ? queue : undefined}
                  />
                ),
              };
            })}
          />
        </Box>
      ) : (
        <AttendanceReportHistory
          owner={owner}
          canGenerate={canGenerate}
          recentJob={recentJob}
          onHistoryLoaded={() => setRecentJob(null)}
          actions={
            <>
              <Button
                component={RouterLink}
                href={attendanceLiveRegisterHref()}
                size="small"
                variant="outlined"
                startIcon={<Iconify icon="mdi:clipboard-text-outline" />}
              >
                Live Register
              </Button>
              <AttendanceAiReportButton />
              <Button
                component={RouterLink}
                href={attendancePickerHref(undefined, params)}
                size="small"
                variant="contained"
                startIcon={<Iconify icon={canGenerate ? GlobalIcons.report : 'mdi:eye-outline'} />}
              >
                {canGenerate ? 'Generate report' : 'Preview report'}
              </Button>
            </>
          }
        />
      )}
    </Stack>
  );
}
