import type { ReactNode, AnchorHTMLAttributes } from 'react';

import { shikshaMitraToast } from 'src/components/toast';
import { it, vi, expect, describe, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

import AdmissionReports from '.';

const state = vi.hoisted(() => ({
  auth: {
    permissions: [{ name: 'Students.Admissions.Reports.View', isGranted: true }],
    sessionContext: { tenantId: 'school-1' },
    user: { sub: 'staff-1' },
  },
  globalState: { currentYear: { id: 'year-1', name: '2026–2027' } },
}));

const { catalog, checkPreview, createExport, allowNavigation } = vi.hoisted(() => ({
  catalog: { canGenerate: false },
  checkPreview: vi.fn(),
  createExport: vi.fn(),
  allowNavigation: vi.fn(),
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
          canGenerate: catalog.canGenerate,
          cycles: [],
          offerings: [],
          counsellors: [],
        },
  }),
  useLazyPreviewAdmissionReportQuery: () => [checkPreview],
  useCreateAdmissionReportExportMutation: () => [createExport],
}));
vi.mock('./admission-report-history', () => ({
  default: ({ actions }: { actions?: ReactNode }) => <>{actions}</>,
}));
vi.mock('./admission-report-preview', () => ({ default: () => null }));
vi.mock('./admission-report-filters', () => ({
  default: ({ onQueue }: { onQueue?: (request: object) => void }) =>
    onQueue ? (
      <button
        type="button"
        onClick={() => onQueue({ reportType: 'Inquiry', academicYearId: 'year-1', source: 2 })}
      >
        Queue export
      </button>
    ) : null,
}));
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
    useRouter: () => ({
      replace: (url: string) => {
        if (allowNavigation() !== false) navigate(url);
      },
    }),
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
// The browser smoke check covers picker animation. Happy DOM cannot reliably cancel native animations.
vi.mock('framer-motion', () => ({
  motion: { div: ({ children }: { children: ReactNode }) => <div>{children}</div> },
  AnimatePresence: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));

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

describe('Admissions Reports direct export', () => {
  afterEach(() => {
    state.auth.permissions.splice(1);
    catalog.canGenerate = false;
    vi.clearAllMocks();
  });

  function openInquiryPicker() {
    state.auth.permissions.push({ name: 'Students.Admissions.Reports.Add', isGranted: true });
    catalog.canGenerate = true;
    navigate('/student/admissions/reports?view=picker&type=Inquiry&page=2');
    render(<AdmissionReports />);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Report' }));
    fireEvent.click(screen.getByRole('option', { name: 'Inquiry Register and Follow-ups' }));
  }

  it('checks the applied filters and queues the full Excel export from the picker', async () => {
    checkPreview.mockReturnValue({ unwrap: async () => ({ totalCount: 12 }) });
    createExport.mockReturnValue({ unwrap: async () => ({ status: 'Queued' }) });
    openInquiryPicker();
    fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));
    await waitFor(() => expect(window.location.search).toBe(''));
    expect(checkPreview).toHaveBeenCalledWith({
      owner: 'school-1:staff-1',
      request: {
        reportType: 'Inquiry',
        academicYearId: 'year-1',
        source: 2,
        format: 'pdf',
        skipCount: 0,
        maxResultCount: 1,
      },
    });
    expect(createExport).toHaveBeenCalledWith({
      owner: 'school-1:staff-1',
      request: {
        reportType: 'Inquiry',
        academicYearId: 'year-1',
        source: 2,
        format: 'pdf',
        clientKey: expect.any(String),
      },
    });
  });

  it('keeps the queue locked until the history navigation settles', async () => {
    allowNavigation.mockReturnValueOnce(false);
    checkPreview.mockReturnValue({ unwrap: async () => ({ totalCount: 12 }) });
    createExport.mockReturnValue({ unwrap: async () => ({ id: 'job', status: 'Queued' }) });
    openInquiryPicker();
    const queueButton = screen.getByRole('button', { name: 'Queue export' });
    fireEvent.click(queueButton);

    expect(await screen.findByText('Opening report history…')).toBeInTheDocument();
    expect(queueButton.closest('[inert]')).not.toBeNull();
    expect(new URLSearchParams(window.location.search).get('view')).toBe('picker');
  });

  it('keeps the configured picker open when no records match', async () => {
    checkPreview.mockReturnValue({ unwrap: async () => ({ totalCount: 0 }) });
    openInquiryPicker();
    fireEvent.click(screen.getByRole('button', { name: 'Queue export' }));
    await waitFor(() =>
      expect(shikshaMitraToast.error).toHaveBeenCalledWith({
        message: 'No records match this report’s filters.',
      })
    );
    expect(createExport).not.toHaveBeenCalled();
    expect(new URLSearchParams(window.location.search).get('view')).toBe('picker');
  });
});
