import { vi, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { InitialWorkspaceReads } from 'src/components/auth-route-layout/initial-workspace-reads';

import { SchoolNavigationBrand } from './school-navigation-brand';

const context = vi.hoisted(() => ({
  readSchool: vi.fn(),
  auth: { sessionContext: { accountMode: 'tenant', tenantId: 'tenant-a' } },
  tenant: { currentData: { name: 'DDVS', extraProperties: { InstituteName: 'Long school name' } } },
}));
vi.mock('react-redux', () => ({
  useSelector: (select: (state: typeof context) => unknown) => select(context),
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/library/book-list' }));
vi.mock('src/redux/tenant/tenantApi', () => ({
  useGetTenantByIdQuery: (id: string, options: { skip: boolean }) => {
    context.readSchool(id, options);
    return options.skip ? {} : context.tenant;
  },
}));
vi.mock('src/routes/components', () => ({ RouterLink: 'a' }));
vi.mock('src/components/logo', () => ({ LogoWithText: () => <span>GyanMirai</span> }));
vi.mock('./school-branding-logo', () => ({
  SchoolBrandingLogo: ({ tenantId }: { tenantId?: string }) => (
    <span data-testid="school-logo">{tenantId}</span>
  ),
}));

it('defers the sidebar school read until the page has subscribed', () => {
  render(
    <InitialWorkspaceReads>
      <SchoolNavigationBrand />
    </InitialWorkspaceReads>
  );
  expect(context.readSchool).toHaveBeenNthCalledWith(1, 'tenant-a', { skip: true });
  expect(context.readSchool).toHaveBeenLastCalledWith('tenant-a', { skip: false });
  expect(screen.getByText('DDVS')).toBeVisible();
});

it('uses school code and tenant logo in the expanded sidebar and logo only when collapsed', () => {
  const view = render(<SchoolNavigationBrand href="/dashboard" />);
  expect(screen.getByText('DDVS')).toBeVisible();
  expect(screen.queryByText('GyanMirai')).not.toBeInTheDocument();
  expect(screen.getByTestId('school-logo')).toHaveTextContent('tenant-a');
  expect(screen.getByRole('link')).toHaveAttribute('href', '/dashboard');
  view.rerender(<SchoolNavigationBrand href="/dashboard" compact />);
  expect(screen.queryByText('DDVS')).not.toBeInTheDocument();
  expect(screen.getByTestId('school-logo')).toBeVisible();
  context.auth.sessionContext.accountMode = 'host';
  view.rerender(<SchoolNavigationBrand href="/host/tenants" />);
  expect(screen.getByText('GyanMirai')).toBeVisible();
});
