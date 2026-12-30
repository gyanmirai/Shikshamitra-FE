import AuthRouteLayout from 'src/components/auth-route-layout';
import AuthenticatedWorkspace from 'src/components/auth-route-layout/workspace';
import { AcademicWorkspaceReads } from 'src/components/auth-route-layout/academic-workspace-reads';

// Protected application screens depend on per-request authentication and user state.
// Keep them out of static prerendering so production builds do not serialize a shared
// authenticated shell as public HTML.
export const dynamic = 'force-dynamic';

const AuthLayout: React.FC<{ children: React.ReactNode }> = ({
  children,
}: {
  children: React.ReactNode;
}) => (
  <>
    <AcademicWorkspaceReads />
    <AuthRouteLayout>
      <AuthenticatedWorkspace>{children}</AuthenticatedWorkspace>
    </AuthRouteLayout>
  </>
);

export default AuthLayout;
