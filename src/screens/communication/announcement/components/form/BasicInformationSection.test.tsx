import type { ReactNode } from 'react';
import type { RootState } from 'src/redux/store';

import { Formik } from 'formik';
import { it, vi, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createTheme, ThemeProvider } from '@mui/material/styles';

import BasicInformationSection from './BasicInformationSection';
import { getSchoolWiseAnnouncementInitialValues } from '../getSchoolInitialValues';

vi.mock('react-redux', () => ({
  useSelector: (select: (state: Pick<RootState, 'globalState'>) => unknown) =>
    select({ globalState: { currentYear: { id: 'year' } } as RootState['globalState'] }),
}));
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
vi.mock('src/redux/communication/academic-audience-api', () => ({
  useGetCommunicationGroupAudienceQuery: () => ({}),
  useGetCommunicationStudentAudienceQuery: () => ({}),
}));
vi.mock('src/components/editor', () => ({ Editor: () => null }));
vi.mock('src/components/custom-upload', () => ({ default: () => null }));
vi.mock('src/screens/hr/employee/employee-form-fields/InformationFields', () => ({
  SectionCard: ({ children }: { children: ReactNode }) => <div>{children}</div>,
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
            <BasicInformationSection />
            <output>
              {[values.type[0]?.id, values.priorityId, dirty ? 'dirty' : 'pristine'].join(':')}
            </output>
          </>
        )}
      </Formik>
    </ThemeProvider>
  );
  expect(await screen.findByText('type-default:priority-default:pristine')).toBeInTheDocument();
});
