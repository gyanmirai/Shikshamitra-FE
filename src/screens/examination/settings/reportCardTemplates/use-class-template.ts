import type { ReportCardTemplate } from 'src/redux/academicAPI/ExaminationApi/examSetting/reportCardTemplateApi';

import { useRef, useState, useEffect, useCallback } from 'react';
import { useLazyGetReportCardTemplateQuery } from 'src/redux/academicAPI/ExaminationApi/examSetting/reportCardTemplateApi';

type Selection = { classId: string } & (
  | { status: 'loading' }
  | { status: 'error'; forbidden: boolean }
  | { status: 'loaded'; template: ReportCardTemplate }
);

export function useClassTemplate(defaultClassId?: string) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const [readTemplate] = useLazyGetReportCardTemplateQuery();
  const latestRequest = useRef<string | null>(null);

  const openTemplate = useCallback(
    async (classId: string) => {
      setSelection({ classId, status: 'loading' });
      const request = readTemplate(classId);
      latestRequest.current = request.requestId;
      try {
        const template = await request.unwrap();
        if (request.requestId === latestRequest.current) {
          setSelection({ classId, status: 'loaded', template });
        }
      } catch (error) {
        if (request.requestId === latestRequest.current) {
          const forbidden = Boolean(
            error && typeof error === 'object' && 'status' in error && error.status === 403
          );
          setSelection({ classId, status: 'error', forbidden });
        }
      }
    },
    [readTemplate]
  );

  useEffect(() => {
    if (defaultClassId && !latestRequest.current) openTemplate(defaultClassId);
  }, [defaultClassId, openTemplate]);

  return {
    selection,
    openTemplate,
    reloadTemplate: (classId: string) => readTemplate(classId).unwrap(),
  };
}
