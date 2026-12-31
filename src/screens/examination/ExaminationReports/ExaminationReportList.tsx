'use client';

import type { RootState } from 'src/redux/store';
import type { AcademicReportExportJobResponse } from 'src/redux/academicAPI/AcademicReportApi';

import { useSelector } from 'react-redux';
import { useMemo, useState } from 'react';
import { Label } from 'src/components/label';
import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { fDateTime } from 'src/utils/format-time';
import { useBoolean } from 'src/hooks/use-boolean';
import { Box, Stack, Button } from '@mui/material';
import { shikshaMitraToast } from 'src/components/toast';
import { hasGrantedPermission } from 'src/utils/permissions';
import CustomizableTable from 'src/components/customizabaleTable';
import { academicPermissions } from 'src/constants/academic-menu';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { ExamReportApiTypeMap } from 'src/enums/examination-reports';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import AdaptiveThreeDotsActions from 'src/components/adaptive-three-dots-actions';
import { useGetAcademicReportExportsQuery } from 'src/redux/academicAPI/AcademicReportApi';
import { useAcademicReportDownload } from 'src/screens/academic/components/reports/useAcademicReportDownload';

import ExaminationReports from '.';
// import { ExaminationAiReportButton } from './ExaminationAiReportButton';
import ExaminationReportPreviewDrawer from './ExaminationReportPreviewDrawer';

const STATUS_COLOR: Record<string, 'default' | 'primary' | 'success' | 'error' | 'warning'> = {
  Queued: 'default',
  Processing: 'warning',
  Completed: 'success',
  Failed: 'error',
};

const ExaminationReportsList = () => {
  const addReportDialog = useBoolean(false);
  const { permissions } = useSelector((state: RootState) => state.auth);

  const canAdd = hasGrantedPermission(
    permissions,
    `${academicPermissions.examination.reports}.Add`
  );

  const { downloadingJobId, handleDownload } = useAcademicReportDownload();

  const {
    data: exportsData,
    isFetching,
    error,
    refetch,
  } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAcademicReportExportsQuery,
    popupConfig: { error: false },
  });

  const [previewOpen, setPreviewOpen] = useState(false);
  type PreviewRequest = NonNullable<
    React.ComponentProps<typeof ExaminationReportPreviewDrawer>['reportRequest']
  >;
  const [selectedReportRequest, setSelectedReportRequest] = useState<PreviewRequest | null>(null);
  const [selectedReportTitle, setSelectedReportTitle] = useState('');
  const [previewExportJobId, setPreviewExportJobId] = useState<string | null>(null);

  const handleView = (row: AcademicReportExportJobResponse) => {
    try {
      let requestPayload: PreviewRequest = { reportType: row.reportType, filters: {} };
      if (row.requestJson && row.requestJson !== '{}') {
        requestPayload = JSON.parse(row.requestJson);
      }
      if (!requestPayload.reportType) {
        requestPayload.reportType = row.reportType;
      }
      if (!requestPayload.filters) {
        requestPayload.filters = {};
      }
      setSelectedReportRequest(requestPayload);
      setPreviewExportJobId(
        row.status === 'Completed' && String(row.format || 'pdf').toLowerCase() === 'pdf'
          ? row.id
          : null
      );
      setSelectedReportTitle(row.reportType);
      setPreviewOpen(true);
    } catch {
      shikshaMitraToast.error({ message: 'Could not read the saved filters for this report.' });
    }
  };

  const rows = useMemo(() => {
    const allExports = Array.isArray(exportsData) ? exportsData : [];
    const examReportTypes = Object.values(ExamReportApiTypeMap);
    return allExports.filter(
      (job: AcademicReportExportJobResponse) =>
        examReportTypes.includes(job.reportType) || (job.isDynamic && job.module === 'Examination')
    );
  }, [exportsData]);

  return (
    <Box
      sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, minWidth: 0 }}
    >
      {!addReportDialog.value && (
        <CustomBreadcrumbs
          sx={{ mb: 1 }}
          heading="Reports"
          description="View and manage generated examination reports"
          links={[
            { name: 'Academics', href: '/academic/dashboard/' },
            { name: 'Examination' },
            { name: 'Reports' },
          ]}
          action={
            canAdd ? (
              <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
                {/* Temporarily hidden until AI report generation is needed again. */}
                {/* <ExaminationAiReportButton /> */}
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Iconify icon={GlobalIcons.addIcon} />}
                  onClick={addReportDialog.onTrue}
                >
                  Generate report
                </Button>
              </Stack>
            ) : null
          }
        />
      )}

      {addReportDialog.value ? (
        <ExaminationReports addReportDialog={addReportDialog} />
      ) : (
        <CustomizableTable
          tableTitle="Examination Reports"
          tableId="exam-reports"
          isLoading={isFetching && !exportsData}
          isRefreshing={isFetching && Boolean(exportsData)}
          error={error}
          onRetry={refetch}
          noDataText="No examination reports have been generated"
          wrapperProps={{ sx: { flex: 1, minHeight: 0, minWidth: 0 } }}
          data={rows}
          columns={[
            {
              label: 'Report Type',
              id: 'reportType',
              minWidth: '180px',
              align: 'left',
              sticky: true,
            },
            {
              label: 'Format',
              id: 'format',
              minWidth: '80px',
              align: 'left',
            },
            {
              label: 'Status',
              id: 'status',
              minWidth: '110px',
              align: 'left',
              render(value) {
                const color = STATUS_COLOR[value] ?? 'default';
                return <Label color={color}>{value ?? '—'}</Label>;
              },
            },
            {
              label: 'File Name',
              id: 'fileName',
              minWidth: '200px',
              align: 'left',
              render(value) {
                return value ?? '—';
              },
            },
            {
              label: 'Created At',
              id: 'creationTime',
              minWidth: '150px',
              align: 'left',
              filterType: 'dateTime',
              render(value) {
                return fDateTime(value) || '—';
              },
            },
            {
              label: 'Completed At',
              id: 'completedAt',
              minWidth: '150px',
              align: 'left',
              filterType: 'dateTime',
              render(value) {
                return fDateTime(value) || '—';
              },
            },
            {
              label: 'Expires At',
              id: 'expiresAt',
              minWidth: '150px',
              align: 'left',
              filterType: 'dateTime',
              render(value) {
                return fDateTime(value) || '—';
              },
            },
            {
              label: 'Actions',
              id: 'id',
              minWidth: '80px',
              align: 'center',
              isFilter: false,
              isSort: false,
              excludeFromExport: true,
              sticky: true,
              stickyPosition: 'right',
              render(value, row) {
                if (!canAdd) return null;
                const isThisDownloading = downloadingJobId === value;
                const canDownload =
                  row.status === 'Completed' ||
                  row.status === 'Queued' ||
                  row.status === 'Processing';
                const reportName = row.fileName || row.reportType;
                const downloadLabel =
                  row.status === 'Completed' ? 'Download report' : 'Check export progress';
                return (
                  <AdaptiveThreeDotsActions
                    moreLabel={`Actions for ${reportName}`}
                    actions={[
                      ...(!row.isDynamic
                        ? [
                            {
                              id: 'view',
                              label: 'Preview report',
                              ariaLabel: `Preview ${reportName}`,
                              icon: GlobalIcons.eye,
                              disabled: !row.requestJson,
                              tooltip: !row.requestJson
                                ? 'Saved report filters are unavailable.'
                                : undefined,
                              onClick: () => handleView(row as AcademicReportExportJobResponse),
                            },
                          ]
                        : []),
                      {
                        id: 'download',
                        label: downloadLabel,
                        ariaLabel: `${downloadLabel}: ${reportName}`,
                        icon: GlobalIcons.download,
                        loading: isThisDownloading,
                        disabled: !canDownload || Boolean(downloadingJobId),
                        tooltip:
                          row.status === 'Failed'
                            ? 'This export failed. Generate the report again.'
                            : undefined,
                        onClick: () => handleDownload(value, row.status),
                      },
                    ]}
                  />
                );
              },
            },
          ]}
        />
      )}
      <ExaminationReportPreviewDrawer
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        reportRequest={selectedReportRequest}
        reportTitle={selectedReportTitle}
        existingExportJobId={previewExportJobId}
      />
    </Box>
  );
};

export default ExaminationReportsList;
