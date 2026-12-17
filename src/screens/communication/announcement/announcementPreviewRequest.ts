import type { ISchoolWiseAnnouncement } from './type';

import { toChannelValue } from 'src/redux/communication/communicationMappers';

export function announcementPreviewRequest(
  {
    audienceMode,
    autoGroup,
    audience,
    notification_preferences,
  }: Pick<
    ISchoolWiseAnnouncement,
    'audienceMode' | 'autoGroup' | 'audience' | 'notification_preferences'
  >,
  academicYearId?: string | null
) {
  if (!academicYearId || !audienceMode) return null;
  return {
    academicYearId,
    audienceMode,
    autoGroup: audienceMode === 'AutoGroup' ? (autoGroup ?? undefined) : undefined,
    groupIds:
      audienceMode === 'CustomGroup'
        ? audience.filter((item) => item.kind === 'group').map((item) => item.value)
        : [],
    channels: notification_preferences.flatMap((label) => {
      const channel = toChannelValue(label);
      return channel === undefined ? [] : [channel];
    }),
  };
}
