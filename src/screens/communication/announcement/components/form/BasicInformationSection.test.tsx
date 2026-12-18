import { Formik } from 'formik';
import { it, vi, expect } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { useGetAnnouncementTypeOptionsQuery } from 'src/redux/communication/setting/announcementTypeSetting';

import BasicInformationSection from './BasicInformationSection';
import { getSchoolWiseAnnouncementInitialValues } from '../getSchoolInitialValues';

vi.mock('src/redux/communication/setting/announcementTypeSetting', () => ({
  useGetAnnouncementTypeOptionsQuery: vi.fn(() => ({
    currentData: {
      items: [
        { id: 'type-default', announcementType: 'General', color: '#607D8B', isDefault: true },
      ],
    },
  })),
}));
it('initializes both defaults without marking a new announcement dirty', async () => {
  render(
    <ThemeProvider theme={createTheme({ cssVariables: true })}>
      <Formik
        initialValues={getSchoolWiseAnnouncementInitialValues(null)}
        onSubmit={() => undefined}
      >
        {({ dirty, values }) => (
          <>
            <BasicInformationSection academicYear="2026–2027" />
            <output>
              {[values.type[0]?.id, values.priority, dirty ? 'dirty' : 'pristine'].join(':')}
            </output>
          </>
        )}
      </Formik>
    </ThemeProvider>
  );
  expect(screen.getByRole('textbox', { name: 'Academic year' })).toHaveAttribute('readonly');
  expect(screen.queryByRole('combobox', { name: 'Audience' })).not.toBeInTheDocument();
  expect(await screen.findByText('type-default:0:pristine')).toBeInTheDocument();
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /priority/i }));
  const options = within(await screen.findByRole('listbox')).getAllByRole('option');
  expect(options.map((option) => option.textContent?.trim())).toEqual([
    'Normal',
    'Urgent',
    'Critical',
  ]);
});

it('refreshes the school announcement types on opening the form and returning to its tab', () => {
  render(
    <ThemeProvider theme={createTheme({ cssVariables: true })}>
      <Formik
        initialValues={getSchoolWiseAnnouncementInitialValues(null)}
        onSubmit={() => undefined}
      >
        <BasicInformationSection academicYear="2026–2027" />
      </Formik>
    </ThemeProvider>
  );

  expect(useGetAnnouncementTypeOptionsQuery).toHaveBeenLastCalledWith(
    { maxResultCount: 1000 },
    { refetchOnMountOrArgChange: true, refetchOnFocus: true }
  );
});

it('marks editable publication fields as required and associates validation with the affected input', () => {
  render(
    <ThemeProvider theme={createTheme({ cssVariables: true })}>
      <Formik
        initialValues={getSchoolWiseAnnouncementInitialValues(null)}
        initialTouched={{ title: true, type: [{}], priority: true }}
        initialErrors={{
          title: 'Title is required',
          type: 'Select an announcement type',
          priority: 'Select a priority',
        }}
        onSubmit={() => undefined}
      >
        <BasicInformationSection academicYear="2026–2027" />
      </Formik>
    </ThemeProvider>
  );

  expect(screen.getByRole('textbox', { name: /title/i })).toBeRequired();
  expect(screen.getByRole('combobox', { name: /announcement type/i })).toBeRequired();
  expect(screen.getByRole('combobox', { name: /priority/i })).toHaveAccessibleDescription(
    'Select a priority'
  );
  expect(screen.getByRole('textbox', { name: 'Academic year' })).not.toBeRequired();
  expect(screen.getByText('Title is required')).toBeVisible();
  expect(screen.getByText('Select an announcement type')).toBeVisible();
});
