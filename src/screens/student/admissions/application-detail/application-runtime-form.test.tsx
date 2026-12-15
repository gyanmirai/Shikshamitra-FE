import type { ComponentProps } from 'react';

import { useState } from 'react';
import { it, vi, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { act, render, screen, within, waitFor, fireEvent } from '@testing-library/react';

import { ApplicationRuntimeForm } from './application-runtime-form';

const photoReaders = vi.hoisted(() => new Map<string, (busy: boolean) => void>());

vi.mock('src/components/iconify', () => ({ Iconify: () => <span /> }));
vi.mock('src/redux/student/admissions/admission-forms-api', () => ({
  useLazyGetAdmissionFormOptionsQuery: () => [vi.fn()],
}));
vi.mock('../admission-runtime-field', () => ({
  default: ({
    field,
    value,
    disabled,
    onChange,
    onBusyChange,
    error,
  }: {
    field: { label: string; helpText?: string };
    value: string;
    disabled: boolean;
    onChange: (value: string) => void;
    onBusyChange?: (busy: boolean) => void;
    error?: string;
  }) => {
    if (onBusyChange) photoReaders.set(field.label, onBusyChange);
    return (
      <>
        <input
          aria-label={field.label}
          aria-invalid={Boolean(error)}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
        {(error || field.helpText) && <span>{error || field.helpText}</span>}
      </>
    );
  },
}));

type Props = ComponentProps<typeof ApplicationRuntimeForm>;
it.each([true, false])(
  'keeps saved step completion when reviewing earlier sections (compact=%s)',
  async (compact) => {
    renderForm({ compact });
    const firstStep = () =>
      screen.getByRole('button', { name: 'Personal information' }).closest('.MuiStep-root');
    expect(firstStep()?.querySelector('.MuiStepIcon-root.Mui-completed')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
    await screen.findByRole('textbox', { name: 'Health details answer' });
    expect(firstStep()?.querySelector('.MuiStepIcon-root.Mui-completed')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(firstStep()?.querySelector('.MuiStepIcon-root.Mui-completed')).not.toBeNull();
    fireEvent.change(screen.getByRole('textbox', { name: 'Basic details answer' }), {
      target: { value: 'Changed' },
    });
    expect(firstStep()?.querySelector('.MuiStepIcon-root.Mui-completed')).toBeNull();
  }
);

it('does not mark a draft step completed when persistence fails', async () => {
  const onSave = vi.fn(async () => false);
  renderForm({ compact: true, onSave });
  fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
  expect(
    screen
      .getByRole('button', { name: 'Personal information' })
      .closest('.MuiStep-root')
      ?.querySelector('.MuiStepIcon-root.Mui-completed')
  ).toBeNull();
});

const section = (id: string, name: string, stepId: string, order: number) => ({
  id,
  code: id,
  name,
  stepId,
  stepName: stepId === 'personal' ? 'Personal information' : 'Medical information',
  stepDisplayOrder: stepId === 'personal' ? 0 : 1,
  displayOrder: order,
  fields: [{ id: `${id}-field`, code: id, label: `${name} answer`, fieldType: 0, required: false }],
});

it('shows the minimum-age error beside DOB and updates the age guidance after correction', () => {
  const basic = section('basic', 'Student Details', 'personal', 0);
  renderForm({
    form: {
      status: 0,
      academicYearStartDate: '2026-06-01',
      minimumAgeYears: 13,
      definition: {
        name: 'Registration',
        layoutType: 0,
        fieldsPerRow: 1,
        sections: [
          {
            ...basic,
            fields: [
              {
                id: 'dob',
                code: 'BIRTH',
                label: 'Date of birth',
                fieldType: 5,
                bindingType: 0,
                bindingKey: 'Applicant.DateOfBirth',
                required: true,
              },
            ],
          },
        ],
      },
    } as Props['form'],
  });
  const dob = screen.getByRole('textbox', { name: 'Date of birth' });
  fireEvent.change(dob, { target: { value: '2022-01-02' } });
  expect(dob).toHaveAttribute('aria-invalid', 'true');
  expect(
    screen.getByText('The student must be at least 13 years old on 01/06/2026.')
  ).toBeVisible();
  fireEvent.change(dob, { target: { value: '2013-06-01' } });
  expect(dob).toHaveAttribute('aria-invalid', 'false');
  expect(screen.getByText('Age: 13y 0m · Minimum: 13y')).toBeVisible();
});

it('renders frozen Inquiry context once in its source section order without editing or validating its answers', () => {
  const onChange = vi.fn();
  const source = section('source', 'Source Inquiry details', 'personal', 0);
  const name = {
    ...source.fields[0],
    id: 'name',
    code: 'NAME',
    label: 'First name',
    displayOrder: 0,
    readOnly: false,
  };
  const relationship = {
    ...name,
    id: 'role',
    code: 'ROLE',
    label: 'Relationship to student',
    displayOrder: 1,
    readOnly: true,
    bindingKey: 'Inquiry.ParentRelationship',
  };
  const local = {
    ...section('local', 'Registration details', 'personal', 1),
    fields: [{ ...name, id: 'dob', code: 'DOB', label: 'Date of birth' }],
  };
  renderForm({
    onChange,
    values: { NAME: 'Riya', ROLE: 'tampered', DOB: '2018-01-01' },
    form: {
      formVersion: 1,
      status: 0,
      academicYearId: 'year',
      definition: {
        name: 'Registration',
        layoutType: 0,
        fieldsPerRow: 2,
        sections: [{ ...source, fieldsPerRow: 3, fields: [name] }, local],
      },
      inquiryContextSections: [{ ...source, fieldsPerRow: 3, fields: [relationship] }],
      inquiryContextValues: [{ fieldCode: 'ROLE', valueJson: '"mother"' }],
    } as Props['form'],
  });
  expect(screen.getAllByText('Source Inquiry details')).toHaveLength(1);
  const role = screen.getByRole('textbox', { name: 'Relationship to student' });
  expect(role).toBeDisabled();
  expect(role).toHaveValue('mother');
  expect(screen.getAllByRole('textbox').map((input) => input.getAttribute('aria-label'))).toEqual([
    'First name',
    'Relationship to student',
    'Date of birth',
  ]);
  fireEvent.change(role, { target: { value: 'father' } });
  expect(onChange).not.toHaveBeenCalled();
});

it('uses the source Inquiry label for an inherited field backend validation message', () => {
  renderForm({
    form: {
      formVersion: 4,
      status: 0,
      academicYearId: 'year',
      definition: {
        name: 'Registration',
        layoutType: 0,
        fieldsPerRow: 2,
        sections: [
          {
            ...section('student', 'Student Details', 'personal', 0),
            fields: [
              {
                id: 'dob',
                sectionId: 'student',
                code: 'SOURCE_DOB',
                label: 'DOB',
                fieldType: 5,
                bindingType: 0,
                required: true,
                readOnly: false,
                displayOrder: 0,
                inheritedFrom: {
                  inquiryFormDefinitionId: 'source',
                  sourceFieldCode: 'BIRTH',
                  fieldIdentity: 'system:applicant.dateofbirth',
                },
              },
            ],
          },
        ],
      },
    } as Props['form'],
    fieldErrors: { SOURCE_DOB: 'SOURCE_DOB is required.' },
  });
  expect(screen.getByText('DOB is required.')).toBeVisible();
});

it('allows correcting an inherited answer while keeping the original Inquiry name reference read-only', async () => {
  const onChange = vi.fn();
  const origin = {
    inquiryFormDefinitionId: 'inquiry',
    sourceFieldCode: 'SOURCE',
    fieldIdentity: 'system:applicant.name',
  };
  await act(async () => {
    renderForm({
      onChange,
      values: { ORIGINAL_NAME: 'Original Inquiry name', MOBILE: '9876543210', FIRST_NAME: 'Riya' },
      form: {
        formVersion: 1,
        status: 0,
        academicYearId: 'year',
        definition: {
          name: 'Registration',
          layoutType: 0,
          fieldsPerRow: 2,
          sections: [
            {
              ...section('inquiry', 'Inquiry', 'inquiry', 0),
              fields: [
                {
                  id: 'original-name',
                  code: 'ORIGINAL_NAME',
                  label: 'Original student name',
                  fieldType: 0,
                  required: false,
                  readOnly: true,
                  inheritedFrom: origin,
                },
                {
                  id: 'mobile',
                  code: 'MOBILE',
                  label: 'Parent mobile',
                  fieldType: 4,
                  required: true,
                  readOnly: false,
                  inheritedFrom: { ...origin, fieldIdentity: 'system:guardian.mobile' },
                },
                {
                  id: 'first-name',
                  code: 'FIRST_NAME',
                  label: 'First name',
                  fieldType: 0,
                  required: true,
                  readOnly: false,
                },
              ],
            },
          ],
        },
      } as Props['form'],
    });
  });
  expect(screen.getByRole('textbox', { name: 'Original student name' })).toBeDisabled();
  expect(screen.getByRole('textbox', { name: 'Original student name' })).toHaveValue(
    'Original Inquiry name'
  );
  expect(screen.getByRole('textbox', { name: 'First name' })).toBeEnabled();
  const mobile = screen.getByRole('textbox', { name: 'Parent mobile' });
  expect(mobile).toBeEnabled();
  fireEvent.change(mobile, { target: { value: '9876543211' } });
  expect(onChange).toHaveBeenCalledWith('MOBILE', '9876543211');
  expect(onChange).not.toHaveBeenCalledWith('ORIGINAL_NAME', expect.anything());
});

function renderForm(overrides: Partial<Props> = {}) {
  let currentOverrides = overrides;
  const onValidateStep = vi.fn(() => true);
  function TestForm() {
    const [values, setValues] = useState<Record<string, string>>({});
    return (
      <ApplicationRuntimeForm
        application={{ status: 0 } as Props['application']}
        form={
          {
            formInstanceId: 'form-instance',
            formDefinitionId: 'form-definition',
            formVersion: 1,
            academicYearId: 'year',
            status: 0,
            definition: {
              name: 'Admission application',
              layoutType: 1,
              fieldsPerRow: 2,
              sections: [
                section('basic', 'Basic details', 'personal', 0),
                section('contact', 'Contact details', 'personal', 1),
                section('medical', 'Health details', 'medical', 2),
              ],
            },
          } as Props['form']
        }
        values={values}
        errors={[]}
        fieldErrors={{}}
        saving={false}
        submitting={false}
        onChange={(code, value) => setValues((current) => ({ ...current, [code]: value }))}
        onBlur={vi.fn()}
        onSave={async () => true}
        onValidateStep={onValidateStep}
        onSubmit={vi.fn()}
        showSaveDraft
        canSubmitForm
        managedFormStage={false}
        canReopen={false}
        reopening={false}
        onReopen={vi.fn()}
        {...currentOverrides}
      />
    );
  }
  const content = () => (
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <TestForm />
    </ThemeProvider>
  );
  const rendered = render(content());
  return {
    onValidateStep,
    unmount: rendered.unmount,
    rerenderForm: (next: Partial<Props>) => {
      currentOverrides = { ...currentOverrides, ...next };
      rendered.rerender(content());
    },
  };
}

describe('application form step navigation', () => {
  it('restores completion from saved draft answers when reopening on Address', async () => {
    const resumeStepKey = 'registration-step-test:saved-draft';
    window.localStorage.setItem(resumeStepKey, JSON.stringify('address'));
    const sections = ['Student', 'Family', 'Address'].map((name, index) => {
      const code = name.toLowerCase();
      const row = section(code, `${name} details`, code, index);
      return {
        ...row,
        stepName: name,
        stepDisplayOrder: index,
        fields: [{ ...row.fields[0], required: true }],
      };
    });
    const savedAnswers = [
      { fieldCode: 'student', valueJson: '"Saved student"' },
      { fieldCode: 'family', valueJson: '"Saved guardian"' },
    ];
    const form = {
      status: 0,
      persistedValues: savedAnswers,
      values: savedAnswers,
      definition: { name: 'Registration', layoutType: 1, fieldsPerRow: 1, sections },
    } as Props['form'];
    const values = { student: 'Saved student', family: 'Saved guardian' };
    const { rerenderForm } = renderForm({ compact: true, resumeStepKey, form, values });
    expect(await screen.findByRole('textbox', { name: 'Address details answer' })).toBeVisible();
    const step = (name: string) => screen.getByRole('button', { name }).closest('.MuiStep-root');
    expect(step('Student')?.querySelector('.MuiStepIcon-root.Mui-completed')).not.toBeNull();
    expect(step('Family')?.querySelector('.MuiStepIcon-root.Mui-completed')).not.toBeNull();
    expect(step('Address')?.querySelector('.MuiStepIcon-root.Mui-completed')).toBeNull();

    rerenderForm({ values: { ...values, family: 'Unsaved guardian edit' } });
    expect(step('Student')?.querySelector('.MuiStepIcon-root.Mui-completed')).not.toBeNull();
    expect(step('Family')?.querySelector('.MuiStepIcon-root.Mui-completed')).toBeNull();
    window.localStorage.removeItem(resumeStepKey);
  });

  it('keeps a partial draft and a projected sibling answer incomplete', () => {
    const student = section('student', 'Student details', 'student', 0);
    const family = section('family', 'Family details', 'family', 1);
    const saved = { fieldCode: 'student', valueJson: '"Saved student"' };
    const projected = { fieldCode: 'family', valueJson: '"Suggested guardian"' };
    renderForm({
      compact: true,
      form: {
        status: 0,
        persistedValues: [saved],
        values: [saved, projected],
        autoFilledFieldCodes: [projected.fieldCode],
        definition: {
          name: 'Registration',
          layoutType: 1,
          fieldsPerRow: 1,
          sections: [
            {
              ...student,
              stepName: 'Student',
              stepDisplayOrder: 0,
              fields: [
                ...student.fields,
                {
                  ...student.fields[0],
                  id: 'gender',
                  code: 'gender',
                  label: 'Gender',
                  required: true,
                },
              ],
            },
            { ...family, stepName: 'Family', stepDisplayOrder: 1 },
          ],
        },
      } as Props['form'],
      values: { student: 'Saved student', family: 'Suggested guardian' },
    });
    ['Student', 'Family'].forEach((name) => {
      expect(
        screen
          .getByRole('button', { name })
          .closest('.MuiStep-root')
          ?.querySelector('.MuiStepIcon-root.Mui-completed')
      ).toBeNull();
    });
  });

  it('restores the last selected registration step by ID when the form is reopened', async () => {
    const resumeStepKey = 'registration-step-test:application-a';
    window.localStorage.removeItem(resumeStepKey);
    const first = renderForm({ compact: true, resumeStepKey });
    fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
    await screen.findByRole('textbox', { name: 'Health details answer' });
    first.unmount();

    const another = renderForm({
      compact: true,
      resumeStepKey: 'registration-step-test:application-b',
    });
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeVisible();
    another.unmount();

    const reopened = renderForm({ compact: true, resumeStepKey, readOnly: true });
    expect(await screen.findByRole('textbox', { name: 'Health details answer' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeVisible();
    reopened.unmount();
    window.localStorage.setItem(resumeStepKey, JSON.stringify('removed-step'));
    const changedForm = renderForm({ compact: true, resumeStepKey });
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeVisible();
    changedForm.unmount();
    window.localStorage.removeItem(resumeStepKey);
  });

  it('shows validation progress and locks the form before checking an invalid step', async () => {
    const onSave = vi.fn(async () => true);
    let busyDuringValidation = false;
    const validate = vi.fn(() => {
      busyDuringValidation =
        Boolean(screen.queryByRole('status', { name: 'Checking form…' })) &&
        (screen.getByRole('textbox', { name: 'Basic details answer' }) as HTMLInputElement)
          .disabled &&
        (screen.getByRole('button', { name: 'Save & Next' }) as HTMLButtonElement).disabled;
      return false;
    });
    renderForm({ onValidateStep: validate, onSave });
    fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
    await waitFor(() => expect(validate).toHaveBeenCalledWith('basic'));
    expect(busyDuringValidation).toBe(true);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save & Next' })).toBeEnabled());
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText('Basic details')).toBeVisible();
  });
  it('blocks duplicate validation attempts and allows a corrected retry to save once', async () => {
    let valid = false;
    const validate = vi.fn(() => valid);
    const save = vi.fn(async () => true);
    renderForm({ compact: true, onValidateStep: validate, onSave: save });
    const next = screen.getByRole('button', { name: 'Save & Next' });
    fireEvent.click(next);
    fireEvent.click(next);
    await waitFor(() => expect(next).toBeEnabled());
    expect(validate).toHaveBeenCalledTimes(1);
    expect(save).not.toHaveBeenCalled();
    valid = true;
    fireEvent.click(next);
    expect(await screen.findByRole('textbox', { name: 'Health details answer' })).toBeVisible();
    expect(save).toHaveBeenCalledOnce();
  });

  it('checks a compact future-step click without bypassing an invalid current answer', async () => {
    const validate = vi.fn(() => false);
    renderForm({ compact: true, onValidateStep: validate });
    fireEvent.click(screen.getByRole('button', { name: 'Medical information' }));
    await waitFor(() => expect(validate).toHaveBeenCalledWith('basic'));
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeInTheDocument();
    expect(
      screen.queryByRole('textbox', { name: 'Health details answer' })
    ).not.toBeInTheDocument();
  });
  it('allows reviewing another step after focusing a submission error', async () => {
    const { rerenderForm } = renderForm();
    rerenderForm({ fieldErrors: { medical: 'Health details answer is required.' } });
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Health details answer' })).toHaveFocus()
    );
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeVisible();
  });
  it('shows only the correction repeat row allowed by its section rule', () => {
    const row = section('rows', 'Rows', 'rows', 0);
    renderForm({
      application: { status: 6 } as Props['application'],
      correctionMode: true,
      values: { rows: '["hidden","visible"]', SHOW: '["no","yes"]' },
      form: {
        canCorrectForm: true,
        formVersion: 1,
        academicYearId: 'year',
        status: 1,
        definition: {
          name: 'Registration',
          layoutType: 1,
          fieldsPerRow: 1,
          sections: [
            {
              ...row,
              isRepeatable: true,
              minEntries: 0,
              maxEntries: 3,
              visibilityRuleJson: JSON.stringify({
                field: 'SHOW',
                operator: 'equals',
                value: 'yes',
              }),
              fields: [...row.fields, { id: 'show', code: 'SHOW', label: 'Show', fieldType: 0 }],
            },
          ],
        },
      } as Props['form'],
    });
    expect(screen.getByRole('textbox', { name: 'Rows answer' })).toHaveValue('visible');
    expect(screen.queryByDisplayValue('hidden')).not.toBeInTheDocument();
  });
  it('keeps minimum blank correction repeat rows available for entry', () => {
    renderForm({
      application: { status: 6 } as Props['application'],
      correctionMode: true,
      form: {
        canCorrectForm: true,
        formVersion: 1,
        academicYearId: 'year',
        status: 1,
        definition: {
          name: 'Registration',
          layoutType: 1,
          fieldsPerRow: 1,
          sections: [
            {
              ...section('rows', 'Rows', 'rows', 0),
              isRepeatable: true,
              minEntries: 2,
              maxEntries: 3,
            },
          ],
        },
      } as Props['form'],
    });
    expect(screen.getAllByRole('textbox', { name: 'Rows answer' })).toHaveLength(2);
  });
  it('reveals an earlier draft step when submission returns identity field errors', async () => {
    const { rerenderForm } = renderForm();
    fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
    await screen.findByRole('textbox', { name: 'Health details answer' });
    rerenderForm({ fieldErrors: { basic: 'Student name is required.' } });
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeVisible();
    expect(screen.getByText('Student name is required.')).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toHaveFocus()
    );
  });
  it('reveals an earlier correction step when the server rejects one of its answers', async () => {
    const { rerenderForm } = renderForm({
      application: { status: 6 } as Props['application'],
      correctionMode: true,
      showSaveDraft: false,
      form: {
        canCorrectForm: true,
        formVersion: 1,
        academicYearId: 'year',
        status: 1,
        definition: {
          name: 'Registration',
          layoutType: 1,
          fieldsPerRow: 2,
          sections: [
            section('basic', 'Basic details', 'personal', 0),
            section('medical', 'Health details', 'medical', 1),
          ],
        },
      } as Props['form'],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('textbox', { name: 'Health details answer' })).toBeVisible();
    rerenderForm({ fieldErrors: { basic: 'Correct the saved identity answer.' } });
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeVisible();
    expect(screen.getByText('Correct the saved identity answer.')).toBeVisible();
  });
  it('allows an explicitly authorized pre-finalization correction without resubmitting the application', () => {
    renderForm({
      application: { status: 6 } as Props['application'],
      form: {
        formVersion: 1,
        academicYearId: 'year',
        status: 1,
        canCorrectForm: true,
        definition: {
          name: 'Registration',
          layoutType: 0,
          fieldsPerRow: 1,
          sections: [section('basic', 'Basic details', 'personal', 0)],
        },
      } as Props['form'],
      correctionMode: true,
      showSaveDraft: false,
    } as Partial<Props>);
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save Corrections' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Submit Application' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reopen Form' })).not.toBeInTheDocument();
  });
  it.each([2, 3, 9, 10, 11])(
    'cannot unlock terminal application status %s with correction mode',
    (status) => {
      renderForm({
        application: { status } as Props['application'],
        form: {
          formVersion: 1,
          academicYearId: 'year',
          status: 1,
          canCorrectForm: true,
          definition: {
            name: 'Registration',
            layoutType: 0,
            fieldsPerRow: 1,
            sections: [section('basic', 'Basic details', 'personal', 0)],
          },
        } as Props['form'],
        correctionMode: true,
        showSaveDraft: false,
      } as Partial<Props>);
      expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Save Corrections' })).not.toBeInTheDocument();
    }
  );
  it('keeps field validation beside fields without a duplicate top banner and keeps API errors visible by the footer', () => {
    renderForm({
      compact: true,
      errors: [
        'Complete the highlighted fields before continuing.',
        'The saved form changed. Reload and try again.',
      ],
      fieldErrors: { basic: 'Basic details answer is required.' },
      sectionActions: <button type="button">Section verification</button>,
    });
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toHaveAttribute(
      'aria-invalid',
      'true'
    );
    expect(screen.getByText('Basic details answer is required.')).toBeVisible();
    expect(
      screen.queryByText('Complete the highlighted fields before continuing.')
    ).not.toBeInTheDocument();
    expect(
      screen.getByText('The saved form changed. Reload and try again.', { exact: false })
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Section verification' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Admission form' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Section verification' })).toHaveLength(1);
    ['Previous', 'Save', 'Save & Next'].forEach((name) =>
      expect(screen.getByRole('button', { name })).toHaveClass('MuiButton-sizeSmall')
    );
  });
  it('keeps a configured registration photo on the left without losing its field binding', () => {
    const basic = section('basic', 'Basic details', 'personal', 0);
    renderForm({
      form: {
        formVersion: 1,
        academicYearId: 'year',
        status: 0,
        definition: {
          name: 'Registration',
          layoutType: 0,
          fieldsPerRow: 2,
          sections: [
            {
              ...basic,
              fields: [
                ...basic.fields,
                {
                  id: 'photo',
                  code: 'PHOTO',
                  label: 'Student photo',
                  fieldType: 0,
                  required: false,
                  validationJson: '{"format":"photo"}',
                },
              ],
            },
          ],
        },
      } as Props['form'],
    });
    const photo = within(screen.getByLabelText('Profile Photos')).getByRole('textbox', {
      name: 'Student photo',
    });
    const answer = within(screen.getByLabelText('Form Fields')).getByRole('textbox', {
      name: 'Basic details answer',
    });
    fireEvent.change(answer, { target: { value: 'Retained name' } });
    fireEvent.change(photo, { target: { value: 'photo-answer' } });
    expect(photo).toHaveValue('photo-answer');
    expect(answer).toHaveValue('Retained name');
    expect(screen.getAllByRole('textbox')).toEqual([photo, answer]);
  });

  it('saves in place and replaces the forward action with submission only on the last step', async () => {
    const user = userEvent.setup();
    const save = vi.fn(async () => true);
    const submit = vi.fn();
    renderForm({ compact: true, onSave: save, onSubmit: submit });
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit Application' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(save).toHaveBeenCalledOnce();
    expect(screen.getByText('Basic details')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Save & Next' }));
    await screen.findByRole('button', { name: 'Submit Application' });
    expect(save).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: 'Save & Next' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Submit Application' }));
    expect(submit).toHaveBeenCalledOnce();
  });

  it('keeps single-page forms submit-capable and respects their submission permission', () => {
    renderForm({
      compact: true,
      canSubmitForm: false,
      form: {
        status: 0,
        definition: { layoutType: 0, sections: [section('basic', 'Basic details', 'personal', 0)] },
      } as Props['form'],
      beforeActions: <div>Staff verification</div>,
    });
    expect(screen.queryByRole('navigation', { name: 'Form Steps' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Previous' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save & Next' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit Application' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(screen.getByText('Staff verification')).toBeVisible();
  });

  it('prevents duplicate forwards and section changes until the save finishes', async () => {
    const user = userEvent.setup();
    let finishSave!: (saved: boolean) => void;
    const save = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finishSave = resolve;
        })
    );
    renderForm({ compact: true, onSave: save });
    await user.click(screen.getByRole('button', { name: 'Save & Next' }));
    expect(screen.getByRole('button', { name: 'Save & Next' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Medical information' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
    expect(save).toHaveBeenCalledOnce();
    await act(async () => finishSave(true));
    expect(screen.getByRole('textbox', { name: 'Health details answer' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Submit Application' })).toBeEnabled();
  });

  it('keeps historical review read-only while allowing navigation through the configured form sections', async () => {
    const user = userEvent.setup();
    const save = vi.fn();
    const submit = vi.fn();
    renderForm({ compact: true, readOnly: true, onSave: save, onSubmit: submit });
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeDisabled();
    ['Save', 'Save & Next', 'Submit application', 'Reopen form'].forEach((name) => {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByRole('textbox', { name: 'Health details answer' })).toBeDisabled();
    expect(save).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });

  it('uses the horizontal compact workspace without duplicate form headings and retains answers across sections', async () => {
    const user = userEvent.setup();
    renderForm({ compact: true });
    expect(screen.queryByText('Admission application · v1')).not.toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Form Steps' }).querySelector('.MuiStepper-horizontal')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Form Steps' }).querySelector('[data-simplebar]')
    ).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Basic details answer' }), 'Saved student');
    await user.click(screen.getByRole('button', { name: 'Save & Next' }));
    expect(await screen.findByText('Health details')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toHaveValue(
      'Saved student'
    );
    expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Submit Application' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save & Next' })).toHaveClass('MuiButton-sizeSmall');
  }, 15000);

  it.each([5, 6])('uses the expected label layout for a %i-step registration form', (count) => {
    const sections = Array.from({ length: count }, (_, order) => ({
      ...section(`section-${order}`, `Section ${order + 1}`, `step-${order}`, order),
      stepName: `Step ${order + 1}`,
      stepDisplayOrder: order,
    }));
    renderForm({
      compact: true,
      fixedActionFooter: true,
      form: { status: 0, definition: { layoutType: 1, sections } } as Props['form'],
    });

    const progress = screen.getByRole('list', { name: 'Application form sections' });
    expect(within(progress).getAllByRole('button')).toHaveLength(count);
    expect(progress.classList.contains('MuiStepper-alternativeLabel')).toBe(count > 5);
  });

  it('keeps the registration stepper and actions outside the scrollable form content', () => {
    renderForm({ compact: true, fixedActionFooter: true });

    const content = screen.getByRole('region', { name: 'Registration form content' });
    expect(content).toHaveAttribute('data-simplebar');
    expect(within(content).getByRole('textbox', { name: 'Basic details answer' })).toBeVisible();

    expect(content).not.toContainElement(screen.getByRole('navigation', { name: 'Form Steps' }));

    const next = screen.getByRole('button', { name: 'Save & Next' });
    const save = screen.getByRole('button', { name: 'Save' });
    expect(content).not.toContainElement(next);
    expect(content).not.toContainElement(save);
    expect(content).not.toContainElement(screen.getByRole('button', { name: 'Previous' }));
  });

  it.each(['Save & Next', 'Medical information'])(
    'resets the registration fields scroll when moving sections via %s',
    async (action) => {
      renderForm({ compact: true, fixedActionFooter: true });
      const viewport = screen
        .getByRole('region', { name: 'Registration form content' })
        .querySelector<HTMLElement>('.simplebar-content-wrapper')!;
      viewport.scrollTop = 425;

      fireEvent.click(screen.getByRole('button', { name: action }));
      await screen.findByRole('textbox', { name: 'Health details answer' });

      expect(viewport.scrollTop).toBe(0);
    }
  );

  it('focuses offscreen registration errors and scrolls only the fields viewport', async () => {
    const { rerenderForm } = renderForm({ compact: true, fixedActionFooter: true });
    const input = screen.getByRole('textbox', { name: 'Basic details answer' });
    const focus = vi.spyOn(input, 'focus');
    const viewport = screen
      .getByRole('region', { name: 'Registration form content' })
      .querySelector<HTMLElement>('.simplebar-content-wrapper')!;
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 120, 500, 300));
    vi.spyOn(input, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 550, 300, 40));

    rerenderForm({ fieldErrors: { basic: 'Basic details are required.' } });

    await waitFor(() => expect(input).toHaveFocus());
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(viewport.scrollTop).toBe(170);
  });

  it('shows the saved section without step navigation while staff has yet to open parent review', () => {
    renderForm({ compact: true, readOnly: true, hideStepNavigation: true });
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeDisabled();
    expect(screen.queryByRole('navigation', { name: 'Form Steps' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit Application' })).not.toBeInTheDocument();
  });

  it('refreshes saved application data above the stepper and locks refresh while form answers are unsaved', async () => {
    const onRefresh = vi.fn();
    const user = userEvent.setup();
    renderForm({ compact: true, onRefresh });
    const refresh = screen.getByRole('button', { name: 'Refresh' });
    expect(refresh).toBeEnabled();
    await user.click(refresh);
    expect(onRefresh).toHaveBeenCalledOnce();
    await user.type(screen.getByRole('textbox', { name: 'Basic details answer' }), 'Draft');
    expect(refresh).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Print' })).toBeVisible();
    expect(
      screen.getByRole('navigation', { name: 'Form Steps' }).querySelector('.MuiStepConnector-line')
    ).toHaveStyle({ borderTopStyle: 'solid' });
  }, 15000);

  it('validates and saves the configured section group before continuing in the compact footer', async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    renderForm({
      compact: true,
      onValidateStep: (id) => {
        calls.push(id);
        return true;
      },
      onSave: async () => {
        calls.push('save');
        return true;
      },
    });
    await user.click(screen.getByRole('button', { name: 'Save & Next' }));
    expect(calls).toEqual(['basic', 'contact', 'save']);
    expect(await screen.findByText('Health details')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Save & Next' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit Application' })).toBeEnabled();
  });

  it('opens the next visible step when saved answers reveal another section', async () => {
    let finishSave!: (saved: boolean) => void;
    const onSave = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finishSave = resolve;
        })
    );
    const sectionWithStep = (id: string, name: string, order: number) => ({
      ...section(id, name, id, order),
      stepName: name,
      stepDisplayOrder: order,
    });
    const form = {
      status: 0,
      definition: {
        layoutType: 1,
        sections: [
          sectionWithStep('student', 'Student details', 0),
          {
            ...sectionWithStep('address', 'Address', 1),
            stepVisibilityRuleJson: JSON.stringify({
              field: 'student',
              operator: 'equals',
              value: 'Saved student',
            }),
          },
          sectionWithStep('academic', 'Academic details', 2),
        ],
      },
    } as Props['form'];
    const { rerenderForm } = renderForm({
      form,
      onSave,
      compact: true,
      fixedActionFooter: true,
      resumeStepKey: 'registration-conditional-save-step',
    });

    expect(screen.queryByRole('button', { name: 'Address' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save & Next' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
    await act(async () => {
      rerenderForm({ values: { student: 'Saved student' } });
      finishSave(true);
    });

    expect(screen.getByRole('button', { name: 'Address' })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('textbox', { name: 'Address answer' })).toBeVisible();
    expect(
      screen.queryByRole('textbox', { name: 'Academic details answer' })
    ).not.toBeInTheDocument();
  });

  it('preserves the active section and its answers when Save & Next cannot persist', async () => {
    const user = userEvent.setup();
    const save = vi.fn(async () => false);
    renderForm({ compact: true, onSave: save });
    await user.type(
      screen.getByRole('textbox', { name: 'Basic details answer' }),
      'Keep this answer'
    );
    await user.click(screen.getByRole('button', { name: 'Save & Next' }));
    expect(save).toHaveBeenCalledOnce();
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toHaveValue(
      'Keep this answer'
    );
    expect(screen.getByRole('button', { name: 'Personal information' })).toHaveAttribute(
      'aria-current',
      'step'
    );
    expect(screen.queryByText('Step 1 of 2')).not.toBeInTheDocument();
    expect(screen.queryByText('Health details')).not.toBeInTheDocument();
  });

  it('keeps compact fields, step navigation and footer actions locked while saving', () => {
    renderForm({ compact: true, saving: true });
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeDisabled();
    ['Save', 'Save & Next', 'Previous'].forEach((name) => {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    });
    expect(screen.getByRole('button', { name: 'Medical information' })).toBeDisabled();
  });

  it('validates every section before advancing and keeps answers when returning', async () => {
    const user = userEvent.setup();
    const { onValidateStep } = renderForm();
    expect(screen.getByText('Basic details')).toBeVisible();
    expect(screen.getByText('Contact details')).toBeVisible();
    await user.type(
      screen.getByRole('textbox', { name: 'Basic details answer' }),
      'Student answer'
    );
    await user.click(screen.getByRole('button', { name: 'Save & Next' }));
    expect(await screen.findByText('Health details')).toBeVisible();
    expect(onValidateStep.mock.calls).toEqual([['basic'], ['contact']]);
    await user.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toHaveValue(
      'Student answer'
    );
  }, 15000);

  it('stays on the current step when section validation fails', async () => {
    const user = userEvent.setup();
    const validate = vi.fn(() => false);
    renderForm({ onValidateStep: validate });
    await user.click(screen.getByRole('button', { name: 'Save & Next' }));
    expect(validate).toHaveBeenCalledWith('basic');
    expect(screen.getByText('Basic details')).toBeVisible();
    expect(screen.queryByText('Health details')).not.toBeInTheDocument();
  });

  it('locks input, saving, submission, and navigation while a request is pending', () => {
    renderForm({ submitting: true });
    expect(screen.getByRole('textbox', { name: 'Basic details answer' })).toBeDisabled();
    ['Save', 'Save & Next', 'Previous'].forEach((name) => {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    });
  });

  it('waits for a photo read before allowing draft save or submission', () => {
    renderForm();
    act(() => photoReaders.get('Basic details answer')?.(true));
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save & Next' })).toBeDisabled();
    act(() => photoReaders.get('Basic details answer')?.(false));
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save & Next' })).toBeEnabled();
  });
});
