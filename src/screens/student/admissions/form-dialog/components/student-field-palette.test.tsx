import { it, vi, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import { StudentFieldPalette } from './student-field-palette';

vi.mock('src/components/iconify', () => ({
  Iconify: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

const fields = [
  {
    key: 'Applicant.FirstName',
    displayName: 'Applicant first name',
    description: 'Student name',
    fieldType: 0 as const,
    readOnly: false,
  },
  {
    key: 'Medical.BloodGroup',
    displayName: 'Blood group',
    description: 'Student blood group',
    fieldType: 6 as const,
    readOnly: false,
  },
  {
    key: 'PreviousSchool.Name',
    displayName: 'Previous school name',
    description: 'Last school',
    fieldType: 0 as const,
    readOnly: false,
  },
];

describe('StudentFieldPalette', () => {
  it('uses concise profile labels while preserving the original catalogue binding', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const profileFields = [
      ['FirstName', 'First name'],
      ['MiddleName', 'Middle name'],
      ['LastName', 'Last name'],
      ['DateOfBirth', 'Date of birth'],
      ['Gender', 'Gender'],
      ['ProfilePhoto', 'Profile photo'],
    ].map(([key, label]) => ({
      key: `Applicant.${key}`,
      displayName: `Student ${label.toLowerCase()}`,
      description: '',
      fieldType: 0 as const,
      readOnly: false,
    }));
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentFieldPalette fields={profileFields} onAdd={onAdd} />
      </ThemeProvider>
    );
    await user.click(screen.getByRole('button', { name: 'Student profile (6)' }));
    ['First name', 'Middle name', 'Last name', 'Date of birth', 'Gender', 'Profile photo'].forEach((label) => {
      expect(screen.getByRole('button', { name: `Add ${label}` })).toBeVisible();
    });
    await user.click(screen.getByRole('button', { name: 'Add Profile photo' }));
    expect(onAdd).toHaveBeenCalledWith(profileFields[5]);
  });
  it('offers each academic selector and keeps standalone preferences out of the bulk section', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const onAddSection = vi.fn();
    const catalogue = [
      'Preference.Board',
      'Preference.Medium',
      'Preference.Class',
      'Preference.Campus',
      'Preference.TransportRequired',
      'Preference.PickupArea',
      'PreviousSchool.LastClass',
    ].map((key) => ({
      key,
      displayName: key,
      fieldType: key === 'Preference.TransportRequired' ? (9 as const) : (0 as const),
      readOnly: false,
      description: '',
    }));
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentFieldPalette fields={catalogue} onAdd={onAdd} onAddSection={onAddSection} />
      </ThemeProvider>
    );
    expect(
      screen.queryByRole('button', { name: 'Board, medium and class' })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Admission preferences (4)' }));
    catalogue.slice(0, 3).forEach((field) => {
      fireEvent.click(screen.getByRole('button', { name: `Add ${field.displayName}` }));
    });
    expect(onAdd.mock.calls).toEqual(catalogue.slice(0, 3).map((field) => [field]));
    await user.click(screen.getByRole('button', { name: 'Add Admission preferences Section' }));
    expect(onAddSection).toHaveBeenCalledWith('Admission preferences', [catalogue[3]]);
    await user.click(screen.getByRole('button', { name: 'Add Transport preferences Section' }));
    expect(onAddSection).toHaveBeenLastCalledWith('Transport preferences', catalogue.slice(4, 6));
    await user.type(screen.getByRole('textbox', { name: 'Search Student Fields' }), 'lastclass');
    expect(
      screen.queryByRole('button', { name: 'Board, medium and class' })
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add PreviousSchool.LastClass' }));
    expect(onAdd).toHaveBeenCalledWith(catalogue[6]);
  });
  it('finds transport fields by their separate category and adds its full pack when searching one field', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const onAddSection = vi.fn();
    const transportFields = [
      {
        key: 'Preference.TransportRequired',
        displayName: 'Transport needed',
        fieldType: 9 as const,
      },
      { key: 'Preference.PickupArea', displayName: 'Preferred pickup area', fieldType: 0 as const },
    ].map((field) => ({ ...field, description: '', readOnly: false }));
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentFieldPalette fields={transportFields} onAdd={onAdd} onAddSection={onAddSection} />
      </ThemeProvider>
    );
    const search = screen.getByRole('textbox', { name: 'Search Student Fields' });
    await user.type(search, 'transport preferences');
    expect(screen.getByRole('button', { name: 'Add Preferred pickup area' })).toBeVisible();
    await user.clear(search);
    await user.type(search, 'pickup');
    expect(screen.queryByRole('button', { name: 'Add Transport needed' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add Preferred pickup area' }));
    expect(onAdd).toHaveBeenCalledWith(transportFields[1]);
    await user.click(screen.getByRole('button', { name: 'Add Transport preferences Section' }));
    expect(onAddSection).toHaveBeenCalledWith('Transport preferences', transportFields);
  });
  it('disables the transport pack when both linked fields are already used', () => {
    const transportFields = ['Preference.TransportRequired', 'Preference.PickupArea'].map(
      (key) => ({
        key,
        displayName: key,
        description: '',
        fieldType: 0 as const,
        readOnly: false,
      })
    );
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentFieldPalette
          fields={transportFields}
          usedBindings={transportFields.map((field) => field.key.toLowerCase())}
          onAdd={vi.fn()}
          onAddSection={vi.fn()}
        />
      </ThemeProvider>
    );
    expect(
      screen.getByRole('button', { name: 'Add Transport preferences Section' })
    ).toBeDisabled();
  });
  it('shows individual address fields without the full address shortcuts', async () => {
    const user = userEvent.setup();
    const onAddSection = vi.fn();
    const addressFields = ['Address.Country', 'Address.State', 'PermanentAddress.Country'].map(
      (key) => ({
        key,
        displayName: key,
        description: '',
        fieldType: 0 as const,
        readOnly: false,
      })
    );
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentFieldPalette
          fields={addressFields}
          usedBindings={['PermanentAddress.Country']}
          onAdd={vi.fn()}
          onAddSection={onAddSection}
        />
      </ThemeProvider>
    );
    expect(screen.queryByRole('button', { name: 'Current address Pack' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Contact and addresses (3)' }));
    expect(
      screen.getByText(/country must come before state, and state before city/i)
    ).toBeVisible();
    expect(screen.queryAllByRole('button', { name: /address pack/i })).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Add Address.Country' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add PermanentAddress.Country' })).toBeVisible();
  });
  it('groups linked fields, marks used fields, and filters by group or name', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const onAddSection = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentFieldPalette
          fields={fields}
          usedBindings={['Applicant.FirstName']}
          onAdd={onAdd}
          onAddSection={onAddSection}
        />
      </ThemeProvider>
    );

    expect(screen.queryByText(/available of .* Student Fields/)).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Health and support (1)' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Add Blood group' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add Health and support Section' }));
    expect(onAddSection).toHaveBeenCalledWith('Health and support', [fields[1]]);
    await user.click(screen.getByRole('button', { name: 'Health and support (1)' }));
    await user.click(screen.getByRole('button', { name: 'Student profile (1)' }));
    expect(
      screen.getByRole('button', { name: 'Applicant first name already added' })
    ).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Add Blood group' }));
    expect(onAdd).toHaveBeenCalledWith(fields[1]);

    const search = screen.getByRole('textbox', { name: 'Search Student Fields' });
    const label = search.closest('.MuiFormControl-root')?.querySelector('label');
    expect(label).toHaveAttribute('data-shrink', 'false');
    await user.click(search);
    expect(label).toHaveAttribute('data-shrink', 'false');
    await user.type(search, 'previous school');
    expect(label).toHaveAttribute('data-shrink', 'true');
    expect(screen.queryByText(/\d+ matching fields/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Previous school name' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Add Blood group' })).not.toBeInTheDocument();
    await user.clear(search);
    expect(label).toHaveAttribute('data-shrink', 'false');
    expect(screen.queryByText(/available of .* Student Fields/)).not.toBeInTheDocument();
  });

  it('keeps the last option searchable when the catalogue has 100 fields', async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    const fullCatalogue = Array.from({ length: 100 }, (_, index) => ({
      key: `Identity.Record${index + 1}`,
      displayName: `Student record ${index + 1}`,
      description: `Student record ${index + 1}`,
      fieldType: 0 as const,
      readOnly: false,
    }));
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentFieldPalette fields={fullCatalogue} onAdd={onAdd} />
      </ThemeProvider>
    );

    expect(screen.queryByText(/available of .* Student Fields/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Student Fields' }), {
      target: { value: 'record 100' },
    });
    expect(screen.queryByText(/\d+ matching fields/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add Student record 100' }));
    expect(onAdd).toHaveBeenCalledWith(fullCatalogue[99]);
  });

  it('adds the full category when the user clicks its plus after searching', async () => {
    const user = userEvent.setup();
    const onAddSection = vi.fn();
    const healthFields = [
      fields[1],
      {
        key: 'Medical.Allergies',
        displayName: 'Allergies',
        description: 'Student allergies',
        fieldType: 0 as const,
        readOnly: false,
      },
    ];
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentFieldPalette fields={healthFields} onAdd={vi.fn()} onAddSection={onAddSection} />
      </ThemeProvider>
    );

    await user.type(screen.getByRole('textbox', { name: 'Search Student Fields' }), 'blood');
    await user.click(screen.getByRole('button', { name: 'Add Health and support Section' }));
    expect(onAddSection).toHaveBeenCalledWith('Health and support', healthFields);
    expect(screen.getByRole('textbox', { name: 'Search Student Fields' })).toHaveValue('');
  });

  it('shows distinct loading, error, and empty catalogue states', () => {
    const { rerender } = render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentFieldPalette fields={[]} loading onAdd={vi.fn()} />
      </ThemeProvider>
    );
    expect(screen.getByText('Loading Student Fields…')).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Search Student Fields' })).toBeDisabled();

    rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentFieldPalette fields={[]} error onAdd={vi.fn()} />
      </ThemeProvider>
    );
    expect(screen.getByText('Student Fields Unavailable')).toBeVisible();

    rerender(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <StudentFieldPalette fields={[]} onAdd={vi.fn()} />
      </ThemeProvider>
    );
    expect(screen.getByText('No Student Fields Available')).toBeVisible();
  });
});
