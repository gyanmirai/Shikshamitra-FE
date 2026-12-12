import { it, vi, expect, describe } from 'vitest';
import { communicationPath } from 'src/routes/paths';
import { render, screen } from '@testing-library/react';
import { calendarPermissions } from 'src/constants/calendar-menu';
import { hasNavigationPermission } from 'src/utils/permissions';
import CommunicationLayout from 'src/app/(auth-route)/communication/layout';
import GroupManagementPage from 'src/app/(auth-route)/communication/group-management/page';
import GroupManagementLayout from 'src/app/(auth-route)/communication/group-management/layout';
import communicationModule, { communicationPermissions } from 'src/constants/comminication-menu';

import type { GrantedPermission } from 'src/utils/permissions';

const auth = vi.hoisted(() => ({
  permissions: [] as GrantedPermission[],
  loading: false,
  permissionsInitialized: true,
}));

vi.mock('react-redux', () => ({
  useSelector: (select: (state: { auth: typeof auth }) => unknown) => select({ auth }),
}));
vi.mock('src/sections/error', () => ({ View403: () => <div>Access denied</div> }));
vi.mock('src/components/loading-screen', () => ({ SplashScreen: () => <div>Loading</div> }));
vi.mock('src/screens/calendar/GroupManagement', () => ({
  default: ({
    moduleLink,
    groupManagementPath,
  }: {
    moduleLink: { name: string; href: string };
    groupManagementPath: string;
  }) => (
    <>
      <a href={moduleLink.href}>{moduleLink.name}</a>
      <a href={groupManagementPath}>Group Management</a>
    </>
  ),
}));

const communicationGrant = { name: communicationPermissions.root, isGranted: true };
const groupsGrant = { name: calendarPermissions.groupManagement, isGranted: true };

describe('Communication Group Management navigation', () => {
  it('uses the existing Group Management permission within Communication', () => {
    const item = communicationModule[communicationPath][0].items.find(
      ({ title }) => title === 'Group Management'
    );

    expect(item).toMatchObject({
      path: '/communication/group-management',
      permissionName: calendarPermissions.groupManagement,
      requiredAllPermissions: [communicationPermissions.root],
    });

    const canNavigate = (grants: GrantedPermission[]) =>
      hasNavigationPermission(grants, item?.permissionName, item?.requiredAllPermissions);

    expect(canNavigate([communicationGrant])).toBe(false);
    expect(canNavigate([groupsGrant])).toBe(false);
    expect(canNavigate([communicationGrant, groupsGrant])).toBe(true);
  });

  it.each([
    ['Communication only', [communicationGrant], false],
    ['Group Management only', [groupsGrant], false],
    ['both grants', [communicationGrant, groupsGrant], true],
  ])('protects the direct route with %s', (_, grants, allowed) => {
    auth.permissions = grants;
    render(
      <CommunicationLayout>
        <GroupManagementLayout>
          <GroupManagementPage />
        </GroupManagementLayout>
      </CommunicationLayout>
    );

    if (allowed) {
      expect(screen.getByRole('link', { name: 'Communication' })).toHaveAttribute(
        'href',
        '/communication/dashboard'
      );
      expect(screen.getByRole('link', { name: 'Group Management' })).toHaveAttribute(
        'href',
        '/communication/group-management'
      );
    } else {
      expect(screen.getByText('Access denied')).toBeVisible();
      expect(screen.queryByRole('link', { name: 'Group Management' })).not.toBeInTheDocument();
    }
  });
});
