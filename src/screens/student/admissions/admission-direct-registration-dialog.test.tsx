import type { AdmissionCycle } from 'src/redux/student/admissions/admission-cycles-api';
import type { AdmissionOfferingListItem } from 'src/redux/student/admissions/admission-offerings-api';

import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { useRef, useState, useEffect, useCallback } from 'react';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import AdmissionDirectRegistrationDialog from './admission-direct-registration-dialog';

const state = vi.hoisted(() => ({
  loadCycles: vi.fn(),
  loadOfferings: vi.fn(),
  findFamilies: vi.fn(),
  start: vi.fn(),
  push: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  close: vi.fn(),
  cyclesError: false,
  offeringsError: false,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: state.push }) }));
vi.mock('./use-admission-unsaved-changes', () => ({ useAdmissionUnsavedChanges: vi.fn() }));
vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    error: state.error,
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
    success: state.success,
  },
}));
vi.mock('./admission-dialog-title', () => ({
  AdmissionDialogTitle: ({ title }: { title: string }) => title,
}));
vi.mock('src/redux/student/admissions/admission-cycles-api', () => ({
  useLazyGetAdmissionCyclesQuery: () => [state.loadCycles, { isError: state.cyclesError }],
}));
vi.mock('src/redux/student/admissions/admission-offerings-api', () => ({
  useLazyGetAdmissionOfferingsQuery: () => [state.loadOfferings, { isError: state.offeringsError }],
}));
vi.mock('src/redux/student/admissions/admission-applications-api', () => ({
  useReviewAdmissionDirectRegistrationMutation: () => [state.findFamilies, { isFetching: false }],
  useStartAdmissionDirectRegistrationMutation: () => [state.start, { isLoading: false }],
  useGetAdmissionApplicationCounsellorsQuery: () => ({ currentData: [] }),
}));
vi.mock('@mui/x-date-pickers', () => ({
  DatePicker: ({
    onChange,
    slotProps,
  }: {
    onChange: (value: { isValid: () => boolean; format: () => string }) => void;
    slotProps?: { textField?: { error?: boolean } };
  }) => (
    <div aria-invalid={slotProps?.textField?.error || undefined}>
      <input
        aria-label="Date of birth"
        onChange={(event) => onChange({ isValid: () => true, format: () => event.target.value })}
      />
    </div>
  ),
}));
vi.mock('src/components/custom-select', () => ({
  default: ({
    label,
    value,
    options,
    onChange,
    disabled,
    helperText,
  }: {
    label: string;
    value: string | number;
    options: { value: string | number; label: string }[];
    onChange: (value: string) => void;
    disabled?: boolean;
    helperText?: string;
  }) => (
    <>
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Select</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {helperText && <span>{helperText}</span>}
    </>
  ),
}));
type Option = { id: string; name: string };
vi.mock('src/components/paginated-search-select', () => ({
  PaginatedSearchSelect: ({
    label,
    value,
    fetchOptions,
    onChange,
    disabled,
    noOptionsText,
  }: {
    label: string;
    value: Option | null;
    disabled?: boolean;
    noOptionsText?: string;
    fetchOptions: (query: string, page: number) => Promise<{ data: Option[]; hasMore: boolean }>;
    onChange: (event: unknown, option: Option | null) => void;
  }) => {
    const [options, setOptions] = useState<Option[]>([]);
    const [more, setMore] = useState(false);
    const initialFetch = useRef(fetchOptions);
    const load = useCallback(async (page: number) => {
      try {
        const result = await initialFetch.current('', page);
        setOptions((old) => (page === 1 ? result.data : [...old, ...result.data]));
        setMore(result.hasMore);
      } catch {
        setOptions([]);
      }
    }, []);
    useEffect(() => {
      load(1);
    }, [load]);
    return (
      <>
        <select
          aria-label={label}
          value={value?.id ?? ''}
          disabled={disabled}
          onChange={(event) =>
            onChange(null, options.find((option) => option.id === event.target.value) ?? null)
          }
        >
          <option value="">Select</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
        {!options.length && <span>{noOptionsText}</span>}
        {more && (
          <button type="button" onClick={() => load(2)}>
            More {label}
          </button>
        )}
      </>
    );
  },
}));

const cycle = {
  id: 'cycle-1',
  name: 'Admissions 2026',
  academicYearId: 'year-1',
  status: 1,
  windowStatus: 1,
} as AdmissionCycle;
const offering = {
  id: 'rte-1',
  name: 'Class 1 RTE',
  admissionCycleId: cycle.id,
  track: 1,
  entryMode: 1,
  isActive: true,
  availabilityStatus: 2,
  boardName: 'CBSE',
  mediumName: 'English',
  standardName: 'Class 1',
} as AdmissionOfferingListItem;
const mobileMatchedFamily = {
  familyId: 'family-1',
  applicantId: 'sibling-1',
  applicantName: 'Raj Student',
  canLinkFamily: true,
  matchByMobile: true,
  matchByEmail: false,
  parents: [
    {
      sourceApplicantId: 'sibling-1',
      relationship: 'father',
      name: 'Raj',
      firstName: 'Raj',
      mobile: '9876543210',
    },
  ],
};
const store = configureStore({ reducer: { confirmPopup: () => ({ isChanges: false }) } });
const renderDrawer = () =>
  render(
    <Provider store={store}>
      <AdmissionDirectRegistrationDialog open academicYearId="year-1" onClose={state.close} />
    </Provider>
  );
const selectOffering = async () => {
  await screen.findByRole('option', { name: cycle.name });
  fireEvent.change(screen.getByLabelText('Admission cycle'), { target: { value: cycle.id } });
  await screen.findByRole('option', { name: offering.name });
  fireEvent.change(screen.getByLabelText('Admission offering'), { target: { value: offering.id } });
};
const fillApplicant = (email = 'parent@example.com') => {
  const firstNames = screen.getAllByLabelText(/First name/);
  fireEvent.change(firstNames[0], { target: { value: 'Riya' } });
  fireEvent.change(firstNames[1], { target: { value: 'Aarti' } });
  fireEvent.change(screen.getByLabelText('Date of birth'), { target: { value: '2018-01-01' } });
  fireEvent.change(screen.getByLabelText('Gender'), { target: { value: 'Female' } });
  fireEvent.change(screen.getByLabelText(/Mobile/), { target: { value: '9876543210' } });
  fireEvent.change(screen.getByLabelText('Relationship'), { target: { value: 'mother' } });
  fireEvent.change(screen.getByRole('textbox', { name: /^Email/ }), { target: { value: email } });
};
beforeEach(() => {
  vi.clearAllMocks();
  state.cyclesError = false;
  state.offeringsError = false;
  state.loadCycles.mockImplementation(() => ({
    unwrap: async () => ({ totalCount: 1, items: [cycle] }),
  }));
  state.loadOfferings.mockImplementation(() => ({
    unwrap: async () => ({ totalCount: 1, items: [offering] }),
  }));
  state.findFamilies.mockImplementation(() => ({
    unwrap: async () => ({ possibleDuplicate: false, matches: [] }),
  }));
  state.start.mockImplementation(() => ({ unwrap: async () => ({ id: 'application-1' }) }));
});

describe('Special direct-registration entry', () => {
  it('starts registration with canonical Other gender', async () => {
    renderDrawer();
    await selectOffering();
    fillApplicant();
    fireEvent.change(screen.getByLabelText('Gender'), { target: { value: 'Other' } });
    await screen.findByText(/No family is available to link/);
    fireEvent.click(await screen.findByRole('button', { name: 'Start registration' }));
    await waitFor(() => expect(state.start).toHaveBeenCalledOnce());
    expect(state.start).toHaveBeenCalledWith(expect.objectContaining({ applicantGender: 'Other' }));
  });
  it('keeps only the selected first parent in the drawer and in the request', async () => {
    renderDrawer();
    await selectOffering();
    fillApplicant();
    await screen.findByText(/No family is available to link/);
    expect(screen.queryByRole('heading', { name: 'Family Contacts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Add other/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Main school contact')).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: 'Start registration' }));
    await waitFor(() => expect(state.start).toHaveBeenCalledOnce());
    expect(state.start).toHaveBeenCalledWith(
      expect.objectContaining({
        parentRelationship: 'mother',
        guardianFirstName: 'Aarti',
        guardianMobile: '9876543210',
        guardianEmail: 'parent@example.com',
        familyContacts: { mainContactRelationship: 'mother' },
      })
    );
    expect(state.findFamilies).toHaveBeenCalledOnce();
  });

  it('confirms the matching family without replacing the entered parent details', async () => {
    state.findFamilies.mockImplementation(() => ({
      unwrap: async () => ({ possibleDuplicate: false, matches: [mobileMatchedFamily] }),
    }));
    renderDrawer();
    await selectOffering();
    fillApplicant('Entered@Example.COM');
    await screen.findByText(/Possible siblings found/);
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm Siblings' });
    expect(within(dialog).getByText('Raj Student')).toBeVisible();
    expect(within(dialog).queryByLabelText('Parent')).not.toBeInTheDocument();
    expect(state.start).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm siblings' }));
    await waitFor(() =>
      expect(state.start).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          existingFamilyId: 'family-1',
          existingParentApplicantId: 'sibling-1',
          familyLinkOnly: true,
          parentRelationship: 'mother',
          guardianFirstName: 'Aarti',
          guardianMobile: '9876543210',
          guardianEmail: 'entered@example.com',
          familyContacts: { mainContactRelationship: 'mother' },
          createSeparateFamily: false,
        })
      )
    );
  });

  it('allows choosing a family when phone and email match different families', async () => {
    state.findFamilies.mockImplementation(() => ({
      unwrap: async () => ({
        possibleDuplicate: false,
        matches: [
          mobileMatchedFamily,
          {
            familyId: 'family-2',
            applicantId: 'sibling-2',
            applicantName: 'Other child',
            canLinkFamily: true,
            matchByEmail: true,
            matchByMobile: false,
            parents: [],
          },
        ],
      }),
    }));
    renderDrawer();
    await selectOffering();
    fillApplicant('entered@example.com');
    await screen.findByText(/Possible siblings found/);
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm Siblings' });
    expect(within(dialog).getByRole('button', { name: 'Confirm siblings' })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Family'), { target: { value: 'family-2' } });
    expect(
      within(within(dialog).getByRole('list', { name: 'Children in this family' })).getByText(
        'Other child'
      )
    ).toBeVisible();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm siblings' }));
    await waitFor(() =>
      expect(state.start).toHaveBeenCalledWith(
        expect.objectContaining({
          existingFamilyId: 'family-2',
          existingParentApplicantId: 'sibling-2',
          familyLinkOnly: true,
          guardianFirstName: 'Aarti',
          guardianEmail: 'entered@example.com',
          guardianMobile: '9876543210',
          parentRelationship: 'mother',
        })
      )
    );
  });

  it.each([2, 3])(
    'selects a registration-first offering for special admission type %s',
    async (track) => {
      const specialOffering = {
        ...offering,
        id: `special-${track}`,
        name: `Special offering ${track}`,
        track,
      };
      state.loadOfferings.mockImplementation(() => ({
        unwrap: async () => ({ totalCount: 1, items: [specialOffering] }),
      }));
      renderDrawer();
      await screen.findByRole('option', { name: cycle.name });
      fireEvent.change(screen.getByLabelText('Admission cycle'), { target: { value: cycle.id } });
      fireEvent.change(screen.getByLabelText('Admission type'), {
        target: { value: String(track) },
      });
      await screen.findByRole('option', { name: specialOffering.name });
      fireEvent.change(screen.getByLabelText('Admission offering'), {
        target: { value: specialOffering.id },
      });
      expect(screen.getByRole('button', { name: 'Start registration' })).toBeEnabled();
      expect(state.loadOfferings).toHaveBeenLastCalledWith(
        expect.objectContaining({ track, entryMode: undefined })
      );
    }
  );
  it('loads only current-year published/open cycles and selected special-track active/direct/open offerings', async () => {
    state.loadCycles.mockImplementation(() => ({
      unwrap: async () => ({
        totalCount: 2,
        items: [cycle, { ...cycle, id: 'other-year', name: 'Old year', academicYearId: 'year-0' }],
      }),
    }));
    state.loadOfferings.mockImplementation(() => ({
      unwrap: async () => ({
        totalCount: 5,
        items: [
          offering,
          { ...offering, id: 'general', name: 'General', track: 0 },
          { ...offering, id: 'inquiry', name: 'Inquiry', entryMode: 0 },
          { ...offering, id: 'inactive', name: 'Inactive', isActive: false },
          { ...offering, id: 'closed', name: 'Closed', availabilityStatus: 4 },
        ],
      }),
    }));
    renderDrawer();
    await selectOffering();
    expect(state.loadCycles).toHaveBeenCalledWith(
      expect.objectContaining({
        academicYearId: 'year-1',
        status: 1,
        windowStatus: 1,
        maxResultCount: 25,
      })
    );
    expect(state.loadOfferings).toHaveBeenCalledWith(
      expect.objectContaining({
        admissionCycleId: cycle.id,
        track: 1,
        entryMode: 1,
        isActive: true,
        availabilityStatus: 2,
        maxResultCount: 25,
      })
    );
    ['General', 'Inquiry', 'Inactive', 'Closed', 'Old year'].forEach((name) =>
      expect(screen.queryByRole('option', { name })).not.toBeInTheDocument()
    );
    expect(screen.getByRole('dialog', { name: 'Start Special Registration' })).toBeInTheDocument();
  });
  it('pages available offerings and resets the selected offering/family context when admission type changes', async () => {
    state.loadOfferings.mockImplementation((input) => ({
      unwrap: async () => ({
        totalCount: 26,
        items: input.skipCount ? [{ ...offering, id: 'rte-26', name: 'Class 26 RTE' }] : [offering],
      }),
    }));
    renderDrawer();
    await selectOffering();
    fireEvent.click(screen.getByRole('button', { name: 'More Admission offering' }));
    await screen.findByRole('option', { name: 'Class 26 RTE' });
    expect(state.loadOfferings).toHaveBeenCalledWith(
      expect.objectContaining({ skipCount: 25, maxResultCount: 25 })
    );
    fireEvent.change(screen.getByLabelText('Admission type'), { target: { value: '2' } });
    await waitFor(() =>
      expect(state.loadOfferings).toHaveBeenLastCalledWith(expect.objectContaining({ track: 2 }))
    );
    expect(screen.getByLabelText('Admission offering')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Start registration' })).toBeDisabled();
  });
  it.each([2, 3])(
    'requests server-filtered legacy Both offerings for type %s on the first page',
    async (track) => {
      const inquiryOffering = {
        ...offering,
        id: 'inquiry-first',
        name: 'Inquiry-first special offering',
        track,
        entryMode: 0,
      };
      const legacyOffering = {
        ...offering,
        id: 'legacy-both',
        name: 'Legacy registration offering',
        track,
        entryMode: 2,
      };
      state.loadOfferings.mockImplementation((input) => ({
        unwrap: async () => ({
          totalCount: input.forSpecialRegistration ? 1 : 26,
          items: input.forSpecialRegistration ? [legacyOffering] : [inquiryOffering],
        }),
      }));
      renderDrawer();
      await screen.findByRole('option', { name: cycle.name });
      fireEvent.change(screen.getByLabelText('Admission cycle'), { target: { value: cycle.id } });
      fireEvent.change(screen.getByLabelText('Admission type'), {
        target: { value: String(track) },
      });
      await waitFor(() =>
        expect(state.loadOfferings).toHaveBeenLastCalledWith(
          expect.objectContaining({ track, entryMode: undefined, forSpecialRegistration: true })
        )
      );
      expect(screen.queryByRole('option', { name: inquiryOffering.name })).not.toBeInTheDocument();
      await screen.findByRole('option', { name: legacyOffering.name });
      fireEvent.change(screen.getByLabelText('Admission offering'), {
        target: { value: legacyOffering.id },
      });
      expect(screen.getByRole('button', { name: 'Start registration' })).toBeEnabled();
      expect(state.loadOfferings).toHaveBeenLastCalledWith(
        expect.objectContaining({ track, skipCount: 0 })
      );
    }
  );
  it('focuses the editable date field when its invalid picker group is the first error', async () => {
    renderDrawer();
    await selectOffering();
    fireEvent.change(screen.getAllByLabelText(/First name/)[0], { target: { value: 'Riya' } });
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    await waitFor(() => expect(screen.getByLabelText('Date of birth')).toHaveFocus());
    expect(state.start).not.toHaveBeenCalled();
  });
  it('requires email and checks valid contact details automatically before starting registration', async () => {
    renderDrawer();
    await selectOffering();
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    await screen.findByText('Applicant first name is required.');
    await waitFor(() => expect(screen.getAllByLabelText(/First name/)[0]).toHaveFocus());
    expect(state.start).not.toHaveBeenCalled();
    fillApplicant('');
    const email = screen.getByRole('textbox', { name: /^Email/ });
    expect(email).toBeRequired();
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    await screen.findByText(/email is required/i);
    expect(state.findFamilies).not.toHaveBeenCalled();
    expect(state.start).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: 'Check existing families' })
    ).not.toBeInTheDocument();
    fireEvent.change(email, {
      target: { value: 'Parent+Direct@Example.COM' },
    });
    expect(email).toHaveValue('parent+direct@example.com');
    expect(screen.getByRole('button', { name: 'Start registration' })).toBeDisabled();
    await screen.findByText(/No family is available to link/);
    expect(state.findFamilies).toHaveBeenCalledExactlyOnceWith({
      admissionOfferingId: offering.id,
      applicantName: 'Riya',
      applicantDateOfBirth: '2018-01-01',
      guardianMobile: '9876543210',
      guardianEmail: 'parent+direct@example.com',
    });
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    await waitFor(() => expect(state.close).toHaveBeenCalledOnce());
    expect(state.start).toHaveBeenCalledWith(
      expect.objectContaining({
        admissionOfferingId: offering.id,
        requestId: expect.any(String),
        applicantFirstName: 'Riya',
        guardianFirstName: 'Aarti',
        guardianMobile: '9876543210',
        guardianEmail: 'parent+direct@example.com',
        existingFamilyId: null,
        createSeparateFamily: false,
      })
    );
    expect(state.success).toHaveBeenCalledOnce();
    expect(state.push).toHaveBeenCalledWith(
      '/student/admissions/pipeline?application=application-1'
    );
  });
  it('preserves data and RequestId on failed submit; never reports success for a missing application id', async () => {
    state.start.mockImplementation(() => ({ unwrap: async () => ({}) }));
    renderDrawer();
    await selectOffering();
    fillApplicant();
    await screen.findByText(/No family is available to link/);
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    await waitFor(() =>
      expect(state.error).toHaveBeenCalledWith(
        expect.objectContaining({
          message: expect.stringMatching(/Registration response did not include/),
        })
      )
    );
    expect(state.success).not.toHaveBeenCalled();
    expect(state.close).not.toHaveBeenCalled();
    expect(screen.getAllByLabelText(/First name/)[0]).toHaveValue('Riya');
    const firstRequestId = state.start.mock.calls[0][0].requestId;
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    await waitFor(() => expect(state.start).toHaveBeenCalledTimes(2));
    expect(state.start.mock.calls[1][0].requestId).toBe(firstRequestId);
  });

  it('cancels the shared sibling popup without creating another family or changing the draft', async () => {
    state.findFamilies.mockImplementation(() => ({
      unwrap: async () => ({ possibleDuplicate: false, matches: [mobileMatchedFamily] }),
    }));
    renderDrawer();
    await selectOffering();
    fillApplicant();
    await screen.findByText(/Possible siblings found/);
    expect(
      screen.queryByRole('button', { name: 'Create a separate family' })
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm Siblings' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(state.start).not.toHaveBeenCalled();
    expect(screen.getAllByLabelText(/First name/)[1]).toHaveValue('Aarti');
    expect(screen.getByLabelText('Relationship')).toHaveValue('mother');
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    expect(await screen.findByRole('dialog', { name: 'Confirm Siblings' })).toBeVisible();
  });

  it('blocks the duplicate student before the sibling confirmation, even with no family match', async () => {
    state.findFamilies.mockImplementation(() => ({
      unwrap: async () => ({ possibleDuplicate: true, matches: [] }),
    }));
    renderDrawer();
    await selectOffering();
    fillApplicant();
    await screen.findByText(/Possible duplicate student found/);
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    const dialog = await screen.findByRole('dialog', { name: 'Possible Duplicate Student' });
    expect(
      within(dialog).queryByRole('button', { name: 'Confirm siblings' })
    ).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Back to form' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(state.start).not.toHaveBeenCalled();
    expect(screen.getAllByLabelText(/First name/)[0]).toHaveValue('Riya');
    state.findFamilies.mockImplementation(() => ({
      unwrap: async () => ({ possibleDuplicate: false, matches: [] }),
    }));
    fireEvent.change(screen.getAllByLabelText(/First name/)[0], { target: { value: 'Rina' } });
    await screen.findByText(/No family is available to link/);
    expect(state.findFamilies).toHaveBeenLastCalledWith(
      expect.objectContaining({ applicantName: 'Rina' })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    await waitFor(() => expect(state.start).toHaveBeenCalledOnce());
  });

  it('shows the common duplicate popup when creation detects a newer duplicate', async () => {
    state.start.mockImplementation(() => ({
      unwrap: async () => {
        const error = new Error('Duplicate student');
        Object.assign(error, {
          data: {
            errorCode: 'Admissions.DirectRegistration.DuplicateStudent',
            detail: 'Duplicate student',
          },
        });
        throw error;
      },
    }));
    renderDrawer();
    await selectOffering();
    fillApplicant();
    await screen.findByText(/No family is available to link/);
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    const dialog = await screen.findByRole('dialog', { name: 'Possible Duplicate Student' });
    expect(within(dialog).getByRole('button', { name: 'Back to form' })).toBeEnabled();
    expect(state.start).toHaveBeenCalledOnce();
    expect(state.success).not.toHaveBeenCalled();
    expect(state.error).not.toHaveBeenCalled();
  });

  it('ignores an older family result after mobile changes while the check is in flight', async () => {
    const staleFamily = {
      familyId: 'old-family',
      applicantId: 'old-child',
      applicantName: 'Old child',
      canLinkFamily: true,
      parents: [],
    };
    let resolveOld!: (result: {
      possibleDuplicate: boolean;
      matches: (typeof staleFamily)[];
    }) => void;
    state.findFamilies.mockImplementationOnce(() => ({
      unwrap: () =>
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
    }));
    renderDrawer();
    await selectOffering();
    fillApplicant();
    await waitFor(() => expect(state.findFamilies).toHaveBeenCalledTimes(1));
    expect(screen.getByRole('button', { name: 'Start registration' })).toBeDisabled();
    expect(screen.getByLabelText(/Mobile/)).toBeEnabled();
    fireEvent.change(screen.getByLabelText(/Mobile/), { target: { value: '9876543211' } });
    await screen.findByText(/No family is available to link/);
    expect(state.findFamilies).toHaveBeenCalledTimes(2);
    expect(state.findFamilies).toHaveBeenLastCalledWith({
      admissionOfferingId: offering.id,
      applicantName: 'Riya',
      applicantDateOfBirth: '2018-01-01',
      guardianMobile: '9876543211',
      guardianEmail: 'parent@example.com',
    });
    await act(async () => resolveOld({ possibleDuplicate: true, matches: [staleFamily] }));
    expect(screen.queryByText(/Possible duplicate student found/)).not.toBeInTheDocument();
    expect(screen.getByText(/No family is available to link/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Start registration' })).toBeEnabled();
  });
  it('runs a fresh automatic check when the email changes', async () => {
    renderDrawer();
    await selectOffering();
    fillApplicant();
    await screen.findByText(/No family is available to link/);
    fireEvent.change(screen.getByRole('textbox', { name: /^Email/ }), {
      target: { value: 'changed@example.com' },
    });
    expect(screen.queryByText(/No family is available to link/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start registration' })).toBeDisabled();
    await screen.findByText(/No family is available to link/);
    expect(state.findFamilies).toHaveBeenCalledTimes(2);
    expect(state.findFamilies).toHaveBeenLastCalledWith({
      admissionOfferingId: offering.id,
      applicantName: 'Riya',
      applicantDateOfBirth: '2018-01-01',
      guardianMobile: '9876543210',
      guardianEmail: 'changed@example.com',
    });
    expect(screen.queryByRole('option', { name: 'Guardian' })).not.toBeInTheDocument();
  });
  it('blocks registration on a failed family check and retries the same contact details', async () => {
    state.findFamilies.mockImplementationOnce(() => ({
      unwrap: async () => {
        throw new Error('Lookup unavailable');
      },
    }));
    renderDrawer();
    await selectOffering();
    fillApplicant();
    const retry = await screen.findByRole('button', { name: 'Retry family check' });
    expect(screen.getByRole('button', { name: 'Start registration' })).toBeDisabled();
    expect(screen.queryByText(/No family is available to link/)).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /^Email/ })).toHaveValue('parent@example.com');
    expect(state.start).not.toHaveBeenCalled();
    fireEvent.click(retry);
    await screen.findByText(/No family is available to link/);
    expect(state.findFamilies).toHaveBeenCalledTimes(2);
    expect(state.findFamilies.mock.calls[1][0]).toEqual(state.findFamilies.mock.calls[0][0]);
    expect(screen.getByRole('button', { name: 'Start registration' })).toBeEnabled();
  });
  it('requires explicit Father or Mother for the first parent before creating an account-ready admission', async () => {
    renderDrawer();
    await selectOffering();
    fillApplicant();
    fireEvent.change(screen.getByLabelText('Relationship'), { target: { value: '' } });
    await screen.findByText(/No family is available to link/);
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    await screen.findByText('Select Father or Mother.');
    expect(state.start).not.toHaveBeenCalled();
  });
  it('locks all conflicting interactions during submit and restores the form after a server rejection', async () => {
    let reject!: (error: unknown) => void;
    state.start.mockImplementation(() => ({
      unwrap: () =>
        new Promise((_resolve, rejectRequest) => {
          reject = rejectRequest;
        }),
    }));
    renderDrawer();
    await selectOffering();
    fillApplicant();
    await screen.findByText(/No family is available to link/);
    fireEvent.click(screen.getByRole('button', { name: 'Start registration' }));
    await waitFor(() => expect(state.start).toHaveBeenCalledOnce());
    expect(screen.getByRole('button', { name: 'Close Direct Registration' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByLabelText('Admission type')).toBeDisabled();
    reject({ data: { detail: 'This offering is no longer open.' } });
    await waitFor(() =>
      expect(state.error).toHaveBeenCalledWith({ message: 'This offering is no longer open.' })
    );
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    expect(state.success).not.toHaveBeenCalled();
    expect(state.close).not.toHaveBeenCalled();
  });
  it('shows a recoverable API error rather than treating the request as an empty successful result', async () => {
    state.cyclesError = true;
    state.loadCycles.mockImplementation(() => ({
      unwrap: async () => {
        throw new Error('Unavailable');
      },
    }));
    const view = renderDrawer();
    expect(state.error).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringMatching(/Admission choices could not be loaded/),
      })
    );
    expect(screen.getByRole('button', { name: 'Start registration' })).toBeDisabled();
    await waitFor(() => expect(state.loadCycles).toHaveBeenCalledOnce());
    state.cyclesError = false;
    state.loadCycles.mockImplementation(() => ({
      unwrap: async () => ({ totalCount: 1, items: [cycle] }),
    }));
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    view.unmount();
    renderDrawer();
    await screen.findByRole('option', { name: cycle.name });
  });
  it('protects unsaved applicant data when cancelling', async () => {
    renderDrawer();
    await selectOffering();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Discard Unsaved Registration?')).toBeInTheDocument();
    expect(state.close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(state.close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(state.close).not.toHaveBeenCalled();
    await waitFor(() => expect(state.close).toHaveBeenCalledOnce());
  });
});
