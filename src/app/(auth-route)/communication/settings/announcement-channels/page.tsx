import { redirect } from 'next/navigation';
import { communicationPaths } from 'src/constants/comminication-menu';

export default function LegacyAnnouncementChannelsPage() {
  redirect(communicationPaths.settings.notificationChannels);
}
