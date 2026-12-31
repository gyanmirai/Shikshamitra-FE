import type { FormEvent } from 'react';
import type { AdmissionFormField } from 'src/redux/student/admissions/admission-forms-api';
import type { AdmissionOfferingListItem } from 'src/redux/student/admissions/admission-offerings-api';

import { useFormik } from 'formik';
import userEvent from '@testing-library/user-event';
import { shikshaMitraToast } from 'src/components/toast';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { it, vi, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';

import AdmissionInquiryFormPage from './admission-inquiry-form-page';
import { useAdmissionInquiryDialog } from './use-admission-inquiry-dialog';
import {
  validateAdmissionInquiry,
  type AdmissionInquiryFormValues,
} from './admission-inquiry-model';

vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden="true" /> }));

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('./use-admission-inquiry-dialog', () => ({ useAdmissionInquiryDialog: vi.fn() }));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
    warning: vi.fn(),
  },
}));

const preferredClassMessage =
  'Preferred class must match the selected offering (Class 1). Choose a matching offering or change the preferred class.';

function controller(overrides: Record<string, unknown> = {}) {
  return {
    formik: {
      values: {
        admissionCycleId: 'cycle-1',
        boardId: 'board-1',
        mediumId: 'medium-1',
        standardId: 'standard-1',
        offeringId: 'offering-1',
        source: 0,
        sourceDetail: '',
        fields: { FIRST_NAME: '', GUARDIAN_MOBILE: '', PREFERRED_CLASS: 'Class 2' },
      },
      errors: {
        fields: {
          FIRST_NAME: 'Applicant first name is required',
          GUARDIAN_MOBILE: 'Guardian mobile is required',
          PREFERRED_CLASS: preferredClassMessage,
        },
      },
      touched: { fields: {} },
      submitCount: 1,
      dirty: true,
      handleSubmit: vi.fn(),
      handleBlur: vi.fn(),
      setFieldValue: vi.fn(),
      setTouched: vi.fn(),
      setValues: vi.fn(),
    },
    periods: [{ id: 'cycle-1', name: '2026-27' }],
    academicLoading: false,
    academicError: false,
    canCreateInquiry: true,
    boards: [{ id: 'board-1', name: 'CBSE' }],
    mediums: [{ id: 'medium-1', name: 'English' }],
    standards: [{ id: 'standard-1', name: 'Class 1' }],
    offerings: [{ id: 'offering-1', name: 'Class 1 offering' }],
    selectedOffering: { id: 'offering-1', standardName: 'Class 1' },
    fields: [
      {
        id: 'first',
        code: 'FIRST_NAME',
        label: 'Applicant first name',
        fieldType: 0,
        required: true,
        readOnly: false,
      },
      {
        id: 'mobile',
        code: 'GUARDIAN_MOBILE',
        label: 'Guardian mobile',
        fieldType: 4,
        required: true,
        readOnly: false,
      },
      {
        id: 'preferred',
        code: 'PREFERRED_CLASS',
        label: 'Preferred class',
        bindingKey: 'Preference.Class',
        fieldType: 0,
        required: false,
        readOnly: false,
      },
    ],
    sections: [
      {
        id: 'student',
        name: 'Student details',
        fields: [
          {
            id: 'first',
            code: 'FIRST_NAME',
            label: 'Applicant first name',
            fieldType: 0,
            required: true,
            readOnly: false,
          },
          {
            id: 'mobile',
            code: 'GUARDIAN_MOBILE',
            label: 'Guardian mobile',
            fieldType: 4,
            required: true,
            readOnly: false,
          },
          {
            id: 'preferred',
            code: 'PREFERRED_CLASS',
            label: 'Preferred class',
            bindingKey: 'Preference.Class',
            fieldType: 0,
            required: false,
            readOnly: false,
          },
        ],
      },
    ],
    classCapacity: { capacity: 24, remainingSeats: 24, isFull: false },
    offeringsLoading: false,
    offeringsError: false,
    runtimeLoading: false,
    runtimeError: false,
    formLoading: false,
    workflowLoading: false,
    allowedSources: [0],
    policy: { requireSourceDetailFor: [] },
    matches: [],
    currentGuardianPhone: '',
    requestError: null,
    busy: false,
    ...overrides,
  };
}

function useValidationController() {
  const fixture = controller();
  const fields = fixture.fields as AdmissionFormField[];
  const formik = useFormik<AdmissionInquiryFormValues>({
    initialValues: fixture.formik.values as AdmissionInquiryFormValues,
    validate: (values) =>
      validateAdmissionInquiry(
        values,
        fields,
        null,
        fixture.selectedOffering as AdmissionOfferingListItem
      ),
    onSubmit: vi.fn(),
  });
  return { ...fixture, formik } as unknown as ReturnType<typeof useAdmissionInquiryDialog>;
}

it('copies a checked address into the Inquiry create values sent by Formik', async () => {
  const submit = vi.fn();
  function useAddressController() {
    const fixture = controller();
    const fields = [
      {
        id: 'current',
        code: 'CURRENT',
        label: 'Current street',
        bindingKey: 'Address.AddressLine1',
        fieldType: 0,
      },
      {
        id: 'same',
        code: 'SAME',
        label: 'Same address',
        bindingKey: 'PermanentAddress.SameAsCurrent',
        fieldType: 9,
      },
      {
        id: 'permanent',
        code: 'PERMANENT',
        label: 'Permanent street',
        bindingKey: 'PermanentAddress.Line1',
        fieldType: 0,
      },
    ].map((field) => ({ ...field, bindingType: 0, required: false, readOnly: false }));
    const formik = useFormik({ initialValues: fixture.formik.values, onSubmit: submit });
    return {
      ...fixture,
      formik,
      fields,
      sections: [{ ...fixture.sections[0], fields }],
    } as unknown as ReturnType<typeof useAdmissionInquiryDialog>;
  }
  vi.mocked(useAdmissionInquiryDialog).mockImplementation(useAddressController);
  render(<AdmissionInquiryFormPage />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('textbox', { name: 'Current street' }));
  await user.paste('Inquiry current road');
  await user.click(screen.getByRole('checkbox', { name: 'Same address' }));
  await waitFor(() =>
    expect(screen.getByRole('textbox', { name: 'Permanent street' })).toHaveValue(
      'Inquiry current road'
    )
  );
  expect(screen.getByRole('textbox', { name: 'Permanent street' })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Create Inquiry' }));
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({
        fields: expect.objectContaining({
          CURRENT: 'Inquiry current road',
          SAME: 'true',
          PERMANENT: 'Inquiry current road',
        }),
      }),
      expect.anything()
    )
  );
});

it('does not display publication requirements or disable capture for a legacy published form', () => {
  vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
    controller({
      configurationIssues: ['Add a required Student name field before publishing.'],
    }) as unknown as ReturnType<typeof useAdmissionInquiryDialog>
  );
  render(<AdmissionInquiryFormPage />);
  expect(screen.getByRole('button', { name: 'Create Inquiry' })).toBeEnabled();
  expect(shikshaMitraToast.error).not.toHaveBeenCalledWith(
    expect.objectContaining({ message: expect.stringContaining('before publishing') })
  );
});

function useMultilingualController() {
  const fixture = controller();
  const fields = fixture.sections[0].fields.map((field, index) =>
    index === 0
      ? {
          ...field,
          translations: {
            gu: {
              label: 'વિદ્યાર્થીનું નામ',
              placeholder: 'નામ લખો',
              helpText: 'પૂર્ણ નામ લખો',
              validationMessage: 'નામ જરૂરી છે',
            },
            hi: { label: 'विद्यार्थी का नाम', placeholder: 'नाम लिखें' },
          },
        }
      : field
  );
  const formik = useFormik({
    initialValues: fixture.formik.values,
    initialErrors: { fields: { FIRST_NAME: 'Applicant first name is required' } },
    initialTouched: { fields: { FIRST_NAME: true } },
    onSubmit: vi.fn(),
  });
  return {
    ...fixture,
    formik,
    fields,
    form: {
      id: 'form-1',
      version: 1,
      defaultLanguage: 'gu',
      supportedLanguages: ['en', 'gu', 'hi'],
    },
    sections: [
      { ...fixture.sections[0], translations: { gu: { label: 'વિદ્યાર્થીની વિગતો' } }, fields },
    ],
  } as unknown as ReturnType<typeof useAdmissionInquiryDialog>;
}

describe('New inquiry form', () => {
  it.each(['CBSE', 'GSEB'])(
    'returns to the saved %s scope after the saving guard releases',
    async (board) => {
      router.replace.mockClear();
      const fixture = controller({ busy: true });
      vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
        fixture as unknown as ReturnType<typeof useAdmissionInquiryDialog>
      );
      const view = render(<AdmissionInquiryFormPage />);
      const onCreated = vi.mocked(useAdmissionInquiryDialog).mock.lastCall![0];
      act(() =>
        onCreated({ boardId: board, mediumId: `${board}-English`, standardId: `${board}-Class2` })
      );
      expect(router.replace).not.toHaveBeenCalled();
      expect(screen.queryByRole('button', { name: 'Create Inquiry' })).not.toBeInTheDocument();
      vi.mocked(useAdmissionInquiryDialog).mockReturnValue({
        ...fixture,
        busy: false,
        formik: { ...fixture.formik, dirty: false },
      } as unknown as ReturnType<typeof useAdmissionInquiryDialog>);
      view.rerender(<AdmissionInquiryFormPage />);
      await waitFor(() =>
        expect(router.replace).toHaveBeenCalledExactlyOnceWith(
          `/student/admissions/inquiries?board=${board}&medium=${board}-English&class=${board}-Class2`
        )
      );
      expect(screen.getByRole('button', { name: 'Back to Inquiries' })).toBeEnabled();
    }
  );

  it('collapses Admission Interest without clearing its selected values or hiding student fields', async () => {
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      controller() as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(<AdmissionInquiryFormPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Collapse Admission Interest' }));
    await waitFor(() =>
      expect(screen.queryByRole('combobox', { name: 'Board' })).not.toBeInTheDocument()
    );
    expect(screen.getByRole('textbox', { name: 'Applicant first name' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Expand Admission Interest' }));
    expect(screen.getByRole('combobox', { name: 'Board' })).toHaveTextContent('CBSE');
    expect(screen.getByRole('combobox', { name: 'Offering' })).toHaveTextContent(
      'Class 1 offering'
    );
  });

  it('reveals collapsed Admission Interest when another submission has a context error', async () => {
    const fixture = controller();
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      fixture as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    const view = render(<AdmissionInquiryFormPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Collapse Admission Interest' }));
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue({
      ...fixture,
      formik: {
        ...fixture.formik,
        submitCount: 2,
        errors: { offeringId: 'Select an offering' },
        touched: { offeringId: true },
      },
    } as unknown as ReturnType<typeof useAdmissionInquiryDialog>);
    view.rerender(<AdmissionInquiryFormPage />);
    expect(await screen.findByRole('combobox', { name: 'Offering' })).toBeVisible();
    expect(screen.getByText('Select an offering')).toBeVisible();
  });

  it.each([
    { name: 'ADM-STD-4', code: 'ADM-STD-4', expected: 'ADM-STD-4' },
    { name: 'Class 4 admission', code: 'ADM-STD-4', expected: 'Class 4 admission' },
    { name: '', code: 'ADM-STD-4', expected: 'ADM-STD-4' },
    {
      name: 'ADM-STD-4',
      code: 'ADM-STD-4',
      campusName: 'North Campus',
      expected: 'ADM-STD-4 · North Campus',
    },
  ])('shows the offering once and keeps the admission period separate: $expected', (offering) => {
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      controller({
        periods: [{ id: 'cycle-1', name: 'Side Admission Cycle' }],
        offerings: [{ id: 'offering-1', ...offering, admissionCycleName: 'Side Admission Cycle' }],
      }) as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(<AdmissionInquiryFormPage />);
    expect(screen.getByRole('combobox', { name: 'Offering' }).textContent).toBe(offering.expected);
    expect(screen.getByRole('combobox', { name: 'Admission Period' })).toHaveTextContent(
      'Side Admission Cycle'
    );
  });

  it('keeps multilingual selection inside Admission Interest without a separate form row', () => {
    vi.mocked(useAdmissionInquiryDialog).mockImplementation(useMultilingualController);
    render(<AdmissionInquiryFormPage />);
    const section = screen.getByRole('heading', { name: 'Admission Interest' }).closest('section');
    expect(section).toContainElement(screen.getByRole('combobox', { name: 'Form Language' }));
    expect(
      Array.from(
        section?.querySelectorAll('[role="combobox"]') ?? [],
        (field) =>
          (field.getAttribute('aria-labelledby') ?? '')
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent?.replace(/\s*\*$/, ''))
            .filter(Boolean)[0] ?? field.getAttribute('aria-label')
      )
    ).toEqual(['Admission Period', 'Board', 'Medium', 'Class', 'Offering', 'Form Language']);
  });

  it('omits the language control for a single-language form', () => {
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      controller({
        form: { id: 'form-1', version: 1, defaultLanguage: 'en', supportedLanguages: ['en'] },
      }) as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(<AdmissionInquiryFormPage />);
    expect(screen.queryByRole('combobox', { name: 'Form Language' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^Student details$/i })).toBeVisible();
  });

  it('does not show room capacity or restrict an available inquiry', () => {
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      controller({
        classCapacity: { capacity: 24, remainingSeats: 0, isFull: true },
      }) as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(<AdmissionInquiryFormPage />);
    expect(
      screen.queryByText(/admission room seats|Admission Room Capacity/i)
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create Inquiry' })).toBeEnabled();
  });

  it('reports failed prerequisite requests through standard toasts without inline errors or Retry rows', () => {
    const fixture = controller({ offeringsError: true, academicError: true });
    fixture.formik.values.standardId = '';
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      fixture as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    const { rerender } = render(<AdmissionInquiryFormPage />);
    expect(shikshaMitraToast.error).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Open admission offerings could not be loaded.' })
    );
    expect(shikshaMitraToast.error).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Academic choices could not be loaded.' })
    );
    expect(
      screen.queryByText('Open admission offerings could not be loaded.')
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Academic choices could not be loaded.')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Retry/ })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Inquiry' })).toBeVisible();
    rerender(<AdmissionInquiryFormPage />);
    expect(shikshaMitraToast.error).toHaveBeenCalledTimes(2);
  });

  it('replaces the entire Admission Interest field grid during initial catalogue loading', () => {
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      controller({
        academicLoading: true,
        offeringsLoading: true,
        runtimeLoading: false,
        canCreateInquiry: false,
        sections: [],
      }) as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(<AdmissionInquiryFormPage />);
    expect(screen.getByRole('status', { name: 'Loading Admission Interest' })).toBeVisible();
    expect(screen.queryByRole('combobox', { name: 'Admission Period' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Class' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('status', { name: 'Loading Admission Offerings' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create Inquiry' })).toBeDisabled();
  });

  it('keeps class selection usable while checking and loads only the Offering slot', () => {
    const fixture = controller({
      offeringsLoading: true,
      canCreateInquiry: false,
      offerings: [],
      sections: [],
      noOfferingReason: 'Admission is closed.',
    });
    fixture.formik.values.offeringId = '';
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      fixture as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(<AdmissionInquiryFormPage />);
    expect(screen.getByRole('combobox', { name: 'Class' })).not.toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.queryByRole('combobox', { name: 'Offering' })).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading Admission Offerings' })).toBeVisible();
    expect(
      screen.queryByRole('status', { name: 'Loading Admission Interest' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText('Admission is Closed.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create Inquiry' })).toBeDisabled();
  });

  it('reports a failed class check through the standard toast while keeping selection usable', () => {
    const fixture = controller({
      offeringsError: true,
      canCreateInquiry: false,
      offerings: [],
      sections: [],
    });
    fixture.formik.values.offeringId = '';
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      fixture as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(<AdmissionInquiryFormPage />);
    expect(shikshaMitraToast.error).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Admission availability could not be checked. Please try again.',
      })
    );
    expect(
      screen.queryByText('Admission availability could not be checked. Please try again.')
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/No Inquiry Offering/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Class' })).not.toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Create Inquiry' })).toBeDisabled();
  });

  it('shows a warning toast and keeps the card compact when no offering is configured', () => {
    const reason = 'No inquiry offering is configured for the selected class and admission period.';
    const fixture = controller({
      offerings: [],
      sections: [],
      canCreateInquiry: false,
      noOfferingReason: reason,
    });
    fixture.formik.values.offeringId = '';
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      fixture as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    const { rerender } = render(<AdmissionInquiryFormPage />);
    expect(screen.getByRole('combobox', { name: 'Class' })).toBeEnabled();
    expect(screen.queryByRole('combobox', { name: 'Offering' })).not.toBeInTheDocument();
    expect(screen.queryByText(reason)).not.toBeInTheDocument();
    expect(shikshaMitraToast.warning).toHaveBeenCalledWith(
      expect.objectContaining({ message: reason })
    );
    rerender(<AdmissionInquiryFormPage />);
    expect(shikshaMitraToast.warning).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Create Inquiry' })).toBeDisabled();
  });

  it('shows the latest unavailable reason once, without the old generic helper', () => {
    const reason = "Inquiry Form 'QA Inquiry' is archived. Restore it in Admission forms.";
    const fixture = controller({
      offerings: [],
      sections: [],
      canCreateInquiry: false,
      noOfferingReason: reason,
    });
    fixture.formik.values.offeringId = '';
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      fixture as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(<AdmissionInquiryFormPage />);
    expect(screen.queryByText(reason)).not.toBeInTheDocument();
    expect(shikshaMitraToast.warning).toHaveBeenCalledTimes(1);
    expect(shikshaMitraToast.warning).toHaveBeenCalledWith(
      expect.objectContaining({ message: reason })
    );
    expect(screen.queryByText('Selected Class has no Admission open.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create Inquiry' })).toBeDisabled();
  });

  it('shows academic-start age with configured DOB help and permits creating an underage inquiry', async () => {
    const fixture = controller();
    const offering = {
      ...fixture.selectedOffering,
      boardId: 'board-1',
      mediumId: 'medium-1',
      standardId: 'standard-1',
    } as AdmissionOfferingListItem;
    const dob = {
      id: 'dob',
      code: 'DOB',
      label: 'Date of birth',
      bindingKey: 'Applicant.DateOfBirth',
      fieldType: 5,
      required: false,
      readOnly: false,
      helpText: 'Birth certificate date.',
    };
    const fields = [...fixture.fields, dob];
    fixture.formik.values.fields = {
      FIRST_NAME: 'QA child',
      GUARDIAN_MOBILE: '9876543210',
      PREFERRED_CLASS: 'Class 1',
      DOB: '2022-01-01',
    } as typeof fixture.formik.values.fields;
    fixture.formik.errors = { fields: {} } as typeof fixture.formik.errors;
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      controller({
        ...fixture,
        selectedOffering: offering,
        fields,
        sections: [{ ...fixture.sections[0], fields }],
        ageContext: {
          offering: { id: 'offering-1' },
          academicYearStartDate: '2026-04-01',
          minimumAgeYears: 5,
        },
      }) as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <AdmissionInquiryFormPage />
      </LocalizationProvider>
    );
    expect(screen.getByText('Age: 4y 3m · Minimum: 5y')).toBeVisible();
    await userEvent.hover(screen.getByLabelText('Date of birth Information'));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Birth certificate date. The applicant is 4 years and 3 months old on 1 April 2026, the first day of the academic year. The minimum age for this class is 5 years. You can still save this inquiry.'
    );
    await waitFor(() =>
      expect(shikshaMitraToast.warning).toHaveBeenCalledWith({
        message: expect.stringContaining('below the minimum age of 5 years'),
      })
    );
    const submit = screen.getByRole('button', { name: 'Create Inquiry' });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    expect(fixture.formik.handleSubmit).toHaveBeenCalled();
    expect(
      validateAdmissionInquiry(
        fixture.formik.values as AdmissionInquiryFormValues,
        fields as AdmissionFormField[],
        null,
        offering
      )
    ).toEqual({});
  });
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('starts with the form default and switches translated copy without clearing entered answers', async () => {
    const user = userEvent.setup();
    vi.mocked(useAdmissionInquiryDialog).mockImplementation(useMultilingualController);
    render(<AdmissionInquiryFormPage />);
    expect(screen.getByRole('combobox', { name: 'Form Language' })).toHaveTextContent('Gujarati');
    expect(screen.getByRole('heading', { name: 'વિદ્યાર્થીની વિગતો' })).toBeVisible();
    expect(screen.getByText('નામ જરૂરી છે')).toBeVisible();
    await user.type(screen.getByRole('textbox', { name: 'વિદ્યાર્થીનું નામ' }), 'QA student');
    expect(screen.getByText('પૂર્ણ નામ લખો')).toBeVisible();
    await user.click(screen.getByRole('combobox', { name: 'Form Language' }));
    await user.click(screen.getByRole('option', { name: 'Hindi' }));
    expect(screen.getByRole('textbox', { name: 'विद्यार्थी का नाम' })).toHaveValue('QA student');
    expect(screen.getByRole('textbox', { name: 'विद्यार्थी का नाम' })).toHaveAttribute(
      'placeholder',
      'नाम लिखें'
    );
    expect(screen.getByRole('heading', { name: 'Student details' })).toBeVisible();
    await user.click(screen.getByRole('combobox', { name: 'Form Language' }));
    await user.click(screen.getByRole('option', { name: 'English' }));
    expect(screen.getByRole('textbox', { name: 'Applicant first name' })).toHaveValue('QA student');
  });

  it('shows required errors only beside their fields and focuses the first invalid field', async () => {
    vi.mocked(useAdmissionInquiryDialog).mockImplementation(useValidationController);
    const { container } = render(<AdmissionInquiryFormPage />);

    expect(container.querySelector('form')).toHaveAttribute('novalidate');
    fireEvent.click(screen.getByRole('button', { name: 'Create Inquiry' }));
    await waitFor(() => {
      expect(screen.getAllByText('Applicant first name is required.')).toHaveLength(1);
      expect(screen.getAllByText('Guardian mobile is required.')).toHaveLength(1);
      expect(container.querySelector('[aria-invalid="true"]')).toHaveFocus();
    });
  });

  it('focuses the first invalid field after the capture fields are unlocked', async () => {
    let busy = false;
    function useBusyValidationController() {
      const fixture = useValidationController();
      return {
        ...fixture,
        busy,
        formik: {
          ...fixture.formik,
          handleSubmit: (event?: FormEvent<HTMLFormElement>) => {
            busy = true;
            fixture.formik.handleSubmit(event);
          },
        },
      };
    }
    vi.mocked(useAdmissionInquiryDialog).mockImplementation(useBusyValidationController);
    const { rerender } = render(<AdmissionInquiryFormPage />);

    await userEvent.click(screen.getByRole('button', { name: 'Create Inquiry' }));
    const firstName = screen.getByRole('textbox', { name: 'Applicant first name' });
    await waitFor(() => expect(firstName).toHaveAttribute('aria-invalid', 'true'));
    expect(firstName).toBeDisabled();

    busy = false;
    rerender(<AdmissionInquiryFormPage />);
    await waitFor(() => expect(screen.getByRole('combobox', { name: /^Offering/ })).toHaveFocus());
  });

  it('shows a loading skeleton and then the configured form without capacity notices', () => {
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      controller({ runtimeLoading: true, sections: [] }) as unknown as ReturnType<
        typeof useAdmissionInquiryDialog
      >
    );
    const { rerender } = render(<AdmissionInquiryFormPage />);
    expect(screen.getByText('Loading fields for the selected offering.')).toBeInTheDocument();

    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      controller() as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    rerender(<AdmissionInquiryFormPage />);
    expect(screen.getByRole('heading', { name: /^Student details$/i })).toBeVisible();
    expect(screen.queryByText(/admission room seats/i)).not.toBeInTheDocument();
  });

  it('warns when preferred class differs from the offering', () => {
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      controller() as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(<AdmissionInquiryFormPage />);
    fireEvent.blur(screen.getByRole('textbox', { name: 'Preferred class' }));
    expect(shikshaMitraToast.warning).toHaveBeenCalledWith({ message: preferredClassMessage });
  });

  it('does not insert source or parent-role controls outside the configured form', () => {
    const fixture = controller({ policy: { requireSourceDetailFor: [0] } });
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      fixture as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(<AdmissionInquiryFormPage />);

    expect(screen.queryByRole('textbox', { name: 'Source Details' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Parent relationship' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Inquiry Details' })).not.toBeInTheDocument();
  });

  it('keeps the published family fields without the extra family-contact controls', () => {
    vi.mocked(useAdmissionInquiryDialog).mockReturnValue(
      controller() as unknown as ReturnType<typeof useAdmissionInquiryDialog>
    );
    render(<AdmissionInquiryFormPage />);
    expect(screen.queryByRole('heading', { name: 'Family Contacts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Add Other Parent' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Add Other Guardian' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Main school contact' })).not.toBeInTheDocument();
  });
});
