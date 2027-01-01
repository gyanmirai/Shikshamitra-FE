import { Formik } from 'formik';
import { it, vi, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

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
      { id: '1', label: 'SMS' },
      { id: '2', label: 'Email' },
    ],
  });
  render(renderChannels());

  expect(screen.getByRole('checkbox', { name: 'WhatsApp' })).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Email' })).toBeInTheDocument();
  expect(screen.queryByRole('checkbox', { name: 'SMS' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('checkbox', { name: 'Require acknowledgement' })
  ).not.toBeInTheDocument();
  expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  expect(screen.getByText('Channel Format')).toBeVisible();
});

it('keeps a legacy SMS choice removable without offering it again', async () => {
  query.mockReturnValue({
    currentData: [
      { id: '2', label: 'Email' },
      { id: '1', label: 'SMS' },
    ],
  });
  render(
    <Formik
      initialValues={{
        ...getSchoolWiseAnnouncementInitialValues(null),
        notification_preferences: ['SMS', 'Email'],
      }}
      onSubmit={() => undefined}
    >
      <DeliveryChannelsSection academicYearId="year-id" />
    </Formik>
  );
  const sms = screen.getByRole('checkbox', { name: 'SMS (unavailable — remove to schedule)' });
  expect(sms).toBeChecked();
  fireEvent.click(sms);
  expect(screen.queryByRole('checkbox', { name: /SMS/ })).not.toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Email' })).toBeChecked();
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

it('keeps the email reach count and places the audience action in the heading without an informational alert', () => {
  query.mockReturnValue({ currentData: [{ id: '2', label: 'Email' }] });
  render(
    <Formik initialValues={getSchoolWiseAnnouncementInitialValues(null)} onSubmit={() => undefined}>
      <DeliveryChannelsSection
        academicYearId="year-id"
        canPreview
        onPreview={vi.fn()}
        preview={{
          totalRecipients: 25,
          unreachableRecipients: 0,
          channels: [{ label: 'Email', reachable: 25 }],
          issues: [],
          canSchedule: true,
          email: { reachable: 25, missingEmail: 0 },
        }}
      />
    </Formik>
  );
  expect(screen.getByRole('checkbox', { name: 'Email (25 reachable)' })).toBeInTheDocument();
  expect(screen.getByText('Email (25 reachable)')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Preview audience' })).toBeEnabled();
  expect(screen.getByText('25 recipients · 0 unreachable')).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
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
