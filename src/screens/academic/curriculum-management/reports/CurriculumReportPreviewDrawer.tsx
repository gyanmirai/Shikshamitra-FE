'use client';

import { Iconify } from 'src/components/iconify';
import {
  ReportPreviewDrawer,
  ReportPreviewPagination,
  reportPreviewPageSizes,
} from 'src/components/report-preview-drawer';
import React, { useState, useEffect } from 'react';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { usePreviewAcademicReportMutation } from 'src/redux/academicAPI/AcademicReportApi';
import { useAcademicReportDownload } from 'src/screens/academic/components/reports/useAcademicReportDownload';
import { Box, Button, Typography } from '@mui/material';

import { CurriculumReportPreviewTable } from './CurriculumReportPreviewTable';

import type {
  PreviewData,
  PreviewColumn,
  AcademicReportRequestDto,
} from './CurriculumReportPreview.types';

interface CurriculumReportPreviewDrawerProps {
  open: boolean;
  onClose: () => void;
  reportRequest: AcademicReportRequestDto | null;
  reportTitle: string;
  existingExportJobId?: string | null;
}

const CurriculumReportPreviewDrawerContent = ({
  open,
  onClose,
  reportRequest,
  reportTitle,
  existingExportJobId,
}: CurriculumReportPreviewDrawerProps) => {
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(reportPreviewPageSizes[0]);

  const {
    downloadPhase,
    jobStatusLabel,
    handleDownload: downloadJob,
    handleCreateDownload,
  } = useAcademicReportDownload();

  const [previewReport, { data: previewData, isLoading: isPreviewLoading }] = useQueryAndMutation<
    typeof usePreviewAcademicReportMutation
  >({
    type: 'mutation',
    currentQueryAndMutation: usePreviewAcademicReportMutation,
    popupConfig: { error: true, errorMessage: 'Failed to load report preview' },
  });

  useEffect(() => {
    if (open && reportRequest) {
      previewReport({ ...reportRequest, page: page + 1, pageSize: rowsPerPage });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, reportRequest, page, rowsPerPage]);

  const handleDownload = async () => {
    if (!reportRequest || downloadPhase !== 'idle') return;
    if (existingExportJobId) await downloadJob(existingExportJobId, 'Completed', true);
    else await handleCreateDownload(reportRequest, true);
  };

  const handleChangePage = (_: unknown, newPage: number) => setPage(newPage);
  const handleChangeRowsPerPage = (e: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(e.target.value, 10));
    setPage(0);
  };

  const typedPreviewData = previewData as PreviewData | undefined;
  const columns: PreviewColumn[] = typedPreviewData?.columns || [];
  const rows: Record<string, string>[] = typedPreviewData?.rows || [];
  const totalCount = typedPreviewData?.totalCount || 0;

  const isDownloadInProgress = downloadPhase !== 'idle';

  const downloadStatusText =
    downloadPhase === 'creating'
      ? 'Creating export...'
      : downloadPhase === 'polling'
        ? `Generating PDF${jobStatusLabel ? ` (${jobStatusLabel})` : '...'}`
        : downloadPhase === 'downloading'
          ? 'Downloading...'
          : 'Download PDF';

  return (
    <ReportPreviewDrawer
      open={open}
      onClose={onClose}
      title={reportTitle}
      totalCount={totalCount}
      isLoading={isPreviewLoading}
      footer={
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 1 }}>
          {isDownloadInProgress && (
            <Typography role="status" variant="body2" color="text.secondary">
              {downloadStatusText}
            </Typography>
          )}
          <Button
            variant="contained"
            size="small"
            disabled={isPreviewLoading}
            loading={isDownloadInProgress}
            startIcon={<Iconify icon="mdi:download-outline" width={18} />}
            onClick={handleDownload}
          >
            Download PDF
          </Button>
        </Box>
      }
    >
      <CurriculumReportPreviewTable
        columns={columns}
        isLoading={isPreviewLoading}
        rows={rows}
        rowsPerPage={rowsPerPage}
      />

      {!isPreviewLoading && totalCount > 0 && (
        <ReportPreviewPagination
          count={totalCount}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
        />
      )}
    </ReportPreviewDrawer>
  );
};

const CurriculumReportPreviewDrawer = ({
  open,
  reportRequest,
  ...props
}: CurriculumReportPreviewDrawerProps) =>
  open ? (
    <CurriculumReportPreviewDrawerContent
      key={JSON.stringify(reportRequest)}
      open={open}
      reportRequest={reportRequest}
      {...props}
    />
  ) : null;

export default CurriculumReportPreviewDrawer;
