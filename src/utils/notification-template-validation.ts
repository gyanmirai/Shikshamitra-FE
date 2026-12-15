import { CommunicationChannelType } from 'src/redux/communication/communicationTypes';

export type NotificationTemplateTextField = 'subject' | 'body';

const limits = {
  [CommunicationChannelType.WhatsApp]: { subject: 60, body: 1024 },
  [CommunicationChannelType.Email]: { subject: 256, body: 65536 },
  [CommunicationChannelType.InApp]: { subject: 256, body: 4000 },
  [CommunicationChannelType.WebPush]: { subject: 80, body: 240 },
};

export function notificationTemplateContentError(
  value: string,
  field: NotificationTemplateTextField,
  channel: keyof typeof limits
) {
  if (field === 'body' && !value.trim()) return 'Enter a message.';
  if (field === 'subject' && Array.from(value).some((character) => {
    const code = character.charCodeAt(0);
    return code < 32 || (code >= 127 && code <= 159);
  })) return 'Use one line for the subject.';

  const limit = limits[channel][field];
  return value.length > limit ? `Use ${limit} characters or fewer.` : undefined;
}
