import { Formik } from 'formik';
import { vi, it, expect, describe } from 'vitest';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';

import ChannelFormats from './ChannelFormats';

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
        <ChannelFormats />
      </Formik>
    </ThemeProvider>
  );

describe('inline announcement formats', () => {
  it('previews the document link when the In-App template includes the Document field', async () => {
    renderFormats(['In-App', 'Email']);
    const body = await screen.findByRole('textbox', { name: 'Message body' });
    const preview = within(screen.getByRole('region', { name: 'Recipient preview' }));
    expect(screen.queryByRole('group', { name: 'Attachments' })).not.toBeInTheDocument();
    expect(preview.queryByText('View documents')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Document' }));
    expect(within(body).getByText('Document')).toBeVisible();
    expect(await preview.findByText('View documents')).toBeVisible();

    fireEvent.click(screen.getByRole('tab', { name: 'Email' }));
    expect(screen.queryByRole('button', { name: 'Document' })).not.toBeInTheDocument();
    expect(preview.queryByText('View documents')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'In-App' }));
    expect(await preview.findByText('View documents')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to default' }));
    expect(preview.queryByText('View documents')).not.toBeInTheDocument();
  });

  it('renders only the selected channels', () => {
    renderFormats(['In-App', 'Email']);
    expect(within(screen.getByRole('tablist')).getAllByRole('tab')).toHaveLength(2);
    expect(screen.getByRole('tab', { name: 'Email' })).toBeVisible();
    expect(screen.queryByRole('tab', { name: 'SMS' })).toBeNull();
  });

  it('keeps independent layouts, inserts a labeled field and resets a customization', async () => {
    renderFormats(['In-App', 'Email']);
    const body = () => screen.getByRole('textbox', { name: 'Message body' });
    const preview = within(screen.getByRole('region', { name: 'Recipient preview' }));
    await screen.findByRole('textbox', { name: 'Message body' });
    fireEvent.click(screen.getByRole('button', { name: 'Recipient name' }));
    expect(await within(body()).findByText('Recipient name')).toBeVisible();
    expect(await preview.findByText(/Bring your water bottle\.\s+Aarav Shah/)).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Email' }));
    expect(await screen.findByRole('textbox', { name: 'Email subject' })).toBeVisible();
    expect(body()).toHaveTextContent(/Hello Recipient name/);
    fireEvent.click(screen.getByRole('tab', { name: 'In-App' }));
    expect(await screen.findByRole('textbox', { name: 'Notification title' })).toBeVisible();
    expect(body()).toHaveTextContent('Recipient name');
    fireEvent.click(screen.getByRole('button', { name: 'Reset to default' }));
    expect(body()).toHaveTextContent('Announcement message');
    expect(body()).not.toHaveTextContent('Recipient name');
  });

  it('updates the recipient preview immediately after a format change', async () => {
    renderFormats(['Email']);
    expect(screen.getByText(/Bring your water bottle/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Check formats' })).not.toBeInTheDocument();
    expect(screen.queryByText(/\[Time pending\]/)).not.toBeInTheDocument();
    await screen.findByRole('textbox', { name: 'Message body' });
    fireEvent.click(screen.getByRole('button', { name: 'Due time' }));
    expect(screen.getByText(/\[Time pending\]/)).toBeVisible();
  });

  it('uses the chosen sample recipient', async () => {
    renderFormats(['Email']);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Sample recipient/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Diya Patel' }));
    expect(screen.getByText(/Hello Diya Patel/)).toBeVisible();
  });

  it('explains the approved WhatsApp layout', () => {
    renderFormats(['WhatsApp']);
    expect(screen.getByText(/approved provider layout/)).toBeVisible();
    expect(screen.queryByRole('textbox', { name: 'Message body' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: /Sample recipient/ })).toBeNull();
  });
});
