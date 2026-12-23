import { useState } from 'react';
import {
  useGetPayrollRegisterLayoutsQuery,
  useSavePayrollRegisterLayoutMutation,
} from 'src/redux/hr/payslip-api';

import {
  salaryDocumentFields,
  standardSalaryDocumentColumns,
  mandatorySalaryDocumentColumns,
} from './salary-document-fields';

type RegisterLayout = 'school' | 'personal';
const registerColumns = (ids?: string[]) => {
  const supported = new Set<string>(salaryDocumentFields.map(([id]) => id));
  return [
    ...new Set([
      ...mandatorySalaryDocumentColumns,
      ...(ids?.length ? ids : standardSalaryDocumentColumns).filter((id) => supported.has(id)),
    ]),
  ];
};

export function usePayrollRegisterLayout(skip: boolean) {
  const layouts = useGetPayrollRegisterLayoutsQuery(undefined, { skip });
  const [saveLayout] = useSavePayrollRegisterLayoutMutation();
  const [layoutSource, setLayoutSource] = useState<RegisterLayout>();
  const [editedColumns, setEditedColumns] = useState<string[]>();
  const activeLayout = layoutSource ?? (layouts.currentData?.personal ? 'personal' : 'school');
  const visibleRegisterColumns =
    editedColumns ?? registerColumns(layouts.currentData?.[activeLayout]?.columns);

  const editRegisterColumns = (selectedIds: string[]) => {
    setEditedColumns(selectedIds);
  };
  const applyRegisterLayout = (source: RegisterLayout) => {
    setLayoutSource(source);
    setEditedColumns(undefined);
    return registerColumns(layouts.currentData?.[source]?.columns);
  };
  const saveRegisterLayout = async (target: RegisterLayout) => {
    try {
      await saveLayout({
        target,
        layout: {
          columns: visibleRegisterColumns,
          concurrencyStamp: layouts.currentData?.[target]?.concurrencyStamp,
        },
      }).unwrap();
    } catch (saveError) {
      await layouts.refetch();
      throw saveError;
    }
    setLayoutSource(target);
    setEditedColumns(undefined);
  };

  return {
    layouts,
    activeLayout,
    visibleRegisterColumns,
    modified: Boolean(editedColumns),
    editRegisterColumns,
    applyRegisterLayout,
    saveRegisterLayout,
  };
}
