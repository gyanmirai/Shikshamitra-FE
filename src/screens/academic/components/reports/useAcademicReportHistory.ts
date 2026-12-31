import type { AcademicReportExportJobResponse } from 'src/redux/academicAPI/AcademicReportApi';
import type { AcademicReportRequestDto as PreviewRequest } from 'src/screens/academic/curriculum-management/reports/CurriculumReportPreview.types';

import { useState } from 'react';
import { shikshaMitraToast } from 'src/components/toast';
import useQueryAndMutation from 'src/redux/customQueryAndMutation';
import { useGetAcademicReportExportsQuery } from 'src/redux/academicAPI/AcademicReportApi';

import { useAcademicReportDownload } from './useAcademicReportDownload';

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function readReportRequest(
  row: Pick<AcademicReportExportJobResponse, 'requestJson' | 'reportType'>
): PreviewRequest {
  const saved: unknown = row.requestJson ? JSON.parse(row.requestJson) : {};
  if (!isObject(saved)) throw new Error('Invalid report request');
  const reportType = saved.reportType || row.reportType;
  const filters = saved.filters ?? {};
  if (typeof reportType !== 'string' || !isObject(filters)) {
    throw new Error('Invalid report parameters');
  }
  return { ...saved, reportType, filters };
}

export function useAcademicReportHistory() {
  const { downloadingJobId, handleDownload } = useAcademicReportDownload();

  const { data: exportsData, isLoading: isExportsLoading } = useQueryAndMutation({
    type: 'query',
    currentQueryAndMutation: useGetAcademicReportExportsQuery,
    popupConfig: { error: true, errorMessage: 'Failed to load export history' },
  });

  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedReportRequest, setSelectedReportRequest] = useState<PreviewRequest | null>(null);
  const [selectedReportTitle, setSelectedReportTitle] = useState('');
  const [previewExportJobId, setPreviewExportJobId] = useState<string | null>(null);

  const handleView = (row: AcademicReportExportJobResponse) => {
    try {
      const requestPayload = readReportRequest(row);
      setSelectedReportRequest(requestPayload);
      setPreviewExportJobId(
        row.status === 'Completed' && String(row.format || 'pdf').toLowerCase() === 'pdf'
          ? row.id
          : null
      );
      setSelectedReportTitle(row.reportType);
      setPreviewOpen(true);
    } catch {
      shikshaMitraToast.error({ message: 'Failed to parse report parameters.' });
    }
  };

  return {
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
  };
}
