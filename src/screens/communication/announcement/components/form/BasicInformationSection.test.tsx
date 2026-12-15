import { Formik } from 'formik';
import { it, vi, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material/styles';

import BasicInformationSection from './BasicInformationSection';
import { getSchoolWiseAnnouncementInitialValues } from '../getSchoolInitialValues';

vi.mock('src/redux/communication/setting/catalogSettingsApi', () => ({
  useGetCommunicationPriorityOptionsQuery: () => ({
    currentData: [{ id: 'priority-default', name: 'Normal', isDefault: true, badgeColor: 'blue' }],
  }),
}));
vi.mock('src/redux/communication/setting/announcementTypeSetting', () => ({
  useGetAnnouncementTypeOptionsQuery: () => ({
    currentData: {
      items: [
        { id: 'type-default', announcementType: 'General', color: '#607D8B', isDefault: true },
      ],
    },
  }),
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
              {[values.type[0]?.id, values.priorityId, dirty ? 'dirty' : 'pristine'].join(':')}
            </output>
          </>
        )}
      </Formik>
    </ThemeProvider>
  );
  expect(screen.getByRole('textbox', { name: 'Academic year' })).toHaveAttribute('readonly');
  expect(screen.queryByRole('combobox', { name: 'Audience' })).not.toBeInTheDocument();
  expect(await screen.findByText('type-default:priority-default:pristine')).toBeInTheDocument();
});
