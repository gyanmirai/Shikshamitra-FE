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
import { HomeworkReportApiTypeMap } from 'src/enums/homework-wise-reports';
import { AssignmentReportApiTypeMap } from 'src/enums/assignment-wise-report';
import { reportActionColumn } from 'src/screens/academic/components/reportActionColumn';
import { academicReportColumns } from 'src/screens/academic/components/academic-report-columns';
import { HomeworkAssignmentAnalyticReportApiTypeMap } from 'src/enums/homeworkAssignmentAnalytic-report';
import { useAcademicReportHistory } from 'src/screens/academic/components/reports/useAcademicReportHistory';
import CurriculumReportPreviewDrawer from 'src/screens/academic/curriculum-management/reports/CurriculumReportPreviewDrawer';

import HomeworkAssignmentReports from '..';
import { HomeworkAssignmentAiReportButton } from './HomeworkAssignmentAiReportButton';

const HomeworkReportsList = () => {
  const addReportDialog = useBoolean(false);
  const { permissions } = useSelector((state: RootState) => state.auth);

  const canAdd = hasGrantedPermission(permissions, `${academicPermissions.homework.reports}.Add`);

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
    const homeworkReportTypes = Object.values(HomeworkReportApiTypeMap);
    const assignmentReportTypes = Object.values(AssignmentReportApiTypeMap);
    const analyticsReportTypes = Object.values(HomeworkAssignmentAnalyticReportApiTypeMap);

    return allExports.filter(
      (job: AcademicReportExportJobResponse) =>
        homeworkReportTypes.includes(job.reportType) ||
        assignmentReportTypes.includes(job.reportType) ||
        analyticsReportTypes.includes(job.reportType) ||
        (job.isDynamic && job.module === 'Homework & Assignment')
    );
  }, [exportsData]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {!addReportDialog.value && (
        <CustomBreadcrumbs
          sx={{ mb: 1 }}
          heading="Reports"
          description="Review generated homework, assignment, and analytics reports."
          links={[
            { name: 'Academics', href: '/academic/dashboard' },
            { name: 'Homework & Assignment' },
            { name: 'Reports' },
          ]}
          action={
            canAdd ? (
              <Stack direction="row" spacing={1}>
                <HomeworkAssignmentAiReportButton />
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Add />}
                  onClick={addReportDialog.onTrue}
                  sx={{ px: '32px' }}
                >
                  Add Report
                </Button>
              </Stack>
            ) : null
          }
        />
      )}

      {addReportDialog.value ? (
        <HomeworkAssignmentReports addReportDialog={addReportDialog} />
      ) : (
        <CustomizableTable
          tableTitle="Learning Task Reports"
          noDataText="No generated reports yet."
          tableId="homeworkReportsList"
          isLoading={isExportsLoading}
          data={rows}
          columns={[
            ...academicReportColumns,
            reportActionColumn(canAdd, downloadingJobId, handleView, handleDownload),
          ]}
          isSearch
          isFilter
          tableContainerProps={{ sx: { height: '100%' } }}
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

export default HomeworkReportsList;
