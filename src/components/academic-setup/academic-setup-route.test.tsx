import type { GrantedPermission } from 'src/utils/permissions';

import { render, screen } from '@testing-library/react';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import SettingLayout from 'src/app/(auth-route)/setting/layout';
import AcademicSetupPage from 'src/app/(auth-route)/setting/academic-setup/page';

const auth = vi.hoisted(() => ({
  permissions: [] as GrantedPermission[],
  loading: false,
  permissionsInitialized: true,
}));
vi.mock('react-redux', () => ({
  useSelector: (select: (state: { auth: typeof auth }) => unknown) => select({ auth }),
}));
vi.mock('src/sections/error', () => ({ View403: () => <div>No permission</div> }));
vi.mock('src/components/loading-screen', () => ({
  SplashScreen: () => <div>Loading permissions</div>,
}));
vi.mock('src/components/academic-setup', () => ({
  default: () => <div>Academic Setup workspace</div>,
}));

const viewGrant = { name: 'InstituteSetup.AcademicSetup.View', isGranted: true };

const renderRoute = () => (
  <SettingLayout>
    <AcademicSetupPage />
  </SettingLayout>
);

describe('Academic Setup management route', () => {
  beforeEach(() => {
    auth.loading = false;
    auth.permissionsInitialized = true;
    auth.permissions = [
      { name: 'ShikshaMitra.Module.InstituteSetup', isGranted: true },
      { name: 'ShikshaMitra.Module.InstituteSetup.AcademicSetup', isGranted: true },
    ];
  });

  it('requires exact View even when Edit and navigation visibility are granted', () => {
    auth.permissions.push(
      { name: 'InstituteSetup.AcademicSetup.Edit', isGranted: true },
      { ...viewGrant, isGranted: false }
    );
    const route = render(renderRoute());
    expect(screen.getByText('No permission')).toBeVisible();
    expect(screen.queryByText('Academic Setup workspace')).not.toBeInTheDocument();

    auth.permissions = [...auth.permissions.slice(0, -1), viewGrant];
    route.rerender(renderRoute());
    expect(screen.getByText('Academic Setup workspace')).toBeVisible();
  });

  it('waits for permission initialization before mounting the workspace', () => {
    auth.permissions.push(viewGrant);
    auth.permissionsInitialized = false;
    const route = render(renderRoute());
    expect(screen.getByText('Loading permissions')).toBeVisible();
    expect(screen.queryByText('Academic Setup workspace')).not.toBeInTheDocument();

    auth.permissionsInitialized = true;
    route.rerender(renderRoute());
    expect(screen.getByText('Academic Setup workspace')).toBeVisible();
  });
});
