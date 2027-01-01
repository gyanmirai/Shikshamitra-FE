'use client';

import { usePathname } from 'next/navigation';
import { SplashScreen } from 'src/components/loading-screen';
import { HRSessionLoading } from 'src/screens/hr/hr-workspace-loading';

// Include shared shell dependencies in the document while session providers hydrate.
import './workspace-shell';

// ----------------------------------------------------------------------

export default function Loading() {
  const pathname = usePathname();
  if (pathname?.startsWith('/hr/')) return <HRSessionLoading />;
  return <SplashScreen />;
}
