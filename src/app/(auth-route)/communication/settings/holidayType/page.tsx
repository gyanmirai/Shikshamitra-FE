import { redirect } from 'next/navigation';

import { communicationPaths } from 'src/constants/comminication-menu';

export default function Page() {
  redirect(communicationPaths.settings.meetingType);
}
