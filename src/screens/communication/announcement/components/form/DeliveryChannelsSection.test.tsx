import { Formik } from 'formik';
import { it, vi, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import DeliveryChannelsSection from './DeliveryChannelsSection';
import { getSchoolWiseAnnouncementInitialValues } from '../getSchoolInitialValues';

vi.mock('src/redux/communication/setting/notificationChannelSettingsApi', () => ({
  useGetNotificationChannelOptionsQuery: () => ({
    currentData: [
      { id: '0', label: 'WhatsApp' },
      { id: '2', label: 'Email' },
    ],
  }),
}));

it('offers the shared notification channels when composing an announcement', () => {
  render(
    <Formik initialValues={getSchoolWiseAnnouncementInitialValues(null)} onSubmit={() => undefined}>
      <DeliveryChannelsSection academicYearId="year-id" />
    </Formik>
  );

  expect(screen.getByRole('checkbox', { name: 'WhatsApp' })).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Email' })).toBeInTheDocument();
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
});
