import { Formik } from 'formik';
import { vi, it, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';

import ChannelFormats from './ChannelFormats';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));

vi.mock('src/redux/communication/announcement/schoolWiseAnnouncement', () => ({
  usePreviewAnnouncementFormatsMutation: () => [request, { isLoading: false }],
}));

vi.mock('react-redux', () => ({
  useSelector: (select: (state: { confirmPopup: { isChanges: boolean } }) => unknown) =>
    select({ confirmPopup: { isChanges: false } }),
  useDispatch: () => vi.fn(),
}));

const renderFormats = (channels: string[]) =>
  render(
    <ThemeProvider theme={createTheme(defaultSettings)}>
      <Formik
        onSubmit={vi.fn()}
        initialValues={{
          title: 'Sports day',
          description: '<p>Bring your water bottle.</p>',
          notification_preferences: channels,
          link: '',
          startDate: null,
          endDate: null,
          channelFormats: [],
        }}
      >
        <ChannelFormats academicYearId="school-year" />
      </Formik>
    </ThemeProvider>
  );

describe('inline announcement formats', () => {
  it('renders only the selected channels', () => {
    renderFormats(['In-App', 'Email']);
    expect(within(screen.getByRole('tablist')).getAllByRole('tab')).toHaveLength(2);
    expect(screen.getByRole('tab', { name: 'Email' })).toBeVisible();
    expect(screen.queryByRole('tab', { name: 'SMS' })).toBeNull();
  });

  it('keeps independent layouts and can reset a customization', () => {
    renderFormats(['In-App', 'Email']);
    fireEvent.click(screen.getByRole('button', { name: 'Edit format' }));
    fireEvent.change(screen.getByLabelText('Body format'), {
      target: { value: 'Hello {{message}}' },
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Email' }));
    expect(screen.getByLabelText('Subject format')).toHaveValue('{{title}}');
    expect(screen.getByLabelText('Body format')).toHaveValue(
      'Hello {{recipient_name}},\n\n{{message}}\n\n{{action_link}}'
    );
    fireEvent.click(screen.getByRole('tab', { name: 'In-App' }));
    expect(screen.getByLabelText('Body format')).toHaveValue('Hello {{message}}');
    fireEvent.click(screen.getByRole('button', { name: 'Reset to default' }));
    expect(screen.getByLabelText('Body format')).toHaveValue('{{message}}\n{{action_link}}');
  });

  it('uses the server preview and invalidates it after a format change', async () => {
    request.mockReturnValue({
      unwrap: async () => [
        { channel: 'Email', subject: 'Sports day', body: 'Hello Aarav Shah', errors: [] },
      ],
    });
    renderFormats(['Email']);
    fireEvent.click(screen.getByRole('button', { name: 'Preview formats' }));
    expect(await screen.findByText('Hello Aarav Shah')).toBeVisible();
    expect(request).toHaveBeenCalledWith(
      expect.objectContaining({
        academicYearId: 'school-year',
        message: '<p>Bring your water bottle.</p>',
      })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit format' }));
    fireEvent.change(screen.getByLabelText('Body format'), { target: { value: '{{message}}' } });
    expect(screen.queryByText('Hello Aarav Shah')).toBeNull();
  });

  it('explains the approved WhatsApp layout', () => {
    renderFormats(['WhatsApp']);
    expect(screen.getByText(/approved provider layout/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Edit format' })).toBeNull();
  });
});
