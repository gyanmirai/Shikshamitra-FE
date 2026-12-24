import type { AdmissionFormPurpose } from 'src/redux/student/admissions/admission-forms-api';

import { it, vi, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings';

import { newField, getBlankAdmissionFormInitialValues } from './form-dialog-model';
import { FormBuilderPalette } from './form-builder-palette';
import { getRemovableStudentGroupFields } from './form-builder-linked-fields';
import { configureStudentField } from './student-field-configuration';

vi.mock('src/components/iconify', () => ({ Iconify: () => <span aria-hidden="true" /> }));

const source = {
  key: 'Inquiry.Source',
  displayName: 'Source',
  description: 'How this inquiry reached the school.',
  fieldType: 6 as const,
  readOnly: false,
  optionsJson: '[{"value":0,"label":"Website"},{"value":1,"label":"Walk-in"}]',
};

describe('Inquiry question palette', () => {
  it.each([0, 1] as const)('removes the complete searched category on form type %s', (purpose) => {
    const fields = [
      { ...source, key: 'Applicant.FirstName', displayName: 'First name' },
      { ...source, key: 'Applicant.Nationality', displayName: 'Nationality' },
    ];
    const onRemove = vi.fn();
    const form = getBlankAdmissionFormInitialValues(purpose);
    const section = form.sections[0];
    const nationality = {
      ...newField(section.id, 100),
      bindingType: 0 as const,
      bindingKey: fields[1].key,
    };
    section.fields.push(nationality);
    expect(getRemovableStudentGroupFields(form, form, fields)).toEqual([nationality]);
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <FormBuilderPalette
          purpose={purpose}
          systemFields={fields}
          onAddField={vi.fn()}
          canRemoveGroupSection={(group) =>
            getRemovableStudentGroupFields(form, form, group).length > 0
          }
          onRemoveGroupSection={onRemove}
        />
      </ThemeProvider>
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Student Fields' }), {
      target: { value: 'nationality' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Remove All Student profile Fields' }));
    expect(onRemove).toHaveBeenCalledWith('Student profile', fields);
  });
  it('lists address lines and dependent location fields in order', async () => {
    const field = (key: string, displayName: string) => ({
      ...source,
      key,
      displayName,
    });
    const fields = [
      field('Address.AddressLine1', 'Address line 1'),
      field('Address.AddressLine2', 'Address line 2'),
      field('Address.City', 'City'),
      field('Address.State', 'State'),
      field('Address.Country', 'Country'),
      field('Address.AddressLine3', 'Address line 3'),
      field('PermanentAddress.City', 'Permanent address city'),
      field('PermanentAddress.Country', 'Permanent address country'),
      field('PermanentAddress.State', 'Permanent address state'),
    ];
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <FormBuilderPalette purpose={0} systemFields={fields} onAddField={vi.fn()} />
      </ThemeProvider>
    );
    await userEvent.click(screen.getByRole('button', { name: 'Contact and addresses (9)' }));
    expect(screen.getAllByRole('button', { name: /^Add (Address|Country|State|City|Permanent)/ }))
      .toEqual([
        'Address line 1', 'Address line 2', 'Address line 3', 'Country', 'State', 'City',
        'Permanent address country', 'Permanent address state', 'Permanent address city',
      ].map((name) => screen.getByRole('button', { name: `Add ${name}` })));
  });

  it('offers a Class selector under Admission preferences and sends the group preset', async () => {
    const onAddField = vi.fn();
    render(<ThemeProvider theme={createTheme(defaultSettings)}><FormBuilderPalette purpose={0} systemFields={[]} onAddField={onAddField} /></ThemeProvider>);
    await userEvent.click(screen.getByRole('button', {name: /Admission preferences/}));
    await userEvent.click(screen.getByRole('button', {name: 'Add Class Selector'}));
    expect(onAddField).toHaveBeenCalledWith(6, undefined, expect.objectContaining({key: 'class-selector'}));
  });
  it.each([0, 1] as AdmissionFormPurpose[])(
    'keeps optional Inquiry questions purpose-scoped: %s',
    async (purpose) => {
      const onAddField = vi.fn();
      render(
        <ThemeProvider theme={createTheme(defaultSettings)}>
          <FormBuilderPalette purpose={purpose} systemFields={[source]} onAddField={onAddField} />
        </ThemeProvider>
      );
      if (purpose === 1) {
        expect(
          screen.queryByRole('button', { name: 'Inquiry details (1)' })
        ).not.toBeInTheDocument();
        expect(onAddField).not.toHaveBeenCalled();
        return;
      }
      const user = userEvent.setup();
      await user.click(screen.getByRole('button', { name: 'Inquiry details (1)' }));
      await user.click(screen.getByRole('button', { name: 'Add Source' }));
      expect(onAddField).toHaveBeenCalledWith(6, 'Inquiry.Source');
    }
  );

  it('keeps Source zero as a real option when connecting the configured field', () => {
    const configured = configureStudentField(newField('section', 0), source);
    expect(configured.bindingKey).toBe('Inquiry.Source');
    expect(JSON.parse(configured.optionsJson!)).toEqual([
      { value: 0, label: 'Website' },
      { value: 1, label: 'Walk-in' },
    ]);
    expect(configured.required).toBe(false);
  });
});
