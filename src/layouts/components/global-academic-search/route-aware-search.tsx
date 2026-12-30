'use client';

import { usePathname } from 'next/navigation';
import { isHrWorkspace } from 'src/constants/hr-menus';

import GlobalAcademicSearch from './index';
import { hidesAcademicContext } from './visibility';

export default function RouteAwareAcademicSearch() {
  const pathname = usePathname();
  return hidesAcademicContext(pathname) ? null : (
    <GlobalAcademicSearch inHeader key={isHrWorkspace(pathname) ? 'hr' : 'other'} />
  );
}
