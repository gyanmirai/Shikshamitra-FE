import type { AnchorHTMLAttributes } from 'react';

import { it, vi, expect, describe } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import AdmissionReports from '.';

const state = vi.hoisted(() => ({
  auth: {
    permissions: [{ name: 'Students.Admissions.Reports.View', isGranted: true }],
    sessionContext: { tenantId: 'school-1' },
    user: { sub: 'staff-1' },
  },
  globalState: { currentYear: { id: 'year-1', name: '2026–2027' } },
}));

vi.mock('react-redux', () => ({
  useSelector: (select: (value: typeof state) => unknown) => select(state),
}));
vi.mock('src/redux/student/admissions/admission-reports-api', () => ({
  useGetAdmissionReportOptionsQuery: (_input: unknown, config: { skip: boolean }) => ({
    currentData: config.skip
      ? undefined
      : {
          reportTypes: ['Inquiry'],
          canGenerate: false,
          cycles: [],
          offerings: [],
          counsellors: [],
        },
  }),
}));
vi.mock('./admission-report-history', () => ({ default: () => null }));
vi.mock('./admission-report-preview', () => ({ default: () => null }));
vi.mock('./admission-report-filters', () => ({ default: () => null }));
vi.mock('next/navigation', async () => {
  const { useSyncExternalStore } = await import('react');
  const subscribe = (onChange: () => void) => {
    window.addEventListener('popstate', onChange);
    return () => window.removeEventListener('popstate', onChange);
  };
  return {
    usePathname: () => window.location.pathname,
    useSearchParams: () =>
      new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
    useRouter: () => ({ replace: (url: string) => navigate(url) }),
  };
});
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a
      {...props}
      href={href}
      onClick={(event) => {
        event.preventDefault();
        if (href) navigate(href);
      }}
    >
      {children}
    </a>
  ),
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));

function navigate(url: string) {
  window.history.replaceState(null, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

describe('Admissions Reports view access', () => {
  it('opens the report picker without a generation grant or a saved export', () => {
    navigate('/student/admissions/reports?type=Inquiry&page=2');
    render(<AdmissionReports />);

    expect(screen.queryByRole('link', { name: 'Generate report' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Preview report' }));
    expect(new URLSearchParams(window.location.search).get('view')).toBe('picker');

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Report' }));
    expect(
      screen.getByRole('option', { name: 'Inquiry Register and Follow-ups' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Document Verification' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: 'Inquiry Register and Follow-ups' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(window.location.search).toBe('?type=Inquiry&page=2');
  });
});
