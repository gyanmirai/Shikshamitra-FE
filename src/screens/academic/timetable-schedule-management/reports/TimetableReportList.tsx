'use client';

import type { RootState } from 'src/redux/store';
import type { AcademicReportExportJobResponse } from 'src/redux/academicAPI/AcademicReportApi';

import { useMemo } from 'react';
import { Add } from '@mui/icons-material';
import { useSelector } from 'react-redux';
import { useBoolean } from 'src/hooks/use-boolean';
import { Box, Stack, Button } from '@mui/material';
import { hasGrantedPermission } from 'src/utils/permissions';
import CustomizableTable from 'src/components/customizabaleTable';
import { academicPermissions } from 'src/constants/academic-menu';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { TimetableReportApiTypeMap } from 'src/enums/timetable-reports';
import { reportActionColumn } from 'src/screens/academic/components/reportActionColumn';
import { academicReportColumns } from 'src/screens/academic/components/academic-report-columns';
import { useAcademicReportHistory } from 'src/screens/academic/components/reports/useAcademicReportHistory';
import CurriculumReportPreviewDrawer from 'src/screens/academic/curriculum-management/reports/CurriculumReportPreviewDrawer';

import TimetableReports from './TimetableReports';
import { TimetableAiReportButton } from './TimetableAiReportButton';

const TimetableReportList = () => {
  const addReportDialog = useBoolean(false);
  const { permissions } = useSelector((state: RootState) => state.auth);

  const canAdd = hasGrantedPermission(permissions, `${academicPermissions.timetable.reports}.Add`);

  const {
    downloadingJobId,
    handleDownload,
    exportsData,
    isExportsLoading,
    previewOpen,
    setPreviewOpen,
    selectedReportRequest,
    selectedReportTitle,
    previewExportJobId,
    handleView,
  } = useAcademicReportHistory();

  const rows = useMemo(() => {
    const allExports = Array.isArray(exportsData) ? exportsData : [];
    const timetableReportTypes = Object.values(TimetableReportApiTypeMap);
    return allExports.filter(
      (job: AcademicReportExportJobResponse) =>
        timetableReportTypes.includes(job.reportType) ||
        (job.isDynamic && job.module === 'Timetable')
    );
  }, [exportsData]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {!addReportDialog.value && (
        <CustomBreadcrumbs
          sx={{ mb: 1 }}
          heading="Reports"
          description="View and manage generated timetable reports"
          links={[
            { name: 'Academics', href: '/academic/dashboard/' },
            {
              name: 'Timetable',
            },
            { name: 'Reports' },
          ]}
          action={
            canAdd ? (
              <Stack direction="row" spacing={1}>
                <TimetableAiReportButton />
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Add />}
                  onClick={addReportDialog.onTrue}
                >
                  Add Report
                </Button>
              </Stack>
            ) : null
          }
        />
      )}

      {addReportDialog.value ? (
        <TimetableReports addReportDialog={addReportDialog} />
      ) : (
        <CustomizableTable
          tableTitle="Timetable Reports"
          noDataText="No generated reports yet."
          tableId="timetable-reports"
          isLoading={isExportsLoading}
          data={rows}
          columns={[
            ...academicReportColumns,
            reportActionColumn(canAdd, downloadingJobId, handleView, handleDownload),
          ]}
        />
      )}
      <CurriculumReportPreviewDrawer
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        reportRequest={selectedReportRequest}
        reportTitle={selectedReportTitle}
        existingExportJobId={previewExportJobId}
      />
    </Box>
  );
};

export default TimetableReportList;
