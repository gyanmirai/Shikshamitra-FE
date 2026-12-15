import { it, vi, expect, describe, beforeEach } from 'vitest';
import { act, render, screen, renderHook } from '@testing-library/react';
import { StudentFeedbackProvider } from 'src/components/student-feedback';

import { useOnboardingSettings } from './onboarding-settings-context';
import { defaultOnboardingSettings } from './onboarding-settings-model';
import { PersistedOnboardingSettingsProvider } from './persisted-onboarding-settings-provider';

const mocks = vi.hoisted(() => ({
  year: { id: 'year-a', name: '2026-2027' },
  query: {} as Record<string, unknown>,
  pathname: '/student/onboarding/setup',
  permissions: [] as Array<{ name: string; isGranted: boolean }>,
  save: vi.fn(),
  remove: vi.fn(),
  removeGr: vi.fn(),
  error: vi.fn(),
}));

vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({
    heading,
    links,
  }: {
    heading: string;
    links: Array<{ name: string; href?: string }>;
  }) => (
    <header>
      <h1>{heading}</h1>
      <nav aria-label="Breadcrumb">
        {links.map((link) =>
          link.href ? (
            <a key={link.name} href={link.href}>
              {link.name}
            </a>
          ) : (
            <span key={link.name}>{link.name}</span>
          )
        )}
      </nav>
    </header>
  ),
}));
vi.mock('react-redux', () => ({
  useSelector: (select: (state: unknown) => unknown) =>
    select({ globalState: { currentYear: mocks.year }, auth: { permissions: mocks.permissions } }),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
    success: vi.fn(),
    error: mocks.error,
  },
}));
vi.mock('src/redux/student/onboarding/student-onboarding-api', () => ({
  useGetStudentOnboardingSettingsQuery: () => mocks.query,
  useSaveStudentOnboardingSettingsMutation: () => [mocks.save],
  useDeleteStudentOnboardingSettingsMutation: () => [mocks.remove],
  useDeleteStudentNumberingRuleMutation: () => [mocks.removeGr],
}));

const record = (year: string | null, documents: boolean) => ({
  id: year ?? 'school',
  academicYearId: year,
  schemaVersion: 1,
  concurrencyStamp: 'stamp',
  configurationJson: JSON.stringify({
    ...defaultOnboardingSettings,
    readinessAccess: { ...defaultOnboardingSettings.readinessAccess, requireDocuments: documents },
  }),
});

function Probe() {
  const { scope, settings } = useOnboardingSettings();
  return (
    <div data-testid="saved-settings">
      {scope.academicYearId}:{String(settings.readinessAccess.requireDocuments)}
    </div>
  );
}
const view = () => (
  <StudentFeedbackProvider scopeKey={mocks.pathname}>
    <PersistedOnboardingSettingsProvider>
      <Probe />
    </PersistedOnboardingSettingsProvider>
  </StudentFeedbackProvider>
);

describe('Persisted onboarding settings year isolation', () => {
  it('shows the specific maximum-number save reason instead of a generic settings failure', async () => {
    mocks.permissions = [{ name: 'Students.Onboarding.Add', isGranted: true }];
    const failure = { status: 400, data: {
      errorCode: 'Students.Onboarding.PolicyScopeInvalid',
      data: { Reason: 'Invalid maximumNumber in onboarding settings.' },
    } };
    mocks.save.mockReturnValue({ unwrap: () => Promise.reject(failure) });
    const { result } = renderHook(() => useOnboardingSettings(), { wrapper: PersistedOnboardingSettingsProvider });
    await act(async () => {
      await expect(result.current.applyReadinessAccess(result.current.settings.readinessAccess)).rejects.toBe(failure);
    });
    expect(mocks.error).toHaveBeenCalledWith({ message: 'Enter a whole maximum number, or leave it blank for no limit.' });
  });

  beforeEach(() => {
    mocks.error.mockClear();
    mocks.permissions = [{ name: 'Students.Onboarding.View', isGranted: true }];
    mocks.save.mockReset().mockReturnValue({ unwrap: async () => record('year-a', false) });
    mocks.remove.mockReset().mockReturnValue({ unwrap: async () => undefined });
    mocks.removeGr.mockReset();
    mocks.year = { id: 'year-a', name: '2026-2027' };
    mocks.pathname = '/student/onboarding/setup';
    const rows = [record('year-a', true)];
    mocks.query = { data: rows, currentData: rows, isLoading: false, isError: false };
  });

  it('deletes within the selected settings record and commits the server configuration', async () => {
    mocks.permissions = [{ name: 'Students.Onboarding.Delete', isGranted: true }];
    const yearRecord = { ...record('year-a', true), deletableGrNumberRuleIds: ['default-gr-series'] };
    mocks.query = { ...mocks.query, currentData: [record(null, true), yearRecord] };
    const next = structuredClone(defaultOnboardingSettings);
    next.grNumber.configurations = [];
    mocks.removeGr.mockReturnValue({ unwrap: async () => ({
      ...record('year-a', true), concurrencyStamp: 'updated', configurationJson: JSON.stringify(next),
    }) });
    const { result } = renderHook(() => useOnboardingSettings(), {
      wrapper: PersistedOnboardingSettingsProvider,
    });

    expect(result.current.deletableGrNumberRuleIds).toEqual(['default-gr-series']);
    await act(async () => { await result.current.deleteGrNumberRule?.('default-gr-series'); });
    expect(mocks.removeGr).toHaveBeenCalledExactlyOnceWith({
      kind: 'gr',
      ruleId: 'default-gr-series', academicYearId: 'year-a', concurrencyStamp: 'stamp',
    });
    expect(result.current.settings.grNumber.configurations).toEqual([]);
  });

  it('enforces independent Add/Update and Delete grants at the persistence boundary', async () => {
    const { result, rerender } = renderHook(() => useOnboardingSettings(), {
      wrapper: PersistedOnboardingSettingsProvider,
    });
    await act(async () => {
      await expect(
        result.current.applyReadinessAccess(result.current.settings.readinessAccess)
      ).rejects.toThrow('Add/Update');
      await expect(result.current.resetToInherited()).rejects.toThrow('Delete');
    });
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.remove).not.toHaveBeenCalled();
    mocks.permissions.push({ name: 'Students.Onboarding.Add', isGranted: true });
    rerender();
    await act(async () => {
      await result.current.applyReadinessAccess(result.current.settings.readinessAccess);
    });
    expect(mocks.save).toHaveBeenCalledOnce();
    await act(async () => {
      await expect(result.current.resetToInherited()).rejects.toThrow('Delete');
    });
    mocks.permissions = [{ name: 'Students.Onboarding.Delete', isGranted: true }];
    rerender();
    await act(async () => {
      await result.current.resetToInherited();
    });
    expect(mocks.remove).toHaveBeenCalledOnce();
  });

  it('waits for the selected year instead of mounting defaults from the previous response', () => {
    const { rerender } = render(view());
    expect(screen.getByTestId('saved-settings')).toHaveTextContent('year-a:true');
    mocks.year = { id: 'year-b', name: '2027-2028' };
    mocks.query = { ...mocks.query, currentData: undefined, isFetching: true };
    rerender(view());
    expect(screen.queryByTestId('saved-settings')).not.toBeInTheDocument();
    expect(
      screen.getByRole('status', { name: 'Loading onboarding configuration' })
    ).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Student Setup' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Student' })).toHaveAttribute(
      'href',
      '/student/dashboard'
    );
    const nextRows = [record('year-b', false)];
    mocks.query = { data: nextRows, currentData: nextRows, isLoading: false, isError: false };
    rerender(view());
    expect(screen.getByTestId('saved-settings')).toHaveTextContent('year-b:false');
  });

  it('does not expose previous-year settings when the selected-year request fails', () => {
    mocks.query = { ...mocks.query, currentData: undefined, isError: true, refetch: vi.fn() };
    render(view());
    expect(screen.queryByTestId('saved-settings')).not.toBeInTheDocument();
    expect(mocks.error).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Onboarding settings could not be loaded. Refresh before making changes.',
      })
    );
    expect(screen.queryByText(/could not be loaded/)).not.toBeInTheDocument();
  });

  it('inherits saved school rules when the selected year has no override', () => {
    const rows = [record(null, false)];
    mocks.query = { ...mocks.query, data: rows, currentData: rows };
    render(view());
    expect(screen.getByTestId('saved-settings')).toHaveTextContent('year-a:false');
  });

  it('keeps malformed saved configuration blocked rather than substituting defaults', () => {
    const rows = [{ ...record('year-a', true), configurationJson: '{invalid' }];
    mocks.query = { ...mocks.query, data: rows, currentData: rows };
    render(view());
    expect(screen.queryByTestId('saved-settings')).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Saved onboarding settings cannot be used. Ask your administrator to review them.'
      )
    ).toBeVisible();
  });

  it('shows malformed numbering settings as a toast and keeps editing blocked', () => {
    mocks.pathname = '/student/onboarding/settings';
    const rows = [{ ...record('year-a', true), configurationJson: '{invalid' }];
    mocks.query = { ...mocks.query, currentData: rows };
    render(view());
    const message = 'Saved onboarding settings cannot be used. Ask your administrator to review them.';
    expect(screen.queryByTestId('saved-settings')).not.toBeInTheDocument();
    expect(screen.queryByText(message)).not.toBeInTheDocument();
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ message }));
  });

  it.each([
    ['/student/onboarding/settings/readiness-access', 'Onboarding Settings'],
    ['/student/onboarding/settings/numbering-placement', 'Onboarding Settings'],
    ['/student/onboarding/settings', 'Onboarding Settings'],
  ])(
    'keeps the %s page context visible during loading and a standard request error toast',
    (pathname, heading) => {
      mocks.pathname = pathname;
      mocks.query = { ...mocks.query, currentData: undefined, isLoading: true };
      const { rerender } = render(view());
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
      expect(
        screen.getByRole('status', { name: 'Loading onboarding configuration' })
      ).toHaveAttribute('aria-busy', 'true');
      expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Onboarding' })).toHaveAttribute(
        'href',
        '/student/onboarding/setup'
      );
      expect(screen.queryByTestId('saved-settings')).not.toBeInTheDocument();
      expect(screen.getByRole('status', { name: 'Loading onboarding configuration' })).toBeVisible();
      const refetch = vi.fn();
      mocks.query = { ...mocks.query, isLoading: false, isError: true, refetch };
      rerender(view());
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
      expect(mocks.error).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Onboarding settings could not be loaded. Refresh before making changes.',
        })
      );
      expect(screen.queryByTestId('saved-settings')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
      expect(refetch).not.toHaveBeenCalled();
    }
  );
});
