import type { AdmissionInquiry } from 'src/redux/student/admissions/admission-inquiries-api';

import userEvent from '@testing-library/user-event';
import { shikshaMitraToast } from 'src/components/toast';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { vi, it, expect, describe, beforeEach } from 'vitest';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, within, cleanup, waitFor, fireEvent } from '@testing-library/react';
import { useGetAdmissionInquiryManagementQuery } from 'src/redux/student/admissions/admission-inquiry-management-api';
import {
  useGetAdmissionInquiryQuery,
  useUpdateAdmissionInquiryMutation,
  useGetAdmissionInquiryCaptureContextQuery,
  useGetAdmissionInquiryCaptureCatalogueQuery,
} from 'src/redux/student/admissions/admission-inquiries-api';

import AdmissionInquiryEditPage, { getInquiryEditReturnUrl } from './admission-inquiry-edit-page';
import { AdmissionInquiryManagementPage } from './inquiry-management/admission-inquiry-management-page';

const push = vi.fn();
const update = vi.fn();
const familyRequests = vi.hoisted(() => ({ lookup: vi.fn(), confirm: vi.fn(), refresh: vi.fn() }));
const { loadOfferingChoices } = vi.hoisted(() => ({
  loadOfferingChoices: () => ({ unwrap: () => Promise.resolve({ totalCount: 0, items: [] }) }),
}));

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span aria-hidden="true" data-icon={icon} />,
}));
vi.mock('src/components/empty-content', () => ({
  EmptyContent: ({ title, description }: { title: string; description: string }) => (
    <div>
      {title} {description}
    </div>
  ),
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'inquiry-1' }),
  useRouter: () => ({ push }),
  useSearchParams: () =>
    new URLSearchParams('returnTo=%2Fstudent%2Fadmissions%2Fpipeline%3Fview%3Dactive'),
}));
vi.mock('src/redux/student/admissions/admission-inquiries-api', () => ({
  useGetAdmissionInquiryQuery: vi.fn(),
  useGetAdmissionInquiryTimelineQuery: () => ({ data: [], isLoading: false, isError: false }),
  useUpdateAdmissionInquiryMutation: vi.fn(),
  useGetAdmissionInquiryCaptureContextQuery: vi.fn(),
  useGetAdmissionInquiryCaptureCatalogueQuery: vi.fn(),
  useCheckAdmissionInquiryDuplicatesMutation: () => [familyRequests.lookup, { isLoading: false }],
  useConfirmAdmissionInquiryFamilyMutation: () => [familyRequests.confirm, { isLoading: false }],
  useLazyGetAdmissionInquiryQuery: () => [familyRequests.refresh],
}));
vi.mock('src/redux/student/admissions/admission-inquiry-management-api', () => ({
  useGetAdmissionInquiryManagementQuery: vi.fn(),
}));

vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: (select: (state: unknown) => unknown) =>
    select({
      globalState: { currentYear: { id: 'year-1' } },
      confirmPopup: { isChanges: false },
      auth: { permissions: [{ name: 'Students.Admissions.Inquiries.Add', isGranted: true }] },
    }),
}));
vi.mock('src/redux/class/classApi', () => ({
  useGetClassByMediumQuery: () => ({
    currentData: [{ id: 'class-1', name: 'Class 1', educationMediumStageId: 'stage-1' }],
  }),
}));
vi.mock('src/redux/academicOrganizationOptions/academicOrganizationOptionsApi', () => ({
  useGetAcademicOrganizationOptionsQuery: () => ({
    currentData: {
      items: [
        {
          id: 'stage-1',
          boardId: 'board-1',
          boardName: 'CBSE',
          mediumId: 'medium-1',
          mediumName: 'English',
          label: 'Primary',
        },
      ],
    },
  }),
}));
vi.mock('src/redux/student/admissions/admission-offerings-api', () => ({
  useGetAdmissionOfferingQuery: () => ({
    currentData: {
      id: 'offering-1',
      admissionCycleId: 'cycle-1',
      boardId: 'board-1',
      mediumId: 'medium-1',
      standardId: 'class-1',
      name: 'Class 1',
      inquiryFormDefinitionId: 'form-v2',
    },
  }),
  useGetAdmissionOfferingAvailabilityQuery: () => ({ currentData: { canCreateInquiry: true } }),
  useLazyGetAdmissionOfferingsQuery: () => [loadOfferingChoices],
}));
vi.mock('src/redux/student/admissions/admission-forms-api', () => ({
  useGetAdmissionFormQuery: vi.fn(() => ({
    currentData: {
      id: 'form-v1',
      name: 'Original inquiry',
      version: 1,
      sections: [
        {
          id: 'details',
          code: 'details',
          name: 'Family details',
          displayOrder: 0,
          fields: [
            {
              id: 'name',
              code: 'name',
              label: 'Applicant name',
              fieldType: 0,
              bindingType: 0,
              bindingKey: 'Applicant.FirstName',
              required: true,
              readOnly: false,
              displayOrder: 0,
            },
            {
              id: 'guardian',
              code: 'guardian',
              label: 'Guardian name',
              fieldType: 0,
              bindingType: 0,
              bindingKey: 'Guardian.FirstName',
              required: true,
              readOnly: false,
              displayOrder: 1,
            },
            {
              id: 'mobile',
              code: 'mobile',
              label: 'Mobile number',
              fieldType: 4,
              bindingType: 0,
              bindingKey: 'Guardian.Mobile',
              required: true,
              readOnly: false,
              displayOrder: 2,
            },
            {
              id: 'notes',
              code: 'notes',
              label: 'Family notes',
              fieldType: 1,
              bindingType: 1,
              required: false,
              readOnly: false,
              displayOrder: 3,
            },
          ],
        },
      ],
    },
  })),
}));
vi.mock('src/components/toast', () => ({
  shikshaMitraToast: {
    info: vi.fn(),
    dismiss: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}));
vi.mock('./use-admission-unsaved-changes', () => ({
  useAdmissionUnsavedChanges: vi.fn(),
}));

const originalForm = {
  id: 'form-v1',
  name: 'Original inquiry',
  version: 1,
  sections: [
    {
      id: 'details',
      code: 'details',
      name: 'Family details',
      displayOrder: 0,
      fields: [
        {
          id: 'name',
          code: 'name',
          label: 'Applicant name',
          fieldType: 0,
          bindingType: 0,
          bindingKey: 'Applicant.FirstName',
          required: true,
          readOnly: false,
          displayOrder: 0,
        },
        {
          id: 'guardian',
          code: 'guardian',
          label: 'Guardian name',
          fieldType: 0,
          bindingType: 0,
          bindingKey: 'Guardian.FirstName',
          required: true,
          readOnly: false,
          displayOrder: 1,
        },
        {
          id: 'mobile',
          code: 'mobile',
          label: 'Mobile number',
          fieldType: 4,
          bindingType: 0,
          bindingKey: 'Guardian.Mobile',
          required: true,
          readOnly: false,
          displayOrder: 2,
        },
        {
          id: 'notes',
          code: 'notes',
          label: 'Family notes',
          fieldType: 1,
          bindingType: 1,
          required: false,
          readOnly: false,
          displayOrder: 3,
        },
      ],
    },
  ],
};
const inquiry = {
  id: 'inquiry-1',
  concurrencyStamp: 'stamp-1',
  inquiryNumber: 'INQ-1',
  admissionCycleId: 'cycle-1',
  admissionOfferingId: 'offering-1',
  boardId: 'board-1',
  mediumId: 'medium-1',
  standardId: 'class-1',
  formResponseDefinitionId: 'form-v1',
  formDefinition: originalForm,
  formValues: [
    { fieldCode: 'name', valueJson: '"Riya Shah"' },
    { fieldCode: 'guardian', valueJson: '"Meera"' },
    { fieldCode: 'mobile', valueJson: '"9876543210"' },
    { fieldCode: 'notes', valueJson: '"Existing note"' },
  ],
  applicantName: 'Riya Shah',
  normalizedPhone: '9876543210',
  email: 'riya@example.com',
  source: 0,
  preferredLanguageCode: 'en',
  formAnswers: [{ fieldCode: 'class', label: 'Preferred class', value: 'Class 1' }],
} as AdmissionInquiry;

describe('Edit inquiry page', () => {
  it('keeps an actual duplicate rejection beside the applicant name and preserves the entered form', async () => {
    update.mockReturnValueOnce({
      unwrap: async () => {
        throw Object.assign(new Error('Duplicate student'), {
          status: 400,
          data: {
            errorCode: 'Admissions.InquiryDuplicateStudent',
            detail: 'One or more business rules were violated.',
          },
        });
      },
    });
    render(<AdmissionInquiryEditPage />);
    const name = await screen.findByRole('textbox', { name: 'Applicant name' });
    await userEvent.clear(name);
    await userEvent.type(name, 'Existing child');
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(name).toHaveAttribute('aria-invalid', 'true'));
    expect(name).toHaveValue('Existing child');
    expect(shikshaMitraToast.success).not.toHaveBeenCalled();
  }, 30000);
  it('keeps live fields mounted with typed values and focus during same-context refresh', async () => {
    const view = render(<AdmissionInquiryEditPage />);
    const field = await screen.findByRole('textbox', { name: 'Family notes' });
    await userEvent.clear(field);
    await userEvent.type(field, 'Draft note');
    const response = vi
      .mocked(useGetAdmissionInquiryCaptureContextQuery)
      .mock.results.at(-1)!.value;
    vi.mocked(useGetAdmissionInquiryCaptureContextQuery).mockReturnValue({
      ...response,
      isFetching: true,
    });
    view.rerender(<AdmissionInquiryEditPage />);
    expect(screen.getByRole('textbox', { name: 'Family notes' })).toBe(field);
    expect(field).toHaveValue('Draft note');
    expect(field).toHaveFocus();
  });
  it('refreshes a server-rejected target stamp without prop injection or a parent PUT, then explicitly confirms the clean inquiry', async () => {
    const pending = { ...inquiry, applicantId: 'target-child', status: 0 as const };
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: pending,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    familyRequests.lookup.mockReturnValue({
      unwrap: async () => [
        {
          applicantId: 'source-child',
          familyId: 'family',
          applicantName: 'Existing child',
          existingInquiryNumber: 'INQ-A',
          parents: [
            {
              sourceApplicantId: 'source-child',
              relationship: 'mother',
              name: 'Saved mother',
              firstName: 'Saved',
            },
          ],
        },
      ],
    });
    familyRequests.confirm.mockReturnValue({
      unwrap: async () => ({
        ...pending,
        siblingFamilyConfirmed: true,
        concurrencyStamp: 'family-saved',
      }),
    });
    familyRequests.confirm.mockReturnValueOnce({
      unwrap: async () => {
        throw Object.assign(new Error('Conflict'), {
          data: { detail: 'The inquiry changed on the server.' },
        });
      },
    });
    familyRequests.refresh.mockReturnValue({
      unwrap: async () => ({ ...pending, concurrencyStamp: 'server-B' }),
    });
    render(<AdmissionInquiryEditPage />);
    const notes = screen.getByRole('textbox', { name: 'Family notes' });
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm Siblings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Confirm Siblings' });
    expect(notes).toBeDisabled();
    await within(dialog).findByText('Existing child');
    expect(within(dialog).queryByText('Saved mother')).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole('combobox', { name: /Existing Child/ })
    ).not.toBeInTheDocument();
    expect(within(dialog).getByRole('list', { name: 'Children in this family' })).toHaveTextContent(
      'Existing child'
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm siblings' }));
    await screen.findByText('The inquiry changed on the server.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reload matches' }));
    await waitFor(() => expect(familyRequests.refresh).toHaveBeenCalledWith('inquiry-1', false));
    await waitFor(() => expect(familyRequests.lookup).toHaveBeenCalledTimes(2));
    expect(screen.queryByText('Siblings linked')).not.toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
    await within(dialog).findByText('Existing child');
    expect(
      within(dialog).queryByRole('combobox', { name: /Existing Child/ })
    ).not.toBeInTheDocument();
    expect(within(dialog).getByRole('list', { name: 'Children in this family' })).toHaveTextContent(
      'Existing child'
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm siblings' }));
    await screen.findByText('Siblings linked');
    expect(familyRequests.confirm).toHaveBeenCalledTimes(2);
    expect(familyRequests.confirm.mock.calls[0][0].body.concurrencyStamp).toBe('stamp-1');
    expect(familyRequests.confirm.mock.calls[1][0].body.concurrencyStamp).toBe('server-B');
    expect(familyRequests.confirm.mock.calls[1][0].body).toMatchObject({
      familyLinkOnly: true,
      existingFamilyId: 'family',
      existingParentApplicantId: 'source-child',
    });
    expect(familyRequests.confirm.mock.calls[1][0].body).not.toHaveProperty('parentRelationship');
    expect(update).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Family notes' })).toHaveValue('Existing note');
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
  });
  it('offers confirmation only while the pending inquiry draft is clean and disables it without losing typed answers', async () => {
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: { ...inquiry, applicantId: 'target-child', status: 0 },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    render(<AdmissionInquiryEditPage />);
    const confirm = await screen.findByRole('button', { name: 'Confirm Siblings' });
    expect(confirm).toBeEnabled();
    expect(familyRequests.lookup).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Family notes' }), {
      target: { value: 'Unsaved note preserved' },
    });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Confirm Siblings' })).toBeDisabled()
    );
    expect(screen.getByRole('textbox', { name: 'Family notes' })).toHaveValue(
      'Unsaved note preserved'
    );
    expect(familyRequests.confirm).not.toHaveBeenCalled();
  });
  it('focuses the empty required parent email after saving and does not update the inquiry', async () => {
    const saved = structuredClone(inquiry);
    const section = saved.formDefinition!.sections[0];
    section.fields.push({
      ...section.fields[0],
      id: 'parent-email',
      code: 'PARENT_EMAIL',
      label: 'Parent email',
      bindingKey: 'Guardian.Email',
      fieldType: 3,
      displayOrder: 4,
    });
    saved.formValues!.push({ fieldCode: 'PARENT_EMAIL', valueJson: '"parent@example.com"' });
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: saved,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    const user = userEvent.setup();
    render(<AdmissionInquiryEditPage />);
    const email = screen.getByRole('textbox', { name: 'Parent email' });
    expect(email).toHaveValue('parent@example.com');
    await user.clear(email);
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(await screen.findByText('Parent email is required.')).toBeVisible();
    await waitFor(() => expect(email).toHaveFocus());
    expect(email).toHaveValue('');
    expect(update).not.toHaveBeenCalled();
  });

  it('synchronizes saved Inquiry addresses and retains the checkbox and copied values on reopening', async () => {
    const addressFields = [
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
    ].map((field, index) => ({
      ...field,
      bindingType: 0,
      required: false,
      readOnly: false,
      displayOrder: index + 4,
    }));
    const saved = {
      ...inquiry,
      formDefinition: {
        ...originalForm,
        sections: [
          {
            ...originalForm.sections[0],
            fields: [...originalForm.sections[0].fields, ...addressFields],
          },
        ],
      },
      formValues: [
        ...(inquiry.formValues ?? []),
        { fieldCode: 'CURRENT', valueJson: '"Saved road"' },
        { fieldCode: 'SAME', valueJson: 'true' },
        { fieldCode: 'PERMANENT', valueJson: '"Stale road"' },
      ],
    } as AdmissionInquiry;
    const readSaved = (data: AdmissionInquiry) =>
      vi
        .mocked(useGetAdmissionInquiryQuery)
        .mockReturnValue({ data, isLoading: false, isError: false } as unknown as ReturnType<
          typeof useGetAdmissionInquiryQuery
        >);
    readSaved(saved);
    render(<AdmissionInquiryEditPage />);
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Permanent street' })).toHaveValue('Saved road')
    );
    expect(screen.getByRole('textbox', { name: 'Permanent street' })).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Current street' }), {
      target: { value: 'Updated road' },
    });
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Permanent street' })).toHaveValue('Updated road')
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            formValues: expect.arrayContaining([
              { fieldCode: 'CURRENT', valueJson: '"Updated road"' },
              { fieldCode: 'SAME', valueJson: 'true' },
              { fieldCode: 'PERMANENT', valueJson: '"Updated road"' },
            ]),
          }),
        })
      )
    );
    const persisted = update.mock.calls[0][0].body.formValues;
    cleanup();
    readSaved({ ...saved, formValues: persisted });
    render(<AdmissionInquiryEditPage />);
    expect(screen.getByRole('checkbox', { name: 'Same address' })).toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Permanent street' })).toHaveValue('Updated road');
    expect(screen.getByRole('textbox', { name: 'Permanent street' })).toBeDisabled();
  });

  it('collapses admission context without losing the saved inquiry answers', async () => {
    render(<AdmissionInquiryEditPage />);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Collapse Admission Interest' })
    );
    await waitFor(() =>
      expect(screen.queryByRole('combobox', { name: 'Board' })).not.toBeInTheDocument()
    );
    expect(screen.getByRole('textbox', { name: 'Applicant name' })).toHaveValue('Riya Shah');
    await userEvent.click(screen.getByRole('button', { name: 'Expand Admission Interest' }));
    expect(screen.getByRole('textbox', { name: 'Family notes' })).toHaveValue('Existing note');
    expect(update).not.toHaveBeenCalled();
  });

  it('preserves an unbound legacy Full Name answer without treating its label as student identity', async () => {
    const customName = {
      ...originalForm.sections[0].fields[0],
      code: 'FIELD_1',
      bindingKey: 'FIELD_1',
      bindingType: 1,
      label: 'Full Name',
    };
    const saved = {
      ...inquiry,
      formDefinition: {
        ...originalForm,
        purpose: 0,
        sections: [
          {
            ...originalForm.sections[0],
            fields: [customName, ...originalForm.sections[0].fields.slice(3)],
          },
        ],
      },
      formValues: [
        { fieldCode: 'FIELD_1', valueJson: '"Separate custom answer"' },
        { fieldCode: 'notes', valueJson: '"Existing note"' },
      ],
    } as AdmissionInquiry;
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: saved,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    render(<AdmissionInquiryEditPage />);
    expect(screen.getByRole('textbox', { name: 'Full Name' })).toHaveValue(
      'Separate custom answer'
    );
    expect(screen.queryByRole('textbox', { name: 'Guardian name' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Mobile number' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Family notes' }), {
      target: { value: 'Updated legacy note' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            applicantName: inquiry.applicantName,
            phone: inquiry.normalizedPhone,
            formValues: [
              { fieldCode: 'FIELD_1', valueJson: '"Separate custom answer"' },
              { fieldCode: 'notes', valueJson: '"Updated legacy note"' },
            ],
          }),
        })
      )
    );
    expect(shikshaMitraToast.error).not.toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('before publishing') })
    );
  });

  it('hydrates a missing raw full-name answer from the saved student identity without inventing a field', async () => {
    const fullName = {
      ...originalForm.sections[0].fields[0],
      code: 'FIELD_1',
      bindingKey: 'Applicant.Name',
      label: 'Full Name',
    };
    const saved = {
      ...inquiry,
      formDefinition: {
        ...originalForm,
        sections: [
          {
            ...originalForm.sections[0],
            fields: [fullName, ...originalForm.sections[0].fields.slice(1)],
          },
        ],
      },
      formValues: inquiry.formValues!.filter((answer) => answer.fieldCode !== 'name'),
    } as AdmissionInquiry;
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: saved,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    render(<AdmissionInquiryEditPage />);
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Full Name' })).toHaveValue('Riya Shah')
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Family notes' }), {
      target: { value: 'Updated note' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            applicantName: 'Riya Shah',
            formValues: expect.arrayContaining([
              { fieldCode: 'FIELD_1', valueJson: '"Riya Shah"' },
            ]),
          }),
        })
      )
    );
  });

  it('edits a saved inquiry with optional legacy identity questions without republication', async () => {
    const saved = {
      ...inquiry,
      formDefinition: {
        ...originalForm,
        sections: originalForm.sections.map((section) => ({
          ...section,
          fields: section.fields.map((field) => ({ ...field, required: false })),
        })),
      },
    } as AdmissionInquiry;
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: saved,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    render(<AdmissionInquiryEditPage />);
    expect(screen.getByRole('textbox', { name: 'Mobile number' })).not.toBeRequired();
    fireEvent.change(screen.getByRole('textbox', { name: 'Guardian name' }), {
      target: { value: 'Meera Shah' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            phone: '9876543210',
            formValues: expect.arrayContaining([
              { fieldCode: 'guardian', valueJson: '"Meera Shah"' },
            ]),
          }),
        })
      )
    );
    expect(shikshaMitraToast.error).not.toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('before publishing') })
    );
  });

  it('retains the captured parent on historical forms with both parents and no new selector', async () => {
    const sourceFields = originalForm.sections[0].fields;
    const own = (code: string, bindingKey: string, label: string, phone = false) => ({
      ...sourceFields[phone ? 2 : 1],
      id: code,
      code,
      bindingKey,
      label,
    });
    const saved = {
      ...inquiry,
      parentRelationship: 'mother',
      formDefinition: {
        ...originalForm,
        sections: [
          {
            ...originalForm.sections[0],
            fields: [
              sourceFields[0],
              own('FATHER', 'Father.Name', 'Father name'),
              own('FATHER_PHONE', 'Father.Mobile', 'Father mobile', true),
              own('MOTHER', 'Mother.Name', 'Mother name'),
              own('MOTHER_PHONE', 'Mother.Mobile', 'Mother mobile', true),
            ],
          },
        ],
      },
      formValues: [
        { fieldCode: 'name', valueJson: '"Riya Shah"' },
        { fieldCode: 'FATHER', valueJson: '"Amit"' },
        { fieldCode: 'FATHER_PHONE', valueJson: '"9876543212"' },
        { fieldCode: 'MOTHER', valueJson: '"Meera"' },
        { fieldCode: 'MOTHER_PHONE', valueJson: '"9876543210"' },
      ],
    } as AdmissionInquiry;
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: saved,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    render(<AdmissionInquiryEditPage />);
    expect(screen.queryByRole('combobox', { name: 'Parent relationship' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Parent Details' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Mother mobile' }), {
      target: { value: '9876543211' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ body: expect.objectContaining({ phone: '9876543211' }) })
      )
    );
  });

  it('updates the captured parent mobile independently of the main school contact', async () => {
    const saved = {
      ...inquiry,
      parentRelationship: 'mother',
      mainSchoolContact: {
        fullName: 'Meera',
        relationship: 'father' as const,
        mobile: '9876543212',
      },
      formDefinition: {
        ...originalForm,
        sections: originalForm.sections.map((section) => ({
          ...section,
          fields: [
            ...section.fields.map((field) =>
              field.code === 'mobile'
                ? { ...field, label: 'Mother mobile', bindingKey: 'Mother.Mobile', required: false }
                : field
            ),
            {
              ...section.fields[2],
              id: 'dad-mobile',
              code: 'dad-mobile',
              label: 'Father mobile',
              bindingKey: 'Father.Mobile',
            },
          ],
        })),
      },
      formValues: [...inquiry.formValues!, { fieldCode: 'dad-mobile', valueJson: '"9876543212"' }],
    } as AdmissionInquiry;
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: saved,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    render(<AdmissionInquiryEditPage />);
    expect(screen.queryByRole('textbox', { name: 'Parent mobile number' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Mother mobile' }), {
      target: { value: '9876543211' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            phone: '9876543211',
            formValues: expect.arrayContaining([
              { fieldCode: 'mobile', valueJson: '"9876543211"' },
            ]),
          }),
        })
      )
    );
  });
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useGetAdmissionInquiryCaptureCatalogueQuery).mockReturnValue({
      currentData: {
        periods: [{ id: 'cycle-1', name: '2026-27' }],
        academicOptions: [
          {
            boardId: 'board-1',
            boardName: 'CBSE',
            mediumId: 'medium-1',
            mediumName: 'English',
            standardId: 'class-1',
            standardName: 'Class 1',
          },
        ],
        offerings: [],
      },
    } as unknown as ReturnType<typeof useGetAdmissionInquiryCaptureCatalogueQuery>);
    vi.mocked(useGetAdmissionInquiryCaptureContextQuery).mockReturnValue({
      currentData: {
        academicYearStartDate: '2026-04-01',
        minimumAgeYears: 5,
        offering: {
          id: 'offering-1',
          admissionCycleId: 'cycle-1',
          boardId: 'board-1',
          mediumId: 'medium-1',
          standardId: 'class-1',
          name: 'Class 1',
        },
        form: { ...originalForm, id: 'form-v2', version: 2 },
        availability: { canCreateInquiry: true },
      },
    } as unknown as ReturnType<typeof useGetAdmissionInquiryCaptureContextQuery>);
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: inquiry,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    vi.mocked(useGetAdmissionInquiryManagementQuery).mockReturnValue({
      data: { isLocked: false },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryManagementQuery>);
    update.mockReturnValue({
      unwrap: () => Promise.resolve({ ...inquiry, concurrencyStamp: 'stamp-2' }),
    });
    vi.mocked(useUpdateAdmissionInquiryMutation).mockReturnValue([
      update,
      { isLoading: false },
    ] as unknown as ReturnType<typeof useUpdateAdmissionInquiryMutation>);
  });

  it('uses one field-shaped skeleton while loading the inquiry details', () => {
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      isLoading: true,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    vi.mocked(useGetAdmissionInquiryManagementQuery).mockReturnValue({
      isLoading: true,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryManagementQuery>);

    render(<AdmissionInquiryEditPage />);

    const skeleton = screen.getByRole('status', { name: 'Loading Inquiry Form' });
    expect(skeleton).toHaveTextContent('Admission Interest');
    expect(skeleton.querySelectorAll('.MuiSkeleton-root')).toHaveLength(4);
    expect(screen.queryByRole('combobox', { name: 'Board' })).not.toBeInTheDocument();
  });

  it('shows the saved fields without a skeleton while academic choices are loading', () => {
    const catalogue = vi.mocked(useGetAdmissionInquiryCaptureCatalogueQuery)({
      academicYearId: 'year-1',
    });
    vi.mocked(useGetAdmissionInquiryCaptureCatalogueQuery).mockReturnValue({
      ...catalogue,
      isFetching: true,
    });

    render(<AdmissionInquiryEditPage />);

    expect(screen.getByRole('textbox', { name: 'Applicant name' })).toHaveValue('Riya Shah');
    expect(screen.getByRole('combobox', { name: 'Offering' })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    expect(screen.queryByRole('status', { name: 'Loading Inquiry Form' })).not.toBeInTheDocument();
  });

  it('shows age from the offering year and saves a pinned-form edit despite the age warning', async () => {
    const dob = {
      id: 'dob',
      code: 'DOB',
      label: 'Date of birth',
      helpText: 'Enter the date from the birth certificate.',
      bindingKey: 'Applicant.DateOfBirth',
      bindingType: 0,
      displayOrder: 4,
      fieldType: 5,
      required: false,
      readOnly: false,
    };
    const edited = {
      ...inquiry,
      formDefinition: {
        ...originalForm,
        sections: originalForm.sections.map((section) => ({
          ...section,
          fields: [...section.fields, dob],
        })),
      },
      formValues: [...inquiry.formValues!, { fieldCode: 'DOB', valueJson: '"2022-01-01"' }],
    } as AdmissionInquiry;
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: edited,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    render(
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <AdmissionInquiryEditPage />
      </LocalizationProvider>
    );
    expect(screen.getByText('Age: 4y 3m · Minimum: 5y')).toBeVisible();
    await userEvent.hover(screen.getByLabelText('Date of birth Information'));
    const ageDetails = await screen.findByRole('tooltip');
    expect(ageDetails).toHaveTextContent('Enter the date from the birth certificate.');
    expect(ageDetails).toHaveTextContent(
      'The applicant is 4 years and 3 months old on 1 April 2026, the first day of the academic year. The minimum age for this class is 5 years. You can still save this inquiry.'
    );
    await waitFor(() =>
      expect(shikshaMitraToast.warning).toHaveBeenCalledWith({
        message: expect.stringContaining('below the minimum age of 5 years'),
      })
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Family notes' }), {
      target: { value: 'QA age warning is advisory' },
    });
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            formValues: expect.arrayContaining([{ fieldCode: 'DOB', valueJson: '"2022-01-01"' }]),
          }),
        })
      )
    );
  });

  it('uses the pinned form default and saves original field codes after switching language', async () => {
    const user = userEvent.setup();
    const multilingualInquiry = {
      ...inquiry,
      formDefinition: {
        ...inquiry.formDefinition!,
        defaultLanguage: 'gu',
        supportedLanguages: ['en', 'gu', 'hi'],
        sections: inquiry.formDefinition!.sections.map((section) => ({
          ...section,
          fields: section.fields.map((field) =>
            field.code === 'name'
              ? {
                  ...field,
                  translations: {
                    gu: { label: 'વિદ્યાર્થીનું નામ', placeholder: 'નામ લખો' },
                    hi: { label: 'विद्यार्थी का नाम', placeholder: 'नाम लिखें' },
                  },
                }
              : field
          ),
        })),
      },
    };
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: multilingualInquiry,
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    render(<AdmissionInquiryEditPage />);
    expect(screen.queryByText('Original inquiry · version 1')).not.toBeInTheDocument();
    const interest = screen
      .getByRole('heading', { name: 'Admission Interest' })
      .closest('section')!;
    const language = within(interest).getByRole('combobox', { name: 'Form language' });
    expect(language).toHaveTextContent('Gujarati');
    expect(screen.getByRole('textbox', { name: 'વિદ્યાર્થીનું નામ' })).toHaveValue('Riya Shah');
    await user.click(language);
    await user.click(screen.getByRole('option', { name: 'Hindi' }));
    await user.clear(screen.getByRole('textbox', { name: 'विद्यार्थी का नाम' }));
    await user.type(screen.getByRole('textbox', { name: 'विद्यार्थी का नाम' }), 'QA updated');
    await user.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            applicantName: 'QA updated',
            preferredLanguageCode: 'en',
            concurrencyStamp: 'stamp-1',
            formValues: expect.arrayContaining([{ fieldCode: 'name', valueJson: '"QA updated"' }]),
          }),
        })
      )
    );
  });

  it('shows editable details and saves with the current concurrency stamp', async () => {
    render(<AdmissionInquiryEditPage />);

    expect(screen.getByRole('heading', { name: 'Edit Inquiry' })).toBeInTheDocument();
    expect(screen.queryByText('Original inquiry · version 1')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Form language' })).not.toBeInTheDocument();
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    const save = screen.getByRole('button', { name: 'Save Changes' });
    expect(cancel.firstElementChild?.querySelector('[data-icon="mdi:close"]')).toBeInTheDocument();
    expect(
      save.firstElementChild?.querySelector('[data-icon="mdi:content-save-outline"]')
    ).toBeInTheDocument();
    expect(save).toBeDisabled();
    expect(screen.queryByRole('heading', { name: 'Form History' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Status' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Schedule follow-up' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Family notes' })).toHaveValue('Existing note');
    fireEvent.change(screen.getByRole('textbox', { name: 'Applicant name' }), {
      target: { value: 'Riya S' },
    });
    fireEvent.click(save);
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'inquiry-1',
          body: expect.objectContaining({
            applicantName: 'Riya S',
            concurrencyStamp: 'stamp-1',
            formValues: expect.arrayContaining([
              { fieldCode: 'notes', valueJson: '"Existing note"' },
            ]),
          }),
        })
      )
    );
  });

  it('uses the same edit-only form from the inquiry list and protects dirty footer cancellation', async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    render(<AdmissionInquiryManagementPage inquiry={inquiry} onClose={close} />);

    expect(screen.queryByRole('heading', { name: 'Form History' })).not.toBeInTheDocument();
    const name = await screen.findByRole('textbox', { name: 'Applicant name' });
    expect(screen.queryByText('Original inquiry · version 1')).not.toBeInTheDocument();
    await user.clear(name);
    await user.type(name, 'Unsaved inquiry edit');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(close).not.toHaveBeenCalled();
    expect(name).toHaveValue('Unsaved inquiry edit');
    expect(await screen.findByRole('dialog', { name: 'Discard Changes?' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Discard changes' }));
    expect(close).toHaveBeenCalledOnce();
    expect(update).not.toHaveBeenCalled();
  });

  it('provides inline offering feedback when a saved academic selection no longer matches', async () => {
    const context = vi.mocked(useGetAdmissionInquiryCaptureContextQuery)('offering-1');
    vi.mocked(useGetAdmissionInquiryCaptureContextQuery).mockReturnValue({
      ...context,
      currentData: {
        ...context.currentData!,
        offering: { ...context.currentData!.offering, standardId: 'another-class' },
      },
    } as ReturnType<typeof useGetAdmissionInquiryCaptureContextQuery>);
    render(<AdmissionInquiryEditPage />);

    const offering = screen.getByRole('combobox', { name: 'Offering' });
    fireEvent.change(screen.getByRole('textbox', { name: 'Family notes' }), {
      target: { value: 'Updated note' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => expect(offering).toHaveAttribute('aria-invalid', 'true'));
    expect(offering).toHaveAccessibleDescription(
      'Choose an offering for the selected board, medium, and class'
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('preserves the draft when a status save refreshes the concurrency stamp', async () => {
    const { rerender } = render(<AdmissionInquiryEditPage />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Applicant name' }), {
      target: { value: 'Riya Updated' },
    });
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: { ...inquiry, status: 2, concurrencyStamp: 'status-stamp' },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    rerender(<AdmissionInquiryEditPage />);
    expect(screen.getByRole('textbox', { name: 'Applicant name' })).toHaveValue('Riya Updated');
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.objectContaining({
            applicantName: 'Riya Updated',
            concurrencyStamp: 'status-stamp',
          }),
        })
      )
    );
  });

  it('does not replace an unavailable original form with the latest configured version', () => {
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      data: { ...inquiry, formDefinition: null },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryQuery>);
    render(<AdmissionInquiryEditPage />);
    expect(screen.getByText(/original attached inquiry form is unavailable/i)).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Applicant name' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();
  });

  it('respects the application lock and returns to the pipeline filter', () => {
    vi.mocked(useGetAdmissionInquiryManagementQuery).mockReturnValue({
      data: { isLocked: true },
      isLoading: false,
      isError: false,
    } as unknown as ReturnType<typeof useGetAdmissionInquiryManagementQuery>);
    render(<AdmissionInquiryEditPage />);

    expect(
      screen.getByText(/read-only because its application has already started/)
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Applicant name' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save Changes' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /back/i }));
    expect(push).toHaveBeenCalledWith('/student/admissions/pipeline?view=active');
  });

  it('keeps the form hidden on an API error and uses the standard error toast', async () => {
    const refetch = vi.fn();
    vi.mocked(useGetAdmissionInquiryQuery).mockReturnValue({
      isLoading: false,
      isError: true,
      refetch,
    } as ReturnType<typeof useGetAdmissionInquiryQuery>);
    render(<AdmissionInquiryEditPage />);

    expect(screen.queryByRole('textbox', { name: 'Applicant name' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
    await waitFor(() =>
      expect(shikshaMitraToast.error).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Inquiry details could not be loaded. Try again.' })
      )
    );
    expect(refetch).not.toHaveBeenCalled();
  });

  it('rejects an unrelated return path', () => {
    expect(getInquiryEditReturnUrl('https://example.com')).toBe('/student/admissions/inquiries');
    expect(getInquiryEditReturnUrl('/student/admissions/inquiries-other')).toBe(
      '/student/admissions/inquiries'
    );
  });
});
