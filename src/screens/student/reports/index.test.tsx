import type { ReactNode, ReactElement } from 'react';
import type { RecordsReportJob, RecordsReportInput } from 'src/redux/student/records/student-record-reports-api';

import { useSyncExternalStore } from 'react';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { act, render, screen, within, fireEvent } from '@testing-library/react';

import StudentReportsScreen from './index';

const mocks = vi.hoisted(() => ({
  location: { search: '' },
  listeners: new Set<() => void>(),
  create: vi.fn(),
  check: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
  reports: [] as {
    id: string;
    categoryId: string;
    description: string;
    render: () => ReactElement<{
      reportType?: string;
      savedRequest?: RecordsReportInput;
      onQueue?: (request: RecordsReportInput, previewed?: boolean) => Promise<void>;
    }>;
  }[],
  jobs: vi.fn(() => ({
    currentData: { items: [], totalCount: 0 },
    isFetching: false,
    refetch: vi.fn(),
  })),
}));
vi.mock('next/navigation', () => {
  const navigate = (href: string) => {
    mocks.location.search = new URL(href, 'http://localhost').search;
    mocks.listeners.forEach((notify) => notify());
  };
  return {
    useRouter: () => ({ push: navigate, replace: navigate }),
    usePathname: () => '/student/reports',
    useSearchParams: () => new URLSearchParams(useSyncExternalStore(
      (listener) => {
        mocks.listeners.add(listener);
        return () => { mocks.listeners.delete(listener); };
      },
      () => mocks.location.search
    )),
  };
});
vi.mock('src/components/toast', () => ({ shikshaMitraToast: mocks.toast }));
vi.mock('src/redux/session-cache', () => ({
  getAuthSessionCacheRevision: () => 1,
  isAuthSessionOwnerCurrent: () => true,
}));
vi.mock('src/components/common-report', () => ({
  default: ({
    subCategories,
    animateSelection,
  }: {
    subCategories: typeof mocks.reports;
    animateSelection?: boolean;
  }) => {
    mocks.reports = subCategories;
    return <div data-animate-selection={animateSelection}>Report catalog</div>;
  },
}));
vi.mock('src/components/custom-breadcrumbs', () => ({
  CustomBreadcrumbs: ({ action, links }: { action: ReactNode; links: {name:string;href?:string}[] }) => <header>{links.filter(link=>link.href).map(link=><a key={link.name} href={link.href}>{link.name}</a>)}{action}</header>,
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('./components/StudentRecordsReportForm', () => ({ default: () => <div /> }));
vi.mock('./components/VerifyStudentData', () => ({ default: () => <div /> }));
vi.mock('./components/AdmissionCategorywiseList', () => ({ default: () => <div /> }));
vi.mock('./components/StudentRecordsAiReportButton', () => ({
  StudentRecordsAiReportButton: () => <button type="button">Generate with AI</button>,
}));
vi.mock('src/components/customizabaleTable', () => ({
  default: ({ data }: { data: object[] }) => <div>{JSON.stringify(data)}</div>,
}));
vi.mock('react-redux', () => ({
  useSelector: (selector: (state: object) => unknown) => selector({
    auth: {
      sessionContext: { tenantId: 'tenant' }, user: { sub: 'user' },
      permissions: ['Students.Records.Reports.View', 'Students.Records.Reports.Add', 'Students.Records.StudentList.View']
        .map((name) => ({ name, isGranted: true })),
    },
    globalState: { currentYear: { id: 'year', name: '2026-2027' } },
  }),
}));
vi.mock('src/redux/student/records/student-record-reports-api', () => ({
  useGetRecordsReportJobsQuery: mocks.jobs,
  useCancelRecordsReportMutation: () => [vi.fn(), { isLoading: false }],
  useCreateRecordsReportMutation: () => [mocks.create, { isLoading: false }],
  useLazyGetRecordsReportPreviewQuery: () => [mocks.check],
  useDownloadRecordsReportMutation: () => [vi.fn(), { isLoading: false }],
}));

beforeEach(() => {
  mocks.location.search = '';
  vi.clearAllMocks();
});

describe('Student Reports active catalog and history', () => {
  it('groups the report type filter and only the standard generation action above history', () => {
    render(<StudentReportsScreen />);

    const controls = within(screen.getByRole('region', { name: 'Report history controls' }));
    expect(controls.getByRole('combobox', { name: 'Report type' })).toHaveTextContent(
      'All'
    );
    expect(controls.queryByRole('button', { name: 'Generate with AI' })).not.toBeInTheDocument();
    expect(controls.getByRole('button', { name: 'Generate report' })).toBeInTheDocument();
  });

  it('enables soft selection transitions for the Records catalogue', () => {
    render(<StudentReportsScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Generate report/i }));
    expect(screen.getByText('Report catalog')).toHaveAttribute('data-animate-selection', 'true');
  });

  it('routes each Compliance choice to its actual distinct report contract without removing the catalog', () => {
    render(<StudentReportsScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Generate report/i }));
    expect(
      mocks.reports
        .filter((report) => report.categoryId === 'Compliance')
        .map((report) => report.render().props.reportType)
    ).toEqual(['UdiseBaseline', 'GujaratCompliance', 'IdentityExceptions', 'EligibilityTracking']);
    expect(mocks.reports.filter((report) => report.categoryId !== 'Compliance')).toHaveLength(21);
    expect(mocks.reports.filter((report) => report.categoryId === 'Summaries').map((report) => report.render().props.reportType).filter(Boolean)).toEqual([
      'DivisionStrength', 'AgeSummary', 'AgeStudentList', 'GenderStrength', 'GenderSummary',
      'AdmissionCategoryList', 'StudentDataVerification',
    ]);
    expect(mocks.reports.find((report) => report.render().props.reportType === 'MotherTongueSummary')?.categoryId).toBe('Demographics');
  });

  it('enables the four working lists in their existing categories', () => {
    render(<StudentReportsScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Generate report/i }));
    const categoryFor = (reportType: string) =>
      mocks.reports.find((report) => report.render().props.reportType === reportType)?.categoryId;
    expect(categoryFor('DivisionStudentList')).toBe('Student Lists');
    expect(categoryFor('GrNumberStudentList')).toBe('Student Lists');
    expect(categoryFor('AgeStudentList')).toBe('Summaries');
    expect(categoryFor('LeftStudentList')).toBe('Birthday & Dates');
  });

  it('opens the seven remaining reports from their existing catalog cards', () => {
    render(<StudentReportsScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Generate report/i }));
    const routes = {
      'address-label-report': 'AddressLabels',
      'student-detail-information-form': 'StudentDetailForm',
      'student-register': 'StudentRegister',
      'student-register-with-address': 'StudentRegisterWithAddress',
      'new-student-admission-report': 'NewStudentAdmissions',
      'admission-categorywise-list': 'AdmissionCategoryList',
      'verify-student-data': 'StudentDataVerification',
    };
    Object.entries(routes).forEach(([id, type]) => {
      const report = mocks.reports.find((item) => item.id === id);
      expect(report?.render().props.reportType).toBe(type);
      expect(report?.description).not.toMatch(/^Unavailable/);
    });
  });

  it('enables contact, birthday and demographic reports in their existing categories', () => {
    render(<StudentReportsScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Generate report/i }));
    const types = new Set([
      'StudentContactList',
      'BirthdayWishList',
      'ReligionSummary',
      'CasteCategorySummary',
      'BloodGroupSummary',
    ]);
    expect(
      mocks.reports.flatMap((report) => {
        const type = report.render().props.reportType;
        return type && types.has(type) ? [[type, report.categoryId]] : [];
      })
    ).toEqual([
      ['StudentContactList', 'Student Lists'],
      ['BirthdayWishList', 'Birthday & Dates'],
      ['ReligionSummary', 'Demographics'],
      ['CasteCategorySummary', 'Demographics'],
      ['BloodGroupSummary', 'Demographics'],
    ]);
  });

  it('reads actual generated jobs instead of rendering the two fixture reports', () => {
    render(<StudentReportsScreen />);
    expect(mocks.jobs).toHaveBeenCalled();
    expect(screen.queryByText(/2025-12-0[12]/)).not.toBeInTheDocument();
  });

  it('shows queue progress and opens history only after the report is accepted', async () => {
    let accept!: (job: RecordsReportJob) => void;
    mocks.create.mockReturnValue({
      abort: vi.fn(), unwrap: () => new Promise<RecordsReportJob>((resolve) => { accept = resolve; }),
    });
    render(<StudentReportsScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Generate report/i }));
    const request: RecordsReportInput = {
      reportType: 'StudentContactList',
      academicYearId: 'year',
      divisionId: 'division',
      format: 'pdf',
    };
    const form = mocks.reports.find((report) => report.id === 'student-contact-list')?.render();
    expect(form?.props.onQueue).toBeDefined();
    act(() => { form?.props.onQueue?.(request, true); });
    expect(screen.getByRole('status')).toHaveTextContent('Queueing report');
    expect(screen.getByText('Report catalog')).toBeVisible();
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ ...request, skipCount: 0, maxResultCount: 100 }));
    await act(async () => accept({
      id: 'queued', request, reportType: request.reportType, status: 'Queued', creationTime: '2026-12-08',
      expiresAt: '2026-12-15', canDownload: false,
    }));
    expect(screen.queryByText('Report catalog')).not.toBeInTheDocument();
    expect(screen.queryByText('Queueing report…')).not.toBeInTheDocument();
  });

  it('keeps the picker open and skips creation when direct queue finds no matching rows', async () => {
    mocks.check.mockReturnValue({
      abort: vi.fn(), unsubscribe: vi.fn(), unwrap: async () => ({ totalCount: 0 }),
    });
    render(<StudentReportsScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Generate report/i }));
    const form = mocks.reports.find((report) => report.id === 'student-contact-list')?.render();
    const request: RecordsReportInput = {
      reportType: 'StudentContactList', academicYearId: 'year', divisionId: 'division', format: 'pdf',
    };
    await act(async () => { await form?.props.onQueue?.(request); });
    expect(mocks.check).toHaveBeenCalledWith(expect.objectContaining({
      reportType: request.reportType,
      academicYearId: request.academicYearId,
      divisionId: request.divisionId,
      skipCount: 0,
      maxResultCount: 1,
    }));
    expect(mocks.check.mock.calls[0][0]).not.toHaveProperty('format');
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.toast.error).toHaveBeenCalledWith({ message: 'No records match this report’s filters.' });
    expect(screen.getByText('Report catalog')).toBeVisible();
  });

  it('retries a failed queue with the same key and ignores duplicate clicks while pending', async () => {
    let fail!: (error: Error) => void;
    mocks.create.mockReturnValueOnce({
      abort: vi.fn(),
      unwrap: () => new Promise<RecordsReportJob>((_resolve, reject) => { fail = reject; }),
    });
    mocks.create.mockReturnValueOnce({
      abort: vi.fn(),
      unwrap: async () => { throw new Error('Offline'); },
    });
    render(<StudentReportsScreen />);
    fireEvent.click(screen.getByRole('button', { name: /Generate report/i }));
    const form = mocks.reports.find((report) => report.id === 'student-contact-list')?.render();
    const request: RecordsReportInput = { reportType: 'StudentContactList', academicYearId: 'year' };

    act(() => {
      form?.props.onQueue?.(request, true);
      form?.props.onQueue?.(request, true);
    });
    expect(mocks.create).toHaveBeenCalledTimes(1);

    await act(async () => fail(new Error('Offline')));
    expect(screen.queryByText('Queueing report…')).not.toBeInTheDocument();
    expect(screen.getByText('Report catalog')).toBeVisible();
    expect(mocks.toast.error).toHaveBeenCalled();

    await act(async () => { await form?.props.onQueue?.(request, true); });
    expect(mocks.create).toHaveBeenCalledTimes(2);
    expect(mocks.create.mock.calls[0][0].clientKey).toBe(mocks.create.mock.calls[1][0].clientKey);
  });
});

it('routes the Student Records breadcrumb to the canonical Records landing page', () => {
 render(<StudentReportsScreen/>);
 expect(screen.getByRole('link',{name:'Student Records'})).toHaveAttribute('href','/student/profile');
});
