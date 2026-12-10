import type { IdCardTemplate } from 'src/redux/student/records/student-record-documents-api';

import { useMemo, useEffect } from 'react';
import { useCheckRecordIdTemplateTextFitMutation } from 'src/redux/student/records/student-record-documents-api';

import { readStudentICardLayout } from './student-icard-json';

export function useStudentICardTextFit(template: IdCardTemplate | null, enabled: boolean) {
  const { schemaVersion, layoutJson, backSideEnabled, schoolName, schoolAddress, headerText,
    footerText, fields } = template ?? {};
  const textLayout = useMemo(() => {
    const layout = readStudentICardLayout({ schemaVersion, layoutJson });
    if (!layout) return undefined;
    [layout.front, layout.back].forEach((side) => side?.elements.forEach((element) => {
      delete element.imageData;
    }));
    return JSON.stringify(layout);
  }, [schemaVersion, layoutJson]);
  const fieldKeys = fields?.join(',');
  const [check, { data, originalArgs, isError }] = useCheckRecordIdTemplateTextFitMutation();
  const request = useMemo(() => textLayout && fieldKeys !== undefined ? {
    schemaVersion, layoutJson: textLayout, backSideEnabled, schoolName, schoolAddress, headerText,
    footerText, fields: fieldKeys ? fieldKeys.split(',') : [],
  } : undefined, [schemaVersion, textLayout, backSideEnabled, schoolName, schoolAddress, headerText,
    footerText, fieldKeys]);

  useEffect(() => {
    if (!enabled || !request) return undefined;
    let pending: ReturnType<typeof check> | undefined;
    const timer = window.setTimeout(() => { pending = check(request); }, 250);
    return () => {
      window.clearTimeout(timer);
      pending?.abort();
    };
  }, [enabled, request, check]);

  const current = request === originalArgs;
  return { issues: current ? data : undefined, unavailable: enabled && current && isError };
}
