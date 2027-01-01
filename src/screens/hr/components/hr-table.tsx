'use client';

import type { ICustomizableTableProps } from 'src/components/customizabaleTable/types';

import CustomizableTable from 'src/components/customizabaleTable';

import { useCanExportHr } from './hr-export-access';

export default function HrTable({ showExport, ...props }: ICustomizableTableProps) {
  const canExport = useCanExportHr();

  return <CustomizableTable {...props} showExport={canExport ? showExport : false} />;
}
