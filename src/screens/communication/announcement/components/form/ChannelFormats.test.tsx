import { Formik } from 'formik';
import { vi, it, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { defaultSettings } from 'src/components/settings/config-settings';
import { render, screen, within, fireEvent } from '@testing-library/react';

import ChannelFormats, { ChannelFormatPanel } from './ChannelFormats';

vi.mock('react-redux', () => ({
  useSelector: (select: (state: { confirmPopup: { isChanges: boolean } }) => unknown) =>
    select({ confirmPopup: { isChanges: false } }),
  useDispatch: () => vi.fn(),
}));

const renderFormats = (channels: string[], attachments: File[] = []) =>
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
          attachment: attachments,
        }}
      >
        <ChannelFormats />
      </Formik>
    </ThemeProvider>
  );

async function typeFieldMention(textbox: HTMLElement, search: string) {
  const user = userEvent.setup();
  textbox.focus();
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(textbox.lastElementChild ?? textbox);
  range.collapse(false);
  selection?.removeAllRanges();
  selection?.addRange(range);
  await user.keyboard('{Enter}@');
  const searchbox = await screen.findByRole('textbox', { name: 'Search announcement fields' });
  await user.type(searchbox, search);
  return user;
}

describe('inline announcement formats', () => {
  it.each(['In-App', 'Email'])(
    'offers Student class in the %s schedule format',
    async (channel) => {
      const onFormatChange = vi.fn();
      render(
        <ThemeProvider theme={createTheme(defaultSettings)}>
          <ChannelFormatPanel
            schedule
            channels={[channel]}
            formats={[]}
            title="Parent meeting"
            description="<p>Attend the meeting.</p>"
            link=""
            startDate={null}
            endDate={null}
            onFormatChange={onFormatChange}
          />
        </ThemeProvider>
      );

      const body = await screen.findByRole('textbox', { name: 'Message body' });
      const user = await typeFieldMention(body, 'class');
      await user.click(await screen.findByRole('option', { name: /Student class/ }));
      expect(within(body).getByText('Student class')).toBeVisible();
      expect(onFormatChange).toHaveBeenLastCalledWith(expect.any(Number), {
        body: expect.stringContaining('{{student_class}}'),
      });
    }
  );

  it.each([
    ['schedule msg', 'Schedule message', 'message'],
    ['schedule_msg', 'Schedule message', 'message'],
    ['acti', 'Action link', 'action_link'],
  ])('finds %s in the in-person schedule format', async (search, label, field) => {
    const onFormatChange = vi.fn();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <ChannelFormatPanel
          schedule
          channels={['In-App']}
          formats={[{ channel: 3, body: 'Please attend.' }]}
          title="Parent meeting"
          description="<p>Attend the meeting.</p>"
          link=""
          startDate={null}
          endDate={null}
          onFormatChange={onFormatChange}
        />
      </ThemeProvider>
    );
    const body = await screen.findByRole('textbox', { name: 'Message body' });
    const user = await typeFieldMention(body, search);
    await user.click(await screen.findByRole('option', { name: new RegExp(label) }));
    expect(within(body).getByText(label)).toBeVisible();
    expect(onFormatChange).toHaveBeenLastCalledWith(3, {
      body: expect.stringContaining(`{{${field}}}`),
    });
  });

  it('previews the document link when the In-App template includes the Document field', async () => {
    renderFormats(['In-App', 'Email']);
    const body = await screen.findByRole('textbox', { name: 'Message body' });
    const preview = within(screen.getByRole('region', { name: 'Recipient preview' }));
    expect(screen.queryByRole('group', { name: 'Attachments' })).not.toBeInTheDocument();
    expect(preview.queryByText('View documents')).not.toBeInTheDocument();

    const user = await typeFieldMention(body, 'document');
    await user.click(await screen.findByRole('option', { name: /Document/ }));
    expect(within(body).getByText('Document')).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Opened view' }));
    expect(await preview.findByText('View documents')).toBeVisible();

    fireEvent.click(screen.getByRole('tab', { name: 'Email' }));
    expect(screen.queryByRole('option', { name: /Document/ })).not.toBeInTheDocument();
    expect(preview.queryByText('View documents')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'In-App' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Opened view' }));
    expect(await preview.findByText('View documents')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to default' }));
    expect(preview.queryByText('View documents')).not.toBeInTheDocument();
  });

  it('offers Document in email and previews the selected announcement files', async () => {
    renderFormats(
      ['In-App', 'Email'],
      [new File(['PDF'], 'Circular.pdf', { type: 'application/pdf' })]
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Email' }));
    const body = await screen.findByRole('textbox', { name: 'Message body' });
    const user = await typeFieldMention(body, 'document');
    await user.click(await screen.findByRole('option', { name: /Document/ }));
    expect(within(body).getByText('Document')).toBeVisible();
    const preview = within(screen.getByRole('region', { name: 'Recipient preview' }));
    expect(await preview.findByText(/See attached documents\./)).toBeVisible();
    expect(preview.getByText('Circular.pdf')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Reset to default' }));
    expect(preview.queryByText('Circular.pdf')).not.toBeInTheDocument();
  });

  it('renders only the selected channels', () => {
    renderFormats(['In-App', 'Email']);
    expect(
      within(screen.getByRole('tablist', { name: 'Channel formats' })).getAllByRole('tab')
    ).toHaveLength(2);
    expect(screen.getByRole('tab', { name: 'Email' })).toBeVisible();
    expect(screen.queryByRole('tab', { name: 'SMS' })).toBeNull();
  });

  it('searches for student fields and renders their values for the selected sample', async () => {
    renderFormats(['In-App']);
    const body = await screen.findByRole('textbox', { name: 'Message body' });
    const user = await typeFieldMention(body, 'roll');
    expect(screen.getByRole('textbox', { name: 'Search announcement fields' })).toBeVisible();
    await user.click(await screen.findByRole('option', { name: /Student roll number/ }));
    expect(within(body).getByText('Student roll number')).toBeVisible();
    const preview = within(screen.getByRole('region', { name: 'Recipient preview' }));
    expect(await preview.findByText(/Bring your water bottle\.\s+12/)).toBeVisible();
  });

  it('keeps independent layouts, inserts a labeled field and resets a customization', async () => {
    renderFormats(['In-App', 'Email']);
    const body = () => screen.getByRole('textbox', { name: 'Message body' });
    const preview = within(screen.getByRole('region', { name: 'Recipient preview' }));
    await screen.findByRole('textbox', { name: 'Message body' });
    const user = await typeFieldMention(body(), 'recipient');
    await user.click(await screen.findByRole('option', { name: /Recipient name/ }));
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
    expect(screen.getByText(/Bring your water bottle/)).not.toHaveTextContent('[Time pending]');
    await screen.findByRole('textbox', { name: 'Message body' });
    const user = await typeFieldMention(
      screen.getByRole('textbox', { name: 'Message body' }),
      'due'
    );
    await user.click(await screen.findByRole('option', { name: /Due time/ }));
    expect(screen.getByText(/Bring your water bottle/)).toHaveTextContent('[Time pending]');
  });

  it('uses the chosen sample recipient', async () => {
    renderFormats(['Email']);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Sample recipient/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Diya Patel · Student' }));
    expect(screen.getByText(/Hello Diya Patel/)).toBeVisible();
  });

  it('explains the approved WhatsApp layout', () => {
    renderFormats(['WhatsApp']);
    expect(screen.getByText(/approved provider layout/)).toBeVisible();
    expect(screen.queryByRole('textbox', { name: 'Message body' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: /Sample recipient/ })).toBeNull();
  });
});
