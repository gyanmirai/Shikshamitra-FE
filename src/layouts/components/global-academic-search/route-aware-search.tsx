'use client';

import { usePathname } from 'next/navigation';
import { isHrWorkspace } from 'src/constants/hr-menus';
import { settingPath, securityPath } from 'src/routes/paths';

import GlobalAcademicSearch from './index';

export default function RouteAwareAcademicSearch() {
  const pathname = usePathname();
  const hidesAcademicContext = [settingPath, securityPath].some(
    (path) => pathname === path || pathname?.startsWith(`${path}/`)
  );

  return hidesAcademicContext ? null : <GlobalAcademicSearch key={isHrWorkspace(pathname) ? 'hr' : 'other'} />;
}
