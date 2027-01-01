'use client';

import type { ReactNode } from 'react';

import { useContext, createContext } from 'react';

import { useHrReportPermissions } from '../reports/hooks/useHrReportPermissions';

const HrExportAccess = createContext(false);

export function HrExportProvider({ children }: { children: ReactNode }) {
  const { canExport } = useHrReportPermissions();
  return <HrExportAccess.Provider value={canExport}>{children}</HrExportAccess.Provider>;
}

export const useCanExportHr = () => useContext(HrExportAccess);
