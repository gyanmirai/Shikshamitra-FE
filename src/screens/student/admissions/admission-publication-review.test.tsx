import { it, vi, expect, beforeEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { AdmissionPublicationReview } from './admission-publication-review';

const service = vi.hoisted(() => ({
  preview: vi.fn(),
  apply: vi.fn(),
}));
vi.mock('src/redux/student/admissions/admission-publication-api', () => ({
  useGetAdmissionPublicationImpactQuery: service.preview,
  useApplyAdmissionVersionMutation: () => [service.apply, { isLoading: false }],
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock('src/components/iconify', () => ({ Iconify: () => null }));
vi.mock('react-redux', () => ({
  useSelector: () => ({ isChanges: false }),
  useDispatch: () => vi.fn(),
}));

const offering = {
  id: 'class1',
  code: 'C1',
  name: 'Class 1',
  previousVersion: 1,
  isActive: true,
  isClosed: false,
  inquiryCount: 5,
  inProgressCount: 2,
  finalizedCount: 3,
  versionCounts: [{ version: 1, inquiryCount: 5, inProgressCount: 2, finalizedCount: 3 }],
  blockingReasons: [] as string[],
};
const impact = {
  draftId: 'draft',
  version: 2,
  previousVersionId: 'v1',
  concurrencyStamp: 'stamp',
  reviewToken: 'reviewed',
  changes: [
    { label: 'Blood group required', kind: 'changed', before: 'Optional', after: 'Required' },
  ],
  offerings: [offering],
  blockingReasons: [],
};
beforeEach(() => {
  vi.clearAllMocks();
  service.preview.mockReturnValue({ currentData: impact, refetch: vi.fn() });
  service.apply.mockReturnValue({ unwrap: () => Promise.resolve() });
});

it('shows exact changes and linked offerings before confirming the reviewed version', async () => {
  const onClose = vi.fn();
  render(
    <AdmissionPublicationReview
      kind="forms"
      draftId="draft"
      name="Registration"
      onClose={onClose}
    />
  );
  expect(screen.getByText('Blood group required')).toBeVisible();
  expect(screen.getByText('Optional')).toBeVisible();
  expect(screen.getByText('Required')).toBeVisible();
  expect(screen.getByRole('heading', { name: 'What changed' })).toBeVisible();
  expect(screen.getByRole('heading', { name: 'What happens next' })).toBeVisible();
  expect(screen.getByRole('table', { name: 'Proposed changes' })).toBeVisible();
  const breakdown = screen.getByRole('button', { name: 'View class breakdown' });
  expect(breakdown).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('table', { name: 'Class breakdown' })).toBeNull();
  fireEvent.click(breakdown);
  const table = screen.getByRole('table', { name: 'Class breakdown' });
  const row = within(table).getByRole('row', { name: /Class 1/ });
  expect(
    within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
  ).toEqual(['v1', 'v2', '5', '2', '3']);
  fireEvent.click(screen.getByRole('button', { name: 'Save and apply' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(service.apply).toHaveBeenCalledWith({
    kind: 'forms',
    draftId: 'draft',
    reviewToken: 'reviewed',
    concurrencyStamp: 'stamp',
  });
});

it.each([7, 27])('keeps impact and class breakdown before all %s change rows', (count) => {
  const longLabel =
    'Additional guardian information for an application without a permanent address';
  service.preview.mockReturnValue({
    currentData: {
      ...impact,
      changes: [
        { label: 'Previous school', kind: 'removed', before: 'Text · Optional' },
        { label: 'Emergency contact', kind: 'changed', before: 'Optional', after: 'Required' },
        ...Array.from({ length: count - 2 }, (_, index) => ({
          label: `${longLabel} ${index + 1}`,
          kind: 'added',
          after: 'Text · Optional',
        })),
      ],
    },
  });
  render(
    <AdmissionPublicationReview
      kind="forms"
      draftId="draft"
      name="Registration"
      onClose={vi.fn()}
    />
  );
  const outcomes = screen.getByRole('heading', { name: 'What happens next' });
  const expand = screen.getByRole('button', { name: 'View class breakdown' });
  const changes = screen.getByRole('table', { name: 'Proposed changes' });
  expect(outcomes.compareDocumentPosition(expand)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(expand.compareDocumentPosition(changes)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(within(changes).getAllByRole('row')).toHaveLength(count + 1);
  expect(
    within(changes).getByRole('row', {
      name: /Emergency contact Changed Before Optional After Required/,
    })
  ).toBeVisible();
  expect(within(changes).getByText(`${longLabel} ${count - 2}`)).toBeInTheDocument();
  expect(screen.getByText(`${count - 2} added · 1 changed · 1 removed`)).toBeVisible();
  fireEvent.click(expand);
  expect(screen.getByRole('table', { name: 'Class breakdown' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Save and apply' })).toBeEnabled();
});

it('renders a recoverable load error inside the dialog and prevents publication', () => {
  const refetch = vi.fn();
  service.preview.mockReturnValue({ isError: true, error: { status: 500 }, refetch });
  render(
    <AdmissionPublicationReview
      kind="forms"
      draftId="draft"
      name="Registration"
      onClose={vi.fn()}
    />
  );
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Unable to load this review.');
  expect(within(dialog).getByRole('button', { name: 'Save and apply' })).toBeDisabled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Retry' }));
  expect(refetch).toHaveBeenCalledOnce();
  expect(service.apply).not.toHaveBeenCalled();
});

it('blocks the complete stage update if even one offering cannot adopt it', () => {
  service.preview.mockReturnValue({
    currentData: {
      ...impact,
      offerings: [
        offering,
        {
          ...offering,
          id: 'class2',
          name: 'Class 2',
          blockingReasons: ['Eligibility uses a removed field.'],
        },
      ],
    },
  });
  render(
    <AdmissionPublicationReview
      kind="workflows"
      draftId="draft"
      name="Standard stages"
      onClose={vi.fn()}
    />
  );
  expect(screen.getByText('Class 2 — Eligibility uses a removed field.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'View class breakdown' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
  expect(screen.getByRole('button', { name: 'Save and apply' })).toBeDisabled();
});

it('shows how many records continue on each saved version at a third publication', () => {
  service.preview.mockReturnValue({
    currentData: {
      ...impact,
      version: 3,
      offerings: [
        {
          ...offering,
          previousVersion: 2,
          inProgressCount: 5,
          versionCounts: [
            { version: 1, inquiryCount: 1, inProgressCount: 2, finalizedCount: 3 },
            { version: 2, inquiryCount: 4, inProgressCount: 3, finalizedCount: 0 },
          ],
        },
      ],
    },
  });
  render(
    <AdmissionPublicationReview kind="workflows" draftId="draft" name="Stages" onClose={vi.fn()} />
  );
  fireEvent.click(screen.getByRole('button', { name: 'View class breakdown' }));
  const rows = within(screen.getByRole('table', { name: 'Class breakdown' })).getAllByRole('row');
  expect(
    within(rows[1])
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
  ).toEqual(['v1', 'v3', '1', '2', '3']);
  expect(
    within(rows[2])
      .getAllByRole('cell')
      .map((cell) => cell.textContent)
  ).toEqual(['v2', '4', '3', '0']);
  expect(screen.getByText('Continue on their assigned versions.')).toBeVisible();
});

it('explains that a closed offering retains its existing admission stage', () => {
  service.preview.mockReturnValue({
    currentData: { ...impact, offerings: [{ ...offering, isClosed: true }] },
  });
  render(
    <AdmissionPublicationReview kind="workflows" draftId="draft" name="Stages" onClose={vi.fn()} />
  );
  fireEvent.click(screen.getByRole('button', { name: 'View class breakdown' }));
  expect(screen.getByText('Closed')).toBeVisible();
  expect(screen.getByText('v1 retained')).toBeVisible();
});

it('refreshes the impact after an apply conflict and requires another confirmation', async () => {
  const onClose = vi.fn();
  const refetch = vi.fn(() => ({ unwrap: async () => impact }));
  service.preview.mockReturnValue({ currentData: impact, refetch });
  service.apply.mockReturnValue({
    unwrap: async () => {
      throw new Error('The offering changed.');
    },
  });
  render(
    <AdmissionPublicationReview
      kind="forms"
      draftId="draft"
      name="Registration"
      onClose={onClose}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save and apply' }));
  await waitFor(() => expect(refetch).toHaveBeenCalledOnce());
  expect(service.apply).toHaveBeenCalledOnce();
  expect(onClose).not.toHaveBeenCalled();
});

it('blocks a restricted review without showing cached offering details', () => {
  service.preview.mockReturnValue({ currentData: impact, error: { status: 403 }, isError: true });
  render(
    <AdmissionPublicationReview
      kind="forms"
      draftId="draft"
      name="Registration"
      onClose={vi.fn()}
    />
  );
  expect(screen.getByText(/do not have permission/)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Save and apply' })).toBeDisabled();
  expect(screen.queryByText('Class 1')).toBeNull();
});

it('shows a closed registration profile update even with no current intake', () => {
  service.preview.mockReturnValue({
    currentData: { ...impact, offerings: [{ ...offering, isClosed: true }] },
  });
  render(
    <AdmissionPublicationReview
      kind="forms"
      formPurpose={1}
      draftId="draft"
      name="Registration"
      onClose={vi.fn()}
    />
  );
  fireEvent.click(screen.getByRole('radio', { name: 'All students' }));
  fireEvent.click(screen.getByRole('button', { name: 'View class breakdown' }));
  expect(screen.getByText('Closed')).toBeVisible();
  expect(screen.getByText('Profiles use v2')).toBeVisible();
});

it.each([
  ['New applicants only', false],
  ['All students', true],
] as const)('applies the selected Registration audience %s', async (audience, updateDetails) => {
  render(
    <AdmissionPublicationReview
      kind="forms"
      formPurpose={1}
      draftId="draft"
      name="Registration"
      onClose={vi.fn()}
    />
  );
  expect(screen.getByRole('radio', { name: 'New applicants only' })).toBeChecked();
  fireEvent.click(screen.getByRole('radio', { name: audience }));
  expect(screen.getByRole('radio', { name: audience })).toBeChecked();
  expect(screen.getByText('Continue on v1')).toBeVisible();
  expect(screen.getByText('Start on v2')).toBeVisible();
  expect(
    screen.getByText(
      updateDetails ? 'Missing required details show as Pending.' : 'Keep their current Details.'
    )
  ).toBeVisible();
  expect(service.preview).toHaveBeenLastCalledWith(
    { kind: 'forms', draftId: 'draft' },
    { refetchOnMountOrArgChange: true }
  );
  fireEvent.click(screen.getByRole('button', { name: 'Save and apply' }));
  await waitFor(() =>
    expect(service.apply).toHaveBeenCalledWith({
      kind: 'forms',
      draftId: 'draft',
      reviewToken: 'reviewed',
      concurrencyStamp: 'stamp',
      updateAdmittedStudentDetails: updateDetails,
    })
  );
});

it('discards stale impact and locks apply while a new preview loads', () => {
  service.preview.mockReturnValue({ currentData: impact, isFetching: true });
  render(<AdmissionPublicationReview kind="forms" draftId="draft" name="Form" onClose={vi.fn()} />);
  expect(screen.getByRole('button', { name: 'Save and apply' })).toBeDisabled();
  expect(screen.queryByText('Class 1')).toBeNull();
});

it('shows zero counts and leaves an unverified cohort unattributed', () => {
  service.preview.mockReturnValue({
    currentData: {
      ...impact,
      offerings: [
        { ...offering, inquiryCount: 0, inProgressCount: 0, finalizedCount: 0, versionCounts: [] },
        {
          ...offering,
          id: 'class2',
          name: 'Class 2',
          isActive: false,
          versionCounts: [
            { version: null, inquiryCount: 5, inProgressCount: 2, finalizedCount: 3 },
          ],
        },
      ],
    },
  });
  render(<AdmissionPublicationReview kind="forms" draftId="draft" name="Form" onClose={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'View class breakdown' }));
  const table = screen.getByRole('table', { name: 'Class breakdown' });
  expect(within(table).getAllByRole('cell', { name: '0' })).toHaveLength(3);
  const other = within(table).getByRole('row', { name: /Class 2/ });
  expect(within(other).getByRole('cell', { name: 'Unverified' })).toBeVisible();
  expect(within(other).getByText('When active')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Hide class breakdown' }));
  expect(screen.getByRole('button', { name: 'View class breakdown' })).toHaveAttribute(
    'aria-expanded',
    'false'
  );
});
