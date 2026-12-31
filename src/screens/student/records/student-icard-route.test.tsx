import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import ICardPage from 'src/app/(auth-route)/student/student-i-card/page';
import CertificatesPage from 'src/app/(auth-route)/student/certificates/page';
import SettingsPage from 'src/app/(auth-route)/student/records/settings/page';
import SettingsLayout from 'src/app/(auth-route)/student/records/settings/layout';
import HousePage from 'src/app/(auth-route)/student/records/settings/create-house/page';
import TemplatesPage from 'src/app/(auth-route)/student/records/settings/i-card-templates/page';
import CertificateSettingsPage from 'src/app/(auth-route)/student/records/settings/certificate-settings/page';

const navigation = vi.hoisted(() => ({
  query: '',
  replace: vi.fn(),
  auth: {
    permissions: [] as { name: string; isGranted: boolean }[],
    loading: false,
    permissionsInitialized: true,
  },
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: any) => selector({ auth: navigation.auth }),
}));
vi.mock('src/sections/error', () => ({ View403: () => <h1>Access denied</h1> }));
vi.mock('src/components/loading-screen', () => ({ SplashScreen: () => null }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(navigation.query),
  useRouter: () => ({ replace: navigation.replace }),
}));
vi.mock('src/screens/student/house-management', () => ({
  default: () => <h1>House catalogue</h1>,
}));
vi.mock('./student-icard-assignment', () => ({ default: () => <h1>I-Card Assignment</h1> }));
vi.mock('./student-icard-templates', () => ({ default: () => <h1>Saved I-card designs</h1> }));
vi.mock('./student-issued-card-history', () => ({ default: () => <h1>Issued I-cards</h1> }));
vi.mock('./student-certificate-workspace', () => ({
  default: () => <h1>Certificate workspace</h1>,
}));
vi.mock('./certificate-settings', () => ({ default: () => <h1>Certificate settings</h1> }));

beforeEach(() => {
  navigation.query = '';
  navigation.auth.permissions = [];
  navigation.replace.mockClear();
});

it('opens I-Card Assignment at the existing Student I-Card route', () => {
  render(<ICardPage />);
  expect(screen.getByRole('heading', { name: 'I-Card Assignment' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Issued I-cards' })).not.toBeInTheDocument();
});

it('opens dedicated issued-card history on the I-card route and preserves it on reload', () => {
  navigation.query = 'view=issued&student=student-1';
  const view = render(<ICardPage />);
  expect(screen.getByRole('heading', { name: 'Issued I-cards' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'I-Card Assignment' })).not.toBeInTheDocument();
  view.unmount();
  render(<ICardPage />);
  expect(screen.getByRole('heading', { name: 'Issued I-cards' })).toBeVisible();
});

it('keeps Certificates on its existing dedicated workspace', () => {
  navigation.query = 'view=issued';
  render(<CertificatesPage />);
  expect(screen.getByRole('heading', { name: 'Certificate workspace' })).toBeVisible();
});

const settings = [
  {
    permission: 'Students.Records.StudentICard.View',
    title: 'Saved I-card designs',
    Page: TemplatesPage,
    path: '/student/records/settings/i-card-templates',
  },
  {
    permission: 'Students.Records.HouseManagement.View',
    title: 'House catalogue',
    Page: HousePage,
    path: '/student/records/settings/create-house',
  },
  {
    permission: 'Students.Records.CertificateTemplates.View',
    title: 'Certificate settings',
    Page: CertificateSettingsPage,
    path: '/student/records/settings/certificate-settings',
  },
];

it.each(settings)(
  'redirects $permission to the allowed settings route and denies other settings',
  ({ permission, title, Page, path }) => {
    navigation.auth.permissions = [{ name: permission, isGranted: true }];
    const view = render(
      <SettingsLayout>
        <SettingsPage />
      </SettingsLayout>
    );
    expect(navigation.replace).toHaveBeenCalledWith(path);
    view.rerender(
      <SettingsLayout>
        <Page />
      </SettingsLayout>
    );
    expect(screen.getByRole('heading', { name: title })).toBeVisible();
    settings
      .filter((setting) => setting.permission !== permission)
      .forEach(({ Page: DeniedPage }) => {
        view.rerender(
          <SettingsLayout>
            <DeniedPage />
          </SettingsLayout>
        );
        expect(screen.getByRole('heading', { name: 'Access denied' })).toBeVisible();
      });
  }
);

it('denies settings access with only the retired policy grant', () => {
  navigation.auth.permissions = [{ name: 'Students.Records.Settings.View', isGranted: true }];
  render(
    <SettingsLayout>
      <SettingsPage />
    </SettingsLayout>
  );
  expect(screen.getByRole('heading', { name: 'Access denied' })).toBeVisible();
  expect(navigation.replace).not.toHaveBeenCalled();
});
