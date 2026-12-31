import type { ReactElement } from 'react';

import dayjs from 'dayjs';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { screen, within, waitFor, fireEvent, render as renderComponent } from '@testing-library/react';

import SchoolExitDrawer from './school-exit-drawer';

const state = vi.hoisted(() => ({ summary: null as any, summaryRequest: vi.fn(), transition: null as any, submit: vi.fn(), preview: vi.fn(), decide: vi.fn(), permissions: [{ name: 'Students.Records.Transitions.View', isGranted: true }, { name: 'Students.Records.Transitions.Add', isGranted: true }], error: false }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('react-redux', () => ({ useSelector: (fn: any) => fn({ auth: { permissions: state.permissions }, globalState: { currentYear: { id: 'year' } } }) }));
vi.mock('src/redux/student/records/student-record-transitions-api', () => ({
 useGetSchoolExitSummaryQuery: (input: { effectiveDate?: string }) => {
  state.summaryRequest(input);
  return { currentData: state.summary, isFetching: false, isError: state.error, refetch: vi.fn() };
 },
 useGetStudentRecordTransitionQuery: () => ({ currentData: state.transition, isFetching: false, refetch: vi.fn() }),
 usePreviewStudentRecordTransitionsMutation: () => [state.preview, { isLoading: false }],
 useSubmitStudentRecordTransitionsMutation: () => [state.submit, { isLoading: false }],
 useDecideStudentRecordTransitionMutation: () => [state.decide, { isLoading: false }],
}));
vi.mock('../onboarding/student-setup/student-assignment-drawer', () => ({ default: ({ children, actions }: any) => <div>{children}{actions}</div> }));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('src/components/custom-tooltip/info-tooltip-icon', () => ({ InfoTooltipIcon: () => null }));
vi.mock('src/components/toast', () => ({ shikshaMitraToast: { success: vi.fn() } }));
vi.mock('src/redux/student/records/student-record-photo-api', () => ({ useGetStudentRecordPhotoQuery: () => ({}) }));
const render = (element: ReactElement) => renderComponent(element, {
  wrapper: ({ children }) => <LocalizationProvider dateAdapter={AdapterDayjs}>{children}</LocalizationProvider>,
});
const props = { studentId: 'student', academicYearId: 'year', onClose: vi.fn() };
describe('School Exit drawer', () => {
 beforeEach(() => {
  vi.clearAllMocks(); state.transition = null; state.error = false; state.permissions = [{ name: 'Students.Records.Transitions.View', isGranted: true }, { name: 'Students.Records.Transitions.Add', isGranted: true }];
  state.summary = { studentName: 'Aarav Shah', canSubmit: true, studentConcurrencyStamp: 's', enrollmentConcurrencyStamp: 'e', fees: { status: 'Pending', detail: 'Outstanding dues', outstandingAmount: 5000 }, library: { status: 'Pending', detail: 'Two borrowed books', pendingCount: 2 }, documents: { status: 'NotApplicable', detail: 'No uploaded documents', items: [] }, pendingTransitions: [] };
 });
 it('shows owner balances and document evidence without invented completion or return claims', () => {
  render(<SchoolExitDrawer {...props} grNumber="GR-002" className="4 / A" />);
  expect(screen.getByRole('heading', { name: 'Aarav Shah' })).toBeVisible();
  expect(screen.getByText('GR-002 · 4 / A')).toBeVisible();
  expect(screen.queryByText(/Student status|Fees and books remain pending after exit|Student remains active while the request is pending/)).toBeNull();
  expect(screen.getByText('Pending items need independent approval.')).toBeVisible();
  const fees = screen.getByRole('button', { name: /Fees:.*5,000/ });
  expect(fees).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(fees);
  expect(fees).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByText('Outstanding dues')).toBeVisible();
  expect(screen.getByText(/5,000/)).toBeTruthy();
  expect(screen.getByText('2 books pending')).toBeTruthy();
  expect(screen.queryByText(/originals returned|complete/i)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Approve Exit' })).toBeNull();
 });
 it('does not submit without a reason', async () => {
  render(<SchoolExitDrawer {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Submit for Approval' }));
  await waitFor(() => expect(screen.getByText('Enter a reason.')).toBeTruthy());
  expect(state.preview).not.toHaveBeenCalled();
 });
 it('displays the stale exit reason and preserves rejection while preventing approval', () => {
  state.transition = { id: 't', academicYearId: 'year', studentId: 'student', outcome: 'Withdraw', status: 'Submitted', effectiveDate: '2026-10-28T00:00:00Z', canApprove: true, concurrencyStamp: 't1', readinessIssues: [{ code: 'Students:Records:InvalidTransitionYear', message: 'This School Exit belongs to a previous academic year.' }] };
  state.summary.canSubmit = false;
  render(<SchoolExitDrawer {...props} transition={state.transition} />);
  expect(screen.getByText('This School Exit belongs to a previous academic year.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Reject' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Approve Exit' })).not.toBeInTheDocument();
 });
 it('requires an independent reviewer reason for outstanding items', async () => {
  state.transition = { id: 't', academicYearId: 'year', studentId: 'student', outcome: 'Withdraw', status: 'PendingApproval', effectiveDate: '2026-10-28T00:00:00Z', reason: 'Family relocating', canApprove: true, concurrencyStamp: 't1', outstandingOverrideRequired: true, outstandingItems: [{ code: 'fees', message: 'Fees pending' }] };
  render(<SchoolExitDrawer {...props} transition={state.transition} />);
  fireEvent.click(screen.getByRole('button', { name: 'Approve Exit' }));
  await waitFor(() => expect(screen.getByText('Enter an approval reason for pending fees or books.')).toBeTruthy());
  expect(state.decide).not.toHaveBeenCalled();
 });
 it('keeps date editable when cleared and validates without crashing', async () => {
  render(<SchoolExitDrawer {...props} />);
  const field = screen.getByRole('group', { name: /Leaving date/ });
  fireEvent.click(screen.getByRole('button', { name: /Clear/ }));
  expect(within(field).getByRole('spinbutton', { name: 'Day' })).not.toHaveAttribute('aria-disabled', 'true');
  fireEvent.blur(field);
  await waitFor(() => expect(screen.getByText('Choose a leaving date.')).toBeTruthy());
 });
 it('sends the exact selected calendar date for the summary, preview and save', async () => {
  const selectedDate = dayjs().date(23).format('YYYY-MM-DD');
  state.preview.mockReturnValue({ unwrap: async () => ({ canSubmit: true, items: [{ ready: true, issues: [], studentConcurrencyStamp: 's2', enrollmentConcurrencyStamp: 'e2' }] }) });
  state.submit.mockReturnValue({ unwrap: async () => ({ items: [{ id: 'created' }], exceptions: [] }) });
  render(<SchoolExitDrawer {...props} />);
  fireEvent.click(screen.getByRole('button', { name: /Choose date/ }));
  const calendar = await screen.findByRole('grid');
  fireEvent.click(within(calendar).getByRole('gridcell', { name: '23' }));
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Family relocating' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit for Approval' }));

  await waitFor(() => expect(state.submit).toHaveBeenCalledTimes(1));
  expect(state.summaryRequest).toHaveBeenLastCalledWith(expect.objectContaining({ effectiveDate: selectedDate }));
  expect(state.preview.mock.calls[0][0].items[0].effectiveDate).toBe(selectedDate);
  expect(state.submit.mock.calls[0][0].items[0].effectiveDate).toBe(selectedDate);
 });
 it('shows the saved calendar date from a UTC-midnight response', () => {
  state.transition = { id: 't', outcome: 'Withdraw', status: 'Submitted', effectiveDate: '2026-12-23T00:00:00Z', reason: 'Family relocating' };
  render(<SchoolExitDrawer {...props} transition={state.transition} />);
  expect(screen.getByText('Leaving date: 23/12/2026')).toBeVisible();
  expect(state.summaryRequest).toHaveBeenLastCalledWith(expect.objectContaining({ effectiveDate: '2026-12-23' }));
 });
 it('blocks a cached summary after refresh fails', () => {
  state.error = true; render(<SchoolExitDrawer {...props} studentName="Private name" grNumber="GR-secret" className="Class secret" />);
  expect(screen.queryByText(/Private name|GR-secret|Class secret/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Submit for Approval' })).toBeDisabled();
 });
 it('removes mutation authority when grants are revoked', () => {
  state.permissions = []; render(<SchoolExitDrawer {...props} studentName="Private name" grNumber="GR-secret" className="Class secret" />);
  expect(screen.queryByText(/Private name|GR-secret|Class secret/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Submit for Approval' })).toBeDisabled();
  expect(screen.queryByText('Aarav Shah')).toBeNull();
 });
 it('retries an uncertain submission with exactly the same payload and key', async () => {
  state.preview.mockReturnValue({ unwrap: async () => ({ canSubmit: true, items: [{ ready: true, issues: [], studentConcurrencyStamp: 's2', enrollmentConcurrencyStamp: 'e2' }] }) });
  state.submit.mockReturnValueOnce({ unwrap: async () => { throw new Error('network'); } }).mockReturnValueOnce({ unwrap: async () => ({ items: [{ id: 'created' }], exceptions: [] }) });
  render(<SchoolExitDrawer {...props} />);
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Family relocating' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit for Approval' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Retry Submission' })).not.toBeDisabled());
  expect(screen.getByLabelText(/^Reason/)).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry Submission' }));
  await waitFor(() => expect(state.submit).toHaveBeenCalledTimes(2));
  expect(state.submit.mock.calls[1][0]).toEqual(state.submit.mock.calls[0][0]);
  expect(state.preview).toHaveBeenCalledTimes(1);
 });
 it('keeps a definitively rejected exit editable, displays the reason and uses a fresh submission key', async () => {
  state.preview.mockReturnValue({ unwrap: async () => ({ canSubmit: true, items: [{ ready: true, issues: [], studentConcurrencyStamp: 's2', enrollmentConcurrencyStamp: 'e2' }] }) });
  state.submit.mockReturnValueOnce({ unwrap: async () => { throw Object.assign(new Error('The leaving date falls outside the permitted range.'), { status: 400, data: { error: { message: 'The leaving date falls outside the permitted range.' } } }); } }).mockReturnValueOnce({ unwrap: async () => ({ items: [{ id: 'created' }], exceptions: [] }) });
  render(<SchoolExitDrawer {...props} />);
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Family relocating' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit for Approval' }));
  await screen.findByText('The leaving date falls outside the permitted range.');
  expect(screen.getByLabelText(/^Reason/)).not.toBeDisabled();
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Updated exit reason' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit for Approval' }));
  await waitFor(() => expect(state.submit).toHaveBeenCalledTimes(2));
  expect(state.submit.mock.calls[1][0].idempotencyKey).not.toBe(state.submit.mock.calls[0][0].idempotencyKey);
  expect(state.submit.mock.calls[1][0].items[0].reason).toBe('Updated exit reason');
 });
 it('shows a required reason when rejecting a clear exit', async () => {
  state.summary.fees = { status: 'Clear', detail: 'No fees pending', outstandingAmount: 0 };
  state.summary.library = { status: 'Clear', detail: 'No books pending', pendingCount: 0 };
  state.transition = { id: 't', outcome: 'Withdraw', status: 'Submitted', effectiveDate: '2026-10-28T00:00:00Z', reason: 'Moving', canApprove: true };
  render(<SchoolExitDrawer {...props} transition={state.transition} />);
  fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
  await waitFor(() => expect(screen.getByRole('textbox', { name: /Approval reason/ })).toHaveAttribute('aria-invalid', 'true'));
  expect(state.decide).not.toHaveBeenCalled();
 });
 it('allows an administrator to confirm a direct exit using the server capability', async () => {
  state.summary.canExitDirectly = true;
  state.preview.mockReturnValue({ unwrap: async () => ({ canSubmit: true, items: [{ ready: true, issues: [], studentConcurrencyStamp: 's2', enrollmentConcurrencyStamp: 'e2' }] }) });
  state.submit.mockReturnValue({ unwrap: async () => ({ items: [{ id: 'direct', status: 'Applied' }], exceptions: [] }) });
  render(<SchoolExitDrawer {...props} />);
  expect(screen.getByRole('button', { name: 'Confirm Exit' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Submit for Approval' })).toBeNull();
  fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: 'Family relocating' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Exit' }));
  const dialog = await screen.findByRole('dialog', { name: 'Confirm School Exit' });
  expect(state.submit).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm Exit' }));
  await waitFor(() => expect(state.submit).toHaveBeenCalledTimes(1));
 });
 it('opens a pending request from the student drawer and uses fresh decision authority', async () => {
  const pending = { id: 'pending', outcome: 'Withdraw', status: 'Submitted', effectiveDate: '2026-10-28T00:00:00Z', reason: 'Relocation', canApprove: false };
  state.summary.pendingTransitions = [pending];
  state.transition = { ...pending, canApprove: true, concurrencyStamp: 'fresh' };
  state.decide.mockReturnValue({ unwrap: async () => ({ status: 'Applied' }) });
  render(<SchoolExitDrawer {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Review request' }));
  expect(screen.getByText('Reason: Relocation')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Approve Exit' })).toBeEnabled();
  expect(screen.queryByRole('button', { name: 'Submit for Approval' })).toBeNull();
  fireEvent.change(screen.getByRole('textbox', { name: /Approval reason/ }), { target: { value: 'Reviewed outstanding obligations' } });
  fireEvent.click(screen.getByRole('button', { name: 'Approve Exit' }));
  await waitFor(() => expect(state.decide).toHaveBeenCalledWith(expect.objectContaining({ id: 'pending', command: 'approve', concurrencyStamp: 'fresh', outstandingReason: 'Reviewed outstanding obligations' })));
 });
 it('keeps approval unavailable to a requester with no server approval capability', () => {
  const pending = { id: 'pending', outcome: 'Withdraw', status: 'Submitted', effectiveDate: '2026-10-28T00:00:00Z', reason: 'Relocation', canApprove: true };
  state.summary.pendingTransitions = [pending];
  state.transition = { ...pending, canApprove: false, canCancel: true, concurrencyStamp: 'fresh' };
  render(<SchoolExitDrawer {...props} />);
  fireEvent.click(screen.getByRole('button', { name: 'Review request' }));
  expect(screen.queryByRole('button', { name: 'Approve Exit' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Cancel request' })).toBeEnabled();
 });
 it('does not present unavailable fees as zero or cleared', () => {
  state.summary.fees = { status: 'Unavailable', detail: 'Finance unavailable', outstandingAmount: null };
  render(<SchoolExitDrawer {...props} />);
  expect(screen.getByText('Unavailable')).toBeTruthy();
  expect(screen.queryByText(/₹0|cleared/i)).toBeNull();
 });
});
