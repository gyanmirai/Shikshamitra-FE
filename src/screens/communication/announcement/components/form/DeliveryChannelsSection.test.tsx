import { Formik } from 'formik';
import { it, vi, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import DeliveryChannelsSection from './DeliveryChannelsSection';
import { getSchoolWiseAnnouncementInitialValues } from '../getSchoolInitialValues';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock('src/redux/communication/setting/notificationChannelSettingsApi', () => ({
  useGetNotificationChannelOptionsQuery: query,
}));
vi.mock('./ChannelFormats', () => ({ default: () => <div>Channel Format</div> }));

const renderChannels = () => (
  <Formik initialValues={getSchoolWiseAnnouncementInitialValues(null)} onSubmit={() => undefined}>
    <DeliveryChannelsSection academicYearId="year-id" />
  </Formik>
);

it('offers the shared notification channels when composing an announcement', () => {
  query.mockReturnValue({
    currentData: [
      { id: '0', label: 'WhatsApp' },
      { id: '2', label: 'Email' },
    ],
  });
  render(renderChannels());

  expect(screen.getByRole('checkbox', { name: 'WhatsApp' })).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Email' })).toBeInTheDocument();
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  expect(screen.getByText('Channel Format')).toBeVisible();
});

it('shows how many selected recipients can receive email and how many have no address', () => {
  query.mockReturnValue({ currentData: [{ id: '2', label: 'Email' }] });
  render(
    <Formik
      initialValues={{
        ...getSchoolWiseAnnouncementInitialValues(null),
        notification_preferences: ['Email'],
      }}
      onSubmit={() => undefined}
    >
      <DeliveryChannelsSection
        academicYearId="year-id"
        preview={{
          totalRecipients: 5,
          unreachableRecipients: 2,
          channels: [{ label: 'Email', reachable: 3 }],
          issues: [],
          canSchedule: true,
          email: { reachable: 3, missingEmail: 2 },
        }}
      />
    </Formik>
  );

  expect(screen.getByRole('alert')).toHaveTextContent(
    'Email can reach 3 recipients. 2 selected recipients have no usable email address.'
  );
});

it('shows skeletons while the channels are loading and the empty message after the request settles', () => {
  query.mockReturnValue({ isFetching: true, currentData: [] });
  const view = render(renderChannels());

  expect(screen.getByRole('status', { name: 'Loading delivery channels' })).toHaveAttribute(
    'aria-busy',
    'true'
  );
  expect(screen.queryByText('No delivery channels are configured.')).not.toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

  query.mockReturnValue({ isFetching: false, currentData: [] });
  view.rerender(renderChannels());
  expect(
    screen.queryByRole('status', { name: 'Loading delivery channels' })
  ).not.toBeInTheDocument();
  expect(screen.getByText('No delivery channels are configured.')).toBeVisible();
});
