import type { AcademicNotificationEvent } from 'src/redux/academic-notifications/types';

import { useFormik } from 'formik';
import { Drawer } from '@mui/material';
import { it, vi, expect, describe } from 'vitest';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from 'src/theme/create-theme';
import { render, screen, within } from '@testing-library/react';
import { defaultSettings } from 'src/components/settings/config-settings';
import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';

import { NotificationTemplateTextField } from './Components/notification-template-text-field';
import { NotificationTemplateFields } from './Components/notification-template-fields';

import type { TemplateFormValues } from './use-notification-template-form';

const event: AcademicNotificationEvent = {
  definition: {
    eventKey: 'Academic.ClassTeacher.Assigned',
    category: 'Class Management',
    sourceType: 'Academic.ClassTeacher',
    linkBuilderKey: 'Academic.ClassTeacher',
    schemaVersion: 1,
    triggerType: 0,
    deliveryProfile: 0,
    recipientSelectors: ['AssignedTeacher'],
    supportedChannels: [CommunicationChannelType.InApp, CommunicationChannelType.Email],
    variables: [
      { key: 'class_name', type: 0, required: true, sensitivity: 0 },
      { key: 'school_name', type: 0, required: true, sensitivity: 0 },
    ],
    materialChangeFields: [],
    allowsQuietHoursBypass: false,
  },
  availability: { isAvailable: true, reasonCode: null },
};

function Form({
  subject = '',
  channel = CommunicationChannelType.InApp,
  readOnly = false,
}: {
  subject?: string;
  channel?: TemplateFormValues['channel'];
  readOnly?: boolean;
}) {
  const form = useFormik<TemplateFormValues>({
    initialValues: {
      templateName: 'Assignment',
      recipientKind: 'AssignedTeacher',
      channel,
      languageCode: 'en',
      subject,
      body: '',
    },
    validate: channel === CommunicationChannelType.Email
      ? ({ body }) => (body ? {} : { body: 'Enter a message.' })
      : undefined,
    onSubmit: () => {},
  });
  return <NotificationTemplateFields event={event} form={form} locked={false}
    disabled={false} readOnly={readOnly} scopeLabel="School" />;
}

function SubjectFieldWithHiddenPicker() {
  const form = useFormik({ initialValues: { subject: '' }, onSubmit: () => {} });
  return <NotificationTemplateTextField input={form.getFieldProps('subject')} disabled={false}
    variables={event.definition.variables} helperText="Type @ to search and insert a subject variable."
    showVariablePicker={false} onValue={(value) => form.setFieldValue('subject', value)} />;
}

describe('Academic notification template fields', () => {
  it('groups the form and exposes required delivery choices', () => {
    render(<Form />);
    expect(screen.getByRole('heading', { name: 'Template Details' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Message Content' })).toBeVisible();
    expect(screen.getByRole('combobox', { name: /recipient/i })).toBeRequired();
    expect(screen.getByRole('combobox', { name: /delivery channel/i })).toBeRequired();
    expect(screen.getByRole('textbox', { name: 'Subject' })).not.toBeRequired();
  });

  it('associates the required email message with its inline error after blur', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider theme={createTheme(defaultSettings)}>
        <Form channel={CommunicationChannelType.Email} />
      </ThemeProvider>
    );
    const message = await screen.findByRole('textbox', { name: 'Message' });
    expect(message).toBeRequired();
    expect(message).not.toHaveAccessibleDescription();
    await user.click(message);
    await user.click(screen.getByRole('textbox', { name: 'Subject' }));
    expect(message).toHaveAccessibleDescription('Enter a message.');
    expect(message).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows saved values without presenting editable controls', () => {
    render(<Form subject="Assignment notice" readOnly />);
    expect(screen.getByText('Assignment notice')).toBeVisible();
    expect(screen.getByText('Assignment', { exact: true })).toBeVisible();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  });
});

describe('Academic notification template variable suggestions', () => {
  it('keeps @ suggestions working when the separate variable picker is hidden', async () => {
    const user = userEvent.setup();
    render(<SubjectFieldWithHiddenPicker />);

    const subject = screen.getByRole<HTMLInputElement>('textbox', { name: 'Subject' });
    expect(screen.getByText('Type @ to search and insert a subject variable.')).toBeVisible();
    expect(screen.queryByRole('combobox', { name: 'Insert subject variable' })).not.toBeInTheDocument();

    await user.type(subject, '@school');
    const list = screen.getByRole('listbox', { name: /subject variables/i });
    expect(within(list).getAllByRole('option')).toHaveLength(1);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(subject).toHaveValue('{{school_name}}');
  });

  it('lists event variables and replaces a filtered subject query at the caret', async () => {
    const user = userEvent.setup();
    render(<Form subject="Hello !" />);
    const subject = screen.getByRole<HTMLInputElement>('textbox', { name: 'Subject' });
    await user.click(subject);
    subject.setSelectionRange(6, 6);
    await user.keyboard('@');
    const list = screen.getByRole('listbox', { name: /subject variables/i });
    expect(within(list).getAllByRole('option')).toHaveLength(2);
    await user.keyboard('{ArrowDown}');
    expect(within(list).getByRole('option', { selected: true })).toHaveTextContent('school name');

    await user.keyboard('school_n');
    expect(within(list).getAllByRole('option')).toHaveLength(1);
    await user.keyboard('{Enter}');
    expect(subject).toHaveValue('Hello {{school_name}}!');
    expect(subject).toHaveFocus();
    expect(subject.selectionStart).toBe(21);
  });

  it('dismisses message suggestions with Escape and then inserts a clicked variable', async () => {
    const user = userEvent.setup();
    const closeDrawer = vi.fn();
    render(<Drawer open onClose={closeDrawer} slotProps={{ paper: { role: 'dialog' } }}><Form /></Drawer>);
    const message = screen.getByRole('textbox', { name: 'Message' });
    await user.type(message, 'Welcome @');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(message).toHaveValue('Welcome @');
    expect(closeDrawer).not.toHaveBeenCalled();

    await user.keyboard('class');
    await user.click(screen.getByRole('option', { name: /class name/i }));
    await user.keyboard('!');
    expect(message).toHaveValue('Welcome {{class_name}}!');
  });

  it('leaves an ordinary email address as literal message text', async () => {
    const user = userEvent.setup();
    render(<Form />);
    const message = screen.getByRole('textbox', { name: 'Message' });
    await user.type(message, 'Contact class@school.example');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(message).toHaveValue('Contact class@school.example');
  });
});
