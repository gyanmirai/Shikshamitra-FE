import type {
  ReportCardScope,
  ReportCardPilotResponse,
} from 'src/redux/academicAPI/ExaminationApi/ResultApi/reportCardPilotApi';

import { useState, useEffect } from 'react';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';
import {
  useGetReportCardDemoQuery,
  usePreviewReportCardMutation,
  usePublishReportCardMutation,
} from 'src/redux/academicAPI/ExaminationApi/ResultApi/reportCardPilotApi';

const previewRequest = (scope: ReportCardScope, remarks: string) => ({
  ...scope,
  ...(remarks && { remarks }),
});

export function useReportCardPreview(scope?: ReportCardScope) {
  const { examId, divisionId, studentId } = scope ?? {};
  const demo = useGetReportCardDemoQuery(undefined, { skip: Boolean(scope) });
  const [requestPreview, { isLoading: isRefreshing }] = usePreviewReportCardMutation();
  const [requestPublish, { isLoading: isPublishing }] = usePublishReportCardMutation();
  const [preview, setPreview] = useState<ReportCardPilotResponse>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    if (!examId || !divisionId || !studentId) return undefined;

    const request = requestPreview({ examId, divisionId, studentId });
    let mounted = true;
    request.unwrap().then(
      (response) => {
        if (mounted) setPreview(response);
      },
      (failure) => {
        if (mounted) setError(parseApiProblemDetail(failure).detail);
      }
    );

    return () => {
      mounted = false;
      request.abort();
    };
  }, [examId, divisionId, studentId, requestPreview]);

  async function refresh(remarks: string) {
    if (!scope) {
      demo.refetch();
      return;
    }

    try {
      const response = await requestPreview(previewRequest(scope, remarks)).unwrap();
      setPreview(response);
      setError(undefined);
    } catch (failure) {
      setError(parseApiProblemDetail(failure).detail);
    }
  }

  async function publish(remarks: string) {
    if (
      !scope ||
      !preview?.previewToken ||
      !preview.canPublish ||
      error ||
      isRefreshing ||
      isPublishing ||
      remarks !== (preview.card.remarks ?? '')
    )
      return;

    try {
      const response = await requestPublish({
        ...previewRequest(scope, remarks),
        previewToken: preview.previewToken,
      }).unwrap();
      setPreview(response);
    } catch (failure) {
      const conflict = typeof failure === 'object' && failure && 'status' in failure && failure.status === 409;
      setError(conflict
        ? 'The report card changed. Refresh the preview and review it before publishing.'
        : `${parseApiProblemDetail(failure).detail} Refresh the preview before trying again.`);
    }
  }

  return {
    response: scope ? preview : demo.data,
    error: scope ? error : demo.error && parseApiProblemDetail(demo.error).detail,
    isRefreshing: scope ? isRefreshing : demo.isFetching,
    isPublishing,
    refresh,
    publish,
  };
}
