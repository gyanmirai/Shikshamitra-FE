import dayjs from 'dayjs';
import { useState } from 'react';
import { it, vi, expect } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import AdmissionRuntimeField from './admission-runtime-field';
import { getDynamicAdmissionValidationErrors } from './admission-form-validation';

const siblingQuery = vi.hoisted(() => vi.fn());
vi.mock('src/redux/student/admissions/admission-forms-api', () => ({
  useLazyGetAdmissionFormOptionsQuery: () => [siblingQuery],
}));

it('returns required validation when actual multi-select and address controls are cleared', async () => {
  const fields = [
    { code: 'ACTIVITIES', label: 'Activities', fieldType: 7, required: true, readOnly: false, optionsJson: '[{"value":"sports","label":"Sports"}]' },
    { code: 'ADDRESS', label: 'Address', fieldType: 11, required: true, readOnly: false },
  ];
  function RuntimeQuestions() {
    const [values, setValues] = useState<Record<string, string>>({});
    const errors = getDynamicAdmissionValidationErrors({ sections: [{ fields }] }, values);
    return <>{fields.map((field) => (
      <AdmissionRuntimeField
        key={field.code}
        field={field}
        value={values[field.code] ?? ''}
        disabled={false}
        error={errors[field.code]}
        onChange={(value) => setValues((current) => ({ ...current, [field.code]: value }))}
      />
    ))}</>;
  }
  const user = userEvent.setup();
  render(<RuntimeQuestions />);
  expect(screen.getByText('Activities is required.')).toBeVisible();
  await user.click(screen.getByRole('combobox', { name: /Activities/ }));
  await user.click(screen.getByRole('option', { name: 'Sports' }));
  expect(screen.queryByText('Activities is required.')).not.toBeInTheDocument();
  await user.click(screen.getByRole('option', { name: 'Sports' }));
  await user.keyboard('{Escape}');
  expect(screen.getByText('Activities is required.')).toBeVisible();
  const line = screen.getByRole('textbox', { name: 'Address line 1' });
  await user.type(line, 'Example road');
  expect(screen.queryByText('Address is required.')).not.toBeInTheDocument();
  await user.clear(line);
  expect(screen.getByText('Address is required.')).toBeVisible();
});

it.each([
  { bindingKey: 'Applicant.DateOfBirth' },
  { validationJson: '{"disableFuture":true}' },
])('disables future years for a restricted date field (%j)', async (configuration) => {
  const year = dayjs().year();
  render(
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <AdmissionRuntimeField
        field={{
          code: 'DOB',
          label: 'Student date of birth',
          ...configuration,
          fieldType: 5,
          required: false,
          readOnly: false,
        }}
        value=""
        disabled={false}
        onChange={vi.fn()}
      />
    </LocalizationProvider>
  );
  await userEvent.click(screen.getByRole('button', { name: 'Choose date' }));
  await userEvent.click(screen.getByRole('button', { name: /switch to year view/ }));
  expect(screen.getByRole('radio', { name: String(year - 1) })).toBeEnabled();
  expect(screen.getByRole('radio', { name: String(year + 1) })).toBeDisabled();
});

it('uses configured translated Other gender choices and emits the canonical answer', async () => {
  const onChange = vi.fn();
  render(
    <AdmissionRuntimeField
      field={{
        code: 'GENDER',
        label: 'Gender',
        fieldType: 6,
        bindingType: 0,
        bindingKey: 'Applicant.Gender',
        required: true,
        readOnly: false,
        optionsJson: '[{"value":"Other","label":"अन्य"}]',
      }}
      value=""
      disabled={false}
      onChange={onChange}
    />
  );
  await userEvent.click(screen.getByRole('combobox', { name: /Gender/ }));
  await userEvent.click(screen.getByRole('option', { name: 'अन्य' }));
  expect(onChange).toHaveBeenCalledWith('Other');
});

it('keeps a custom survey named Gender on its configured answer semantics', async () => {
  const onChange = vi.fn();
  render(
    <AdmissionRuntimeField
      field={{
        code: 'Gender',
        label: 'Survey',
        fieldType: 6,
        bindingType: 1,
        bindingKey: 'Applicant.Gender',
        required: false,
        readOnly: false,
        optionsJson: '[{"value":"PRIVATE","label":"Prefer not to say"}]',
      }}
      value=""
      disabled={false}
      onChange={onChange}
    />
  );
  await userEvent.click(screen.getByRole('combobox', { name: 'Survey' }));
  await userEvent.click(screen.getByRole('option', { name: 'Prefer not to say' }));
  expect(onChange).toHaveBeenCalledWith('PRIVATE');
});

it('does not load sibling records while rendering a builder preview', () => {
  render(
    <AdmissionRuntimeField
      field={{
        code: 'SIBLINGS',
        label: 'Sibling students',
        bindingKey: 'Family.SiblingStudentIds',
        fieldType: 7,
        required: false,
        readOnly: false,
      }}
      value='["existing-student"]'
      disabled={false}
      preview
      onChange={vi.fn()}
    />
  );
  expect(screen.getByRole('textbox', { name: 'Sibling students' })).toBeDisabled();
  expect(screen.getByText('Available during staff data entry.')).toBeVisible();
  expect(siblingQuery).not.toHaveBeenCalled();
});

it.each([false, true])(
  'shows applicant help on a campus field without its legacy builder hint (inherited: %s)',
  (inherited) => {
    const field = {
      code: inherited ? 'INQ_CAMPUS_PREFERENCE' : 'CAMPUS_PREFERENCE',
      label: 'Campus preference',
      fieldType: 0,
      required: false,
      readOnly: false,
      helpText: 'Remove this field if your school has one campus.',
      inheritedFrom: inherited
        ? {
            inquiryFormDefinitionId: 'inquiry',
            sourceFieldCode: 'CAMPUS_PREFERENCE',
            fieldIdentity: 'campus',
          }
        : undefined,
    };
    const props = { value: '', disabled: false, onChange: vi.fn(), preview: true };
    const view = render(<AdmissionRuntimeField {...props} field={field} />);
    expect(screen.getByRole('textbox', { name: 'Campus preference' })).toBeVisible();
    expect(screen.queryByText(field.helpText)).not.toBeInTheDocument();

    const applicantHelp = 'Enter the campus closest to your home.';
    view.rerender(
      <AdmissionRuntimeField {...props} field={{ ...field, helpText: applicantHelp }} />
    );
    expect(screen.getByRole('textbox', { name: 'Campus preference' })).toHaveAccessibleDescription(
      applicantHelp
    );
  }
);

it('renders the saved student surname question as optional for single-name students', () => {
  render(
    <AdmissionRuntimeField
      field={{
        code: 'SURNAME',
        label: 'Last name',
        fieldType: 0,
        bindingType: 0,
        bindingKey: 'Applicant.LastName',
        required: true,
        readOnly: false,
      }}
      value=""
      disabled={false}
      onChange={vi.fn()}
    />
  );
  expect(screen.getByRole('textbox', { name: 'Last name' })).not.toBeRequired();
});

it('keeps numeric zero options available and emits string values for configured inquiry source', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const field = {
    code: 'SOURCE',
    bindingKey: 'Inquiry.Source',
    label: 'Source',
    fieldType: 6,
    required: false,
    readOnly: false,
    optionsJson: JSON.stringify([
      { value: 0, label: 'Website' },
      { value: 1, label: 'Walk-in' },
      null,
      { value: '', label: 'Empty' },
    ]),
  };
  const view = render(
    <AdmissionRuntimeField field={field} value="1" disabled={false} onChange={onChange} />
  );
  await user.click(screen.getByRole('combobox', { name: 'Source' }));
  expect(screen.queryByRole('option', { name: 'Empty' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('option', { name: 'Website' }));
  expect(onChange).toHaveBeenCalledWith('0');
  view.rerender(<AdmissionRuntimeField field={field} value="0" disabled onChange={onChange} />);
  expect(screen.getByRole('combobox', { name: 'Source' })).toHaveTextContent('Website');
  expect(screen.getByRole('combobox', { name: 'Source' })).toHaveAttribute('aria-disabled', 'true');
});

it.each(['Guardian.Email', 'Father.Email', 'Mother.Email', 'Applicant.Email'])(
  'renders and updates the required %s with email format metadata',
  (bindingKey) => {
    const onChange = vi.fn();
    const field = {
      code: bindingKey.toUpperCase().replace('.', '_'),
      bindingKey,
      label: bindingKey,
      fieldType: 3,
      required: true,
      readOnly: false,
      validationJson: '{"format":"email"}',
    };
    const view = render(
      <AdmissionRuntimeField field={field} value="" disabled={false} onChange={onChange} />
    );
    const input = screen.getByRole('textbox', { name: bindingKey });
    expect(input).toHaveAttribute('type', 'email');
    expect(input).toBeRequired();
    fireEvent.change(input, { target: { value: 'Parent@Example.TEST' } });
    expect(onChange).toHaveBeenCalledWith('parent@example.test');
    view.rerender(
      <AdmissionRuntimeField
        field={field}
        value="parent@example.test"
        disabled
        onChange={onChange}
      />
    );
    expect(screen.getByRole('textbox', { name: bindingKey })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: bindingKey })).toHaveValue('parent@example.test');
  }
);

it.each([3, 0])('normalizes typed and pasted emails for field type %i', async (fieldType) => {
  const user = userEvent.setup();
  function EmailEntry() {
    const [value, setValue] = useState('Existing@Example.TEST');
    return (
      <AdmissionRuntimeField
        field={{
          code: 'EMAIL',
          label: 'Email',
          fieldType,
          required: false,
          readOnly: false,
          validationJson: '{"format":"email"}',
        }}
        value={value}
        onChange={setValue}
        disabled={false}
      />
    );
  }
  render(<EmailEntry />);
  const input = screen.getByRole('textbox', { name: 'Email' });
  expect(input).toHaveValue('existing@example.test');
  expect(input).toHaveAttribute('type', 'email');
  expect(input).toHaveAttribute('autocapitalize', 'none');
  expect(input).toHaveAttribute('spellcheck', 'false');
  await user.clear(input);
  await user.type(input, 'Parent@Example.TEST');
  expect(input).toHaveValue('parent@example.test');
  await user.clear(input);
  await user.paste('PASTED+TAG@Example.TEST');
  expect(input).toHaveValue('pasted+tag@example.test');
});

it('preserves the case of non-email text', () => {
  const onChange = vi.fn();
  render(
    <AdmissionRuntimeField
      field={{ code: 'NAME', label: 'Name', fieldType: 0, required: false, readOnly: false }}
      value="Aanya Patel"
      onChange={onChange}
      disabled={false}
    />
  );
  const input = screen.getByRole('textbox', { name: 'Name' });
  expect(input).toHaveValue('Aanya Patel');
  fireEvent.change(input, { target: { value: 'Aanya PATEL' } });
  expect(onChange).toHaveBeenCalledWith('Aanya PATEL');
});

it.each([6, 7, 8])('shows the required indicator for choice field type %i', (fieldType) => {
  renderChoice(fieldType, true);
  expect(screen.getByText('Class applying for', { selector: 'label' })).toHaveTextContent(
    'Class applying for *'
  );
  expect(screen.getByRole('combobox')).toHaveAttribute('aria-required', 'true');
});

it.each([6, 7, 8])(
  'keeps optional choice field type %i without a required indicator',
  (fieldType) => {
    renderChoice(fieldType, false);
    expect(screen.getByText('Class applying for', { selector: 'label' }).textContent).toBe(
      'Class applying for'
    );
    expect(screen.getByRole('combobox')).not.toHaveAttribute('aria-required', 'true');
  }
);

function renderChoice(fieldType: number, required: boolean) {
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <AdmissionRuntimeField
        field={{
          code: 'CLASS_APPLYING_FOR',
          label: 'Class applying for',
          fieldType,
          required,
          readOnly: false,
          optionsJson: '[{"value":"Class 1","label":"Class 1"}]',
        }}
        value={fieldType === 7 ? '[]' : ''}
        optionsResolved
        disabled={false}
        onChange={vi.fn()}
      />
    </ThemeProvider>
  );
}
