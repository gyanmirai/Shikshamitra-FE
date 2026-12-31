import { it, vi, expect, describe, afterEach, beforeEach } from 'vitest';
import { act, render, screen, cleanup, waitFor, fireEvent } from '@testing-library/react';

import EsiStatutorySettings from './esi-statutory-settings';

const mocks = vi.hoisted(() => ({
  save: vi.fn(),
  readAttention: vi.fn(),
  retryAttention: vi.fn(),
  preview: vi.fn(),
  retryDraft: vi.fn(),
  pending: false,
  attentionFailed: false,
  draftFailed: false,
  hasEarningClassificationIssue: false,
  loading: false,
  saving: false,
  attention: 0,
  error: false,
  settings: {
    current: {
      id: 'version-1',
      enabled: true,
      concurrencyStamp: 'stamp-1',
      effectiveMonth: '1900-01',
      registrationNumber: '',
      coveredSince: null as string | null,
      isCancelled: false,
    },
    history: [] as {
      id: string;
      enabled: boolean;
      concurrencyStamp: string;
      effectiveMonth: string;
      registrationNumber: string;
      coveredSince: string | null;
      isCancelled: boolean;
    }[],
    suggestedEffectiveMonth: '2026-10',
    hasSchoolWideScope: true,
  },
}));
vi.mock('react-redux', () => ({ useSelector: () => [] }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('src/utils/permissions', () => ({ hasGrantedPermission: () => true }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: vi.fn() } }));
vi.mock('./esi-enrollment-drawer', () => ({ EsiEnrollmentDrawer: () => null }));
vi.mock('./esi-override-dialog', () => ({ default: () => null }));
vi.mock('./esi-configuration-employees', () => ({
  EsiConfigurationEmployees: ({ readiness }: { readiness: string }) => (
    <div>Staff filter: {readiness}</div>
  ),
}));
vi.mock('./esi-unsaved-navigation', () => ({
  useEsiUnsavedNavigation: () => ({
    requestNavigation: (fn: () => void) => fn(),
    confirmation: null,
  }),
}));
vi.mock('src/redux/hr/statutory-scheme-api', () => ({
  useGetEsiAttentionQuery: (month: string, { skip }: { skip: boolean }) => {
    if (!skip) mocks.readAttention(month);
    return {
      data: { employeesNeedingAttention: 99 },
      currentData:
        skip || mocks.pending
          ? undefined
          : {
              employeesNeedingAttention: mocks.attention,
              hasEarningClassificationIssue: mocks.hasEarningClassificationIssue,
            },
      isError: !skip && mocks.attentionFailed,
      refetch: mocks.retryAttention,
    };
  },
  usePreviewEsiImpactQuery: (body: unknown, { skip }: { skip: boolean }) => {
    if (!skip) mocks.preview(body);
    return {
      data: { summary: { employeesNeedingAttention: 99, coveredEmployeeCount: 99 } },
      currentData:
        skip || mocks.pending
          ? undefined
          : {
              summary: {
                employeesNeedingAttention: 3,
                coveredEmployeeCount: 12,
                employeeContributionTotal: 123,
                employerContributionTotal: 456,
                blockingIssues: [],
              },
            },
      isError: !skip && mocks.draftFailed,
      refetch: mocks.retryDraft,
    };
  },
  useGetEsiRuleQuery: () => ({
    data: { employeePercentage: 99 },
    currentData: mocks.pending
      ? undefined
      : {
          employeePercentage: 0.75,
          employeeShareDailyWageExemption: 176,
          employerPercentage: 3.25,
          standardWageCeiling: 21000,
          disabilityWageCeiling: 25000,
        },
  }),
  useGetEsiComponentTreatmentsQuery: () => ({ data: [] }),
}));
vi.mock('src/redux/hr/esi-configuration-api', () => ({
  useGetEsiConfigurationQuery: () => ({
    data: mocks.loading || mocks.error ? undefined : mocks.settings,
    isLoading: mocks.loading,
    isError: mocks.error,
    refetch: vi.fn(),
  }),
  useSaveEsiConfigurationMutation: () => [mocks.save, { isLoading: mocks.saving }],
}));

const initial = {
  current: {
    id: 'version-1',
    enabled: true,
    concurrencyStamp: 'stamp-1',
    effectiveMonth: '1900-01',
    registrationNumber: '',
    coveredSince: null,
    isCancelled: false,
  },
  history: [],
  suggestedEffectiveMonth: '2026-09',
  hasSchoolWideScope: true,
};
describe('Compact ESIC settings', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.pending = false;
    mocks.attentionFailed = false;
    mocks.draftFailed = false;
    mocks.hasEarningClassificationIssue = false;
    mocks.settings = structuredClone(initial);
    mocks.loading = false;
    mocks.saving = false;
    mocks.attention = 0;
    mocks.error = false;
    mocks.save.mockReset().mockImplementation((body) => ({
      unwrap: () =>
        Promise.resolve({ ...mocks.settings, current: { ...mocks.settings.current, ...body } }),
    }));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });
  it('loads the scoped saved count and classification warning without previewing staff rows', async () => {
    vi.useFakeTimers();
    mocks.hasEarningClassificationIssue = true;
    mocks.settings.hasSchoolWideScope = false;
    render(<EsiStatutorySettings />);
    await act(async () => vi.advanceTimersByTimeAsync(600));
    expect(mocks.readAttention).toHaveBeenCalledWith('09-2026');
    expect(screen.getByRole('link', { name: 'Review earnings' })).toBeVisible();
    expect(screen.getByText('0.75%')).toBeVisible();
    expect(mocks.preview).not.toHaveBeenCalled();
  });
  it('skips staff status and impact when payroll is external', async () => {
    vi.useFakeTimers();
    mocks.settings.current.enabled = false;
    render(<EsiStatutorySettings />);
    await act(async () => vi.advanceTimersByTimeAsync(600));
    expect(mocks.readAttention).not.toHaveBeenCalled();
    expect(mocks.preview).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Review Staff' })).toBeNull();
  });
  it.each([true, false])(
    'uses the selected month when a scheduled policy switches calculation to %s',
    async (enabled) => {
      mocks.settings.current.enabled = !enabled;
      mocks.settings.history = [
        {
          ...mocks.settings.current,
          effectiveMonth: '2026-09',
          id: 'next',
          enabled,
        },
      ];
      render(<EsiStatutorySettings />);
      if (enabled) {
        expect(mocks.readAttention).toHaveBeenCalledWith('09-2026');
        expect(screen.getByRole('button', { name: 'Review Staff' })).toBeEnabled();
      } else {
        await act(async () => {
          fireEvent.click(screen.getByRole('radio', { name: 'Calculate in ShikshaMitra' }));
        });
        expect(mocks.readAttention).not.toHaveBeenCalled();
        expect(screen.queryByRole('button', { name: 'Review Staff' })).toBeNull();
      }
    }
  );
  it('debounces valid edits and keeps saved staff review separate from draft totals', async () => {
    vi.useFakeTimers();
    render(<EsiStatutorySettings />);
    const registration = screen.getByLabelText('ESIC registration number');
    fireEvent.change(registration, { target: { value: 'ONE' } });
    await act(async () => vi.advanceTimersByTimeAsync(300));
    fireEvent.change(registration, { target: { value: 'TWO' } });
    await act(async () => vi.advanceTimersByTimeAsync(499));
    expect(mocks.preview).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(mocks.preview).toHaveBeenCalledWith(
      expect.objectContaining({
        monthYear: '09-2026',
        configurationDraft: expect.objectContaining({ registrationNumber: 'TWO' }),
      })
    );
    expect(screen.getByText(/12 staff covered.*123.*456.*3 staff need attention/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Review Staff' }));
    expect(screen.getByText('Staff filter: all')).toBeVisible();
    mocks.preview.mockClear();
    fireEvent.change(registration, { target: { value: 'X'.repeat(101) } });
    expect(screen.queryByText(/12 staff covered/)).toBeNull();
    await act(async () => vi.advanceTimersByTimeAsync(600));
    expect(mocks.preview).not.toHaveBeenCalled();
  });
  it('never reuses prior rates, attention or totals for a different payroll month', async () => {
    vi.useFakeTimers();
    mocks.attention = 2;
    render(<EsiStatutorySettings />);
    mocks.pending = true;
    fireEvent.change(screen.getByLabelText('Changes effective from'), {
      target: { value: '2026-06' },
    });
    await act(async () => vi.advanceTimersByTimeAsync(500));
    expect(mocks.readAttention).toHaveBeenLastCalledWith('06-2026');
    expect(mocks.preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        monthYear: '06-2026',
        configurationDraft: expect.objectContaining({ effectiveMonth: '2026-06' }),
      })
    );
    expect(screen.getByRole('button', { name: 'Review Staff' })).toBeDisabled();
    expect(screen.getByLabelText('Loading statutory rates')).toBeInTheDocument();
    expect(screen.getByText(/Checking staff ESIC status/)).toBeVisible();
    expect(screen.queryByText(/staff need attention|staff covered|99%/)).toBeNull();
  });
  it('retries the failed read and preserves valid draft input', async () => {
    vi.useFakeTimers();
    mocks.attentionFailed = true;
    render(<EsiStatutorySettings />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.retryAttention).toHaveBeenCalledOnce();
    expect(screen.queryByText(/No staff issues/)).toBeNull();
    mocks.attentionFailed = false;
    mocks.draftFailed = true;
    fireEvent.change(screen.getByLabelText('ESIC registration number'), {
      target: { value: 'EDIT' },
    });
    await act(async () => vi.advanceTimersByTimeAsync(500));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mocks.retryDraft).toHaveBeenCalledOnce();
    expect(screen.getByLabelText('ESIC registration number')).toHaveValue('EDIT');
    expect(screen.queryByText(/12 staff covered/)).toBeNull();
  });
  it('saves June setup and preserves the selected month and registration after a protected-period rejection', async () => {
    mocks.save.mockReturnValue({
      unwrap: () =>
        Promise.reject(
          Object.assign(new Error('Protected payroll'), {
            status: 409,
            data: { errorCode: 'HR:Payroll:EsiConfigurationLocked' },
          })
        ),
    });
    render(<EsiStatutorySettings />);
    fireEvent.change(screen.getByLabelText('Changes effective from'), {
      target: { value: '2026-06' },
    });
    fireEvent.change(screen.getByLabelText('ESIC registration number'), {
      target: { value: 'JUNE-DRAFT' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText(/This change would affect locked, finalized, or paid payroll/);
    expect(screen.getByLabelText('Changes effective from')).toHaveValue('2026-06');
    expect(screen.getByLabelText('ESIC registration number')).toHaveValue('JUNE-DRAFT');
    const attempted = mocks.save.mock.calls[0][0];
    mocks.save.mockReturnValue({
      unwrap: () => Promise.resolve({ ...mocks.settings, suggestedEffectiveMonth: '2026-12' }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(2));
    expect(mocks.save.mock.calls[1][0]).toEqual(attempted);
  });
  it('shows registration details only for payroll calculation', async () => {
    render(<EsiStatutorySettings />);
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByLabelText('Apply from')).toBeNull();
    expect(screen.getByLabelText('ESIC registration number')).toHaveValue('');
    expect(screen.getByText(/Locked payroll and issued payslips stay unchanged/)).toBeVisible();
    expect(screen.queryByRole('button', { name: /preview|schedule/i })).toBeNull();
    expect(screen.queryByText(/Employees needing attention/)).toBeNull();
    expect(screen.getByRole('radio', { name: 'Calculate in ShikshaMitra' })).toBeChecked();
    expect(screen.queryByLabelText('ESIC eligibility basis')).toBeNull();
    expect(screen.queryByText('Use administrator rate override')).toBeNull();
    expect(screen.queryByText('Earning classifications')).toBeNull();
    expect(screen.getByLabelText('Coverage start date')).toBeVisible();
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: 'Handle externally' }));
    });
    expect(screen.getByRole('radio', { name: 'Handle externally' })).toBeChecked();
    expect(screen.queryByLabelText('Coverage start date')).toBeNull();
    expect(screen.getByText('Unsaved changes', { exact: true })).toBeVisible();
    expect(screen.queryByLabelText('ESIC registration number')).toBeNull();
  });
  it('explains calculation through keyboard-accessible section information', async () => {
    render(<EsiStatutorySettings />);
    expect(screen.queryByText(/Eligibility uses full-month/)).toBeNull();
    await act(async () =>
      screen.getByRole('button', { name: 'Contributions information' }).focus()
    );
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/Eligibility uses full-month/);
  });
  it('opens the staff list with attention filtering and can collapse it', () => {
    mocks.attention = 2;
    render(<EsiStatutorySettings />);
    expect(screen.getByText('2 staff need attention before payroll.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Review Staff' }));
    expect(screen.getByText('Staff filter: needsAttention')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Hide Staff' }));
    expect(screen.queryByText('Staff filter: needsAttention')).toBeNull();
  });
  it('shows all staff when none need attention', () => {
    render(<EsiStatutorySettings />);
    fireEvent.click(screen.getByRole('button', { name: 'Review Staff' }));
    expect(screen.getByText('Staff filter: all')).toBeVisible();
  });
  it('shows saved history on demand without changing the draft', async () => {
    mocks.settings.history = [mocks.settings.current];
    render(<EsiStatutorySettings />);
    await act(async () => {
      fireEvent.change(screen.getByLabelText('ESIC registration number'), {
        target: { value: 'DRAFT' },
      });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Change History' }));
    expect(screen.getByText('School default: Calculated in ShikshaMitra')).toBeVisible();
    expect(screen.getByLabelText('ESIC registration number')).toHaveValue('DRAFT');
    fireEvent.click(screen.getByRole('button', { name: 'Hide History' }));
    expect(screen.queryByText('School default: Calculated in ShikshaMitra')).toBeNull();
  });
  it('locks conflicting actions during saving', () => {
    mocks.saving = true;
    mocks.settings.history = [mocks.settings.current];
    render(<EsiStatutorySettings />);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Change History' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Review Staff' })).toBeDisabled();
  });
  it('saves directly with concurrency and idempotency, without confirmation', async () => {
    render(<EsiStatutorySettings />);
    fireEvent.change(screen.getByLabelText('ESIC registration number'), {
      target: { value: 'REG-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith(
        expect.objectContaining({
          enabled: true,
          registrationNumber: 'REG-123',
          coveredSince: null,
          concurrencyStamp: 'stamp-1',
          idempotencyKey: expect.any(String),
        })
      )
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mocks.save.mock.calls[0][0]).toHaveProperty(
      'effectiveMonth',
      mocks.settings.suggestedEffectiveMonth
    );
    expect(mocks.save.mock.calls[0][0]).not.toHaveProperty('previewFingerprint');
  });
  it('preserves drafts and reuses the request key after a failure', async () => {
    mocks.save.mockReturnValue({ unwrap: () => Promise.reject(new Error('network')) });
    render(<EsiStatutorySettings />);
    fireEvent.change(screen.getByLabelText('ESIC registration number'), {
      target: { value: 'DRAFT' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText(/Your changes are preserved/);
    expect(screen.getByLabelText('ESIC registration number')).toHaveValue('DRAFT');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(2));
    expect(mocks.save.mock.calls[0][0].idempotencyKey).toBe(
      mocks.save.mock.calls[1][0].idempotencyKey
    );
  });
  it('does not replace unsaved input or its concurrency token on background refresh', async () => {
    const view = render(<EsiStatutorySettings />);
    fireEvent.change(screen.getByLabelText('ESIC registration number'), {
      target: { value: 'DRAFT' },
    });
    mocks.settings = {
      ...mocks.settings,
      current: {
        ...mocks.settings.current,
        registrationNumber: 'NEW',
        concurrencyStamp: 'stamp-2',
      },
    };
    view.rerender(<EsiStatutorySettings />);
    expect(screen.getByLabelText('ESIC registration number')).toHaveValue('DRAFT');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith(
        expect.objectContaining({ concurrencyStamp: 'stamp-1' })
      )
    );
  });
  it('uses a form-shaped skeleton and never treats a failed load as enabled', () => {
    mocks.loading = true;
    const view = render(<EsiStatutorySettings />);
    expect(screen.getByLabelText('Loading ESIC settings')).toHaveAttribute('aria-busy', 'true');
    mocks.loading = false;
    mocks.error = true;
    view.rerender(<EsiStatutorySettings />);
    expect(screen.getByText('ESIC settings could not be loaded.')).toBeVisible();
    expect(screen.queryByRole('radio')).toBeNull();
  });
  it('keeps school-scoped configuration read only for restricted HR users', () => {
    mocks.settings.hasSchoolWideScope = false;
    render(<EsiStatutorySettings />);
    expect(screen.getByRole('radio', { name: 'Calculate in ShikshaMitra' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  });
});
