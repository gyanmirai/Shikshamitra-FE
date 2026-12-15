'use client';

import type { ChangeEvent } from 'react';

import { GlobalIcons } from 'src/utils/icons';
import { Iconify } from 'src/components/iconify';
import { useId, useState, useEffect } from 'react';
import CancelButton from 'src/components/cancel-button';
import { EmptyContent } from 'src/components/empty-content';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { InfoTooltipIcon } from 'src/components/custom-tooltip/info-tooltip-icon';
import {
  usePreviewAcademicReportMutation,
} from 'src/redux/academicAPI/AcademicReportApi';
import { useAcademicReportDownload } from 'src/screens/academic/components/reports/useAcademicReportDownload';
import {
  Box,
  Chip,
  Alert,
  Table,
  Button,
  Drawer,
  Tooltip,
  Divider,
  Skeleton,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  IconButton,
  Typography,
  TableContainer,
  TablePagination,
} from '@mui/material';

interface AcademicReportRequestDto {
  reportType: string;
  format?: string | null;
  page?: number;
  pageSize?: number;
  filters?: {
    academicYearId?: string | null;
    standardIds?: string[] | null;
    standardId?: string | null;
    divisionIds?: string[] | null;
    examId?: string | null;
    examIds?: string[] | null;
    examGroupId?: string | null;
    examGroupIds?: string[] | null;
    subjectIds?: string[] | null;
    subjectId?: string | null;
    grades?: string[] | null;
    studentIds?: string[] | null;
    studentId?: string | null;
  };
}

interface PreviewColumn {
  id: string | null;
  label: string | null;
}

interface PreviewData {
  reportType: string | null;
  totalCount: number;
  page: number;
  pageSize: number;
  columns: PreviewColumn[] | null;
  rows: Record<string, string>[] | null;
}

interface ExaminationReportPreviewDrawerProps {
  open: boolean;
  onClose: () => void;
  reportRequest: AcademicReportRequestDto | null;
  reportTitle: string;
  existingExportJobId?: string | null;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50];

const ExaminationReportPreviewDrawerContent = ({
  open,
  onClose,
  reportRequest,
  reportTitle,
  existingExportJobId,
}: ExaminationReportPreviewDrawerProps) => {
  const titleId = useId();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const { downloadPhase, jobStatusLabel, handleDownload: downloadJob, handleCreateDownload } = useAcademicReportDownload();

  const [previewReport, { data: previewData, isLoading: isPreviewLoading, isError: isPreviewError }] = useQueryAndMutation<
    typeof usePreviewAcademicReportMutation
  >({
    type: 'mutation',
    currentQueryAndMutation: usePreviewAcademicReportMutation,
    popupConfig: { error: false },
  });

  useEffect(() => {
    if (open && reportRequest) {
      previewReport({ ...reportRequest, page: page + 1, pageSize: rowsPerPage });
    }
  }, [open, reportRequest, page, rowsPerPage, previewReport]);

  const retryPreview = () => {
    if (reportRequest) previewReport({ ...reportRequest, page: page + 1, pageSize: rowsPerPage });
  };

  const handleDownload = async () => {
    if (!reportRequest || downloadPhase !== 'idle') return;
    if (existingExportJobId) await downloadJob(existingExportJobId, 'Completed', true);
    else await handleCreateDownload(reportRequest);
  };

  const handleChangePage = (_: unknown, newPage: number) => setPage(newPage);
  const handleChangeRowsPerPage = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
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
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        role: 'dialog',
        'aria-labelledby': titleId,
        sx: {
          width: { xs: '100%', sm: '90vw', md: '75vw' },
          maxWidth: 1120,
          display: 'flex',
          flexDirection: 'column',
        },
      }}
    >
      <Box sx={{ px: { xs: 2, md: 3 }, py: 2, display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0, borderBottom: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', flex: 1, minWidth: 0, alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography id={titleId} variant="h6" sx={{ overflowWrap: 'anywhere' }}>
            {reportTitle || 'Report Preview'}
          </Typography>
          {!isPreviewLoading && !isPreviewError && totalCount > 0 && (
            <Chip label={`${totalCount} records`} size="small" variant="soft" />
          )}
          <InfoTooltipIcon title="Review the records for the saved report filters and download the PDF." label="Report preview information" />
        </Box>
        <Tooltip title="Close report preview">
          <IconButton aria-label="Close report preview" onClick={onClose} size="small">
            <Iconify icon={GlobalIcons.cancel} width={20} />
          </IconButton>
        </Tooltip>
      </Box>

      <TableContainer sx={{ flex: 1, minHeight: 0, overflow: 'auto' }} aria-busy={isPreviewLoading || undefined}>
        {isPreviewError ? (
          <Alert sx={{ m: 2 }} severity="error" action={<Button color="inherit" size="small" onClick={retryPreview}>Retry</Button>}>
            Could not load the report preview.
          </Alert>
        ) : (
          <Table stickyHeader size="small" aria-label="Report records">
          <TableHead>
            <TableRow>
              {isPreviewLoading
                ? Array.from({ length: 5 }).map((_, i) => (
                    <TableCell
                      key={i}
                      sx={{ bgcolor: 'background.neutral' }}
                    >
                      <Skeleton width={80} height={20} />
                    </TableCell>
                  ))
                : columns.map((col) => (
                    <TableCell
                      key={col.id}
                      sx={{ bgcolor: 'background.neutral', fontWeight: 700, whiteSpace: 'nowrap' }}
                    >
                      {col.label}
                    </TableCell>
                  ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {isPreviewLoading ? (
              Array.from({ length: rowsPerPage }).map((_, rowIdx) => (
                <TableRow key={rowIdx}>
                  {Array.from({ length: 5 }).map((__, colIdx) => (
                    <TableCell key={colIdx}>
                      <Skeleton height={18} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length || 1} align="center" sx={{ py: 8 }}>
                  <EmptyContent title="No records match the saved report filters" />
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row, rowIdx) => (
                <TableRow
                  key={rowIdx}
                  hover
                  sx={(theme) => ({
                    '&:nth-of-type(even)': {
                      bgcolor: theme.palette.action.hover,
                    },
                  })}
                >
                  {columns.map((col) => (
                    <TableCell
                      key={col.id}
                      sx={{
                        fontSize: '0.8rem',
                        whiteSpace: 'nowrap',
                        maxWidth: 220,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {col.id ? (row[col.id] ?? '—') : '—'}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
          </Table>
        )}
      </TableContainer>

      {/* Pagination */}
      {!isPreviewLoading && !isPreviewError && totalCount > 0 && (
        <Box
          sx={(theme) => ({
            borderTop: `1px solid ${theme.palette.divider}`,
            px: 1,
            flexShrink: 0,
          })}
        >
          <TablePagination
            component="div"
            count={totalCount}
            page={page}
            onPageChange={handleChangePage}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            rowsPerPageOptions={PAGE_SIZE_OPTIONS}
            labelRowsPerPage="Rows:"
            sx={{ '.MuiTablePagination-toolbar': { minHeight: 48 } }}
          />
        </Box>
      )}

      {/* Footer */}
      <Divider />
      <Box
        sx={{
          px: 3,
          py: 2,
          display: 'flex',
          gap: 1,
          justifyContent: 'flex-end',
          flexShrink: 0,
        }}
      >
        <CancelButton buttonText="Close" onClick={onClose} />
        <Button
          variant="contained"
          size="small"
          loading={isDownloadInProgress}
          disabled={isPreviewLoading}
          startIcon={<Iconify icon={GlobalIcons.download} width={18} />}
          onClick={handleDownload}
        >
          {downloadStatusText}
        </Button>
      </Box>
    </Drawer>
  );
};

const ExaminationReportPreviewDrawer = ({ open, reportRequest, ...props }: ExaminationReportPreviewDrawerProps) =>
  open ? <ExaminationReportPreviewDrawerContent key={JSON.stringify(reportRequest)} open={open} reportRequest={reportRequest} {...props} /> : null;

export default ExaminationReportPreviewDrawer;
