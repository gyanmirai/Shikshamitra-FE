import dayjs from 'dayjs';
import { importanceValue } from 'src/redux/communication/communicationMappers';

import { clearDisabledAutoAudienceScope } from '../audienceSelection';

import type { ISchoolWiseAnnouncement } from '../type';

export const getSchoolWiseAnnouncementInitialValues = (
  initialValues: ISchoolWiseAnnouncement | null
): ISchoolWiseAnnouncement => ({
  id: initialValues?.id || '',
  title: initialValues?.title || '',
  description: initialValues?.description || '',
  audience: initialValues?.audience || [],
  audienceMode: initialValues?.audienceMode ?? null,
  autoGroup: initialValues?.autoGroup
    ? clearDisabledAutoAudienceScope(initialValues.autoGroup)
    : null,
  templateId: initialValues?.templateId ?? null,
  channelFormats: initialValues?.channelFormats ?? [],
  attachments: initialValues?.attachments ?? [],
  academicYearId: initialValues?.academicYearId ?? null,
  startDate: initialValues?.startDate ? dayjs(initialValues.startDate) : null,
  endDate: initialValues?.endDate ? dayjs(initialValues.endDate) : null,
  createdBy: initialValues?.createdBy || '',
  status: initialValues?.status ?? 0,
  durationUnit: initialValues?.durationUnit ?? '',
  duration: initialValues?.duration ?? 0,
  type: initialValues?.type || [],
  attachment:
    initialValues?.attachment ?? initialValues?.attachments?.map(({ url }) => url) ?? null,
  importance_level: initialValues?.importance_level,
  priority: initialValues?.priority ?? importanceValue(initialValues?.importance_level),
  priorityId: initialValues?.priorityId ?? null,
  priorityBadgeColor: initialValues?.priorityBadgeColor ?? null,
  link: initialValues?.link || '',
  active: initialValues?.active ?? 1,
  notification_preferences: initialValues?.notification_preferences || [],
  isAllowAcknoledgement: initialValues?.isAllowAcknoledgement ?? false,
  viewedBy: initialValues?.viewedBy ?? 0,
  createdOn: null,
});
