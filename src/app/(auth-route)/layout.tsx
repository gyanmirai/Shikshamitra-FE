import { preconnect } from 'react-dom';
import AuthRouteLayout from 'src/components/auth-route-layout';
import AuthenticatedWorkspace from 'src/components/auth-route-layout/workspace';
import { AcademicWorkspaceReads } from 'src/components/auth-route-layout/academic-workspace-reads';

// Protected application screens depend on per-request authentication and user state.
// Keep them out of static prerendering so production builds do not serialize a shared
// authenticated shell as public HTML.
export const dynamic = 'force-dynamic';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  // Session verification and credentialed RTK Query reads use separate connection pools.
  const api = process.env.NEXT_PUBLIC_API_URL;
  if (api) {
    preconnect(api, { crossOrigin: 'anonymous' });
    preconnect(api, { crossOrigin: 'use-credentials' });
  }

  return (
    <>
      <AcademicWorkspaceReads />
      <AuthRouteLayout>
        <AuthenticatedWorkspace>{children}</AuthenticatedWorkspace>
      </AuthRouteLayout>
    </>
  );
}
