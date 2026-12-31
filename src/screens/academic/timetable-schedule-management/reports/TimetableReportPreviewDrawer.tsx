'use client';

import type { ComponentProps } from 'react';

import AcademicReportPreviewDrawer from 'src/screens/academic/components/AcademicReportPreviewDrawer';

export default function TimetableReportPreviewDrawer(
  props: ComponentProps<typeof AcademicReportPreviewDrawer>
) {
  return <AcademicReportPreviewDrawer {...props} rowHighlight="action.hover" />;
}
