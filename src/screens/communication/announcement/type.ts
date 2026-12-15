import type { Dayjs } from 'dayjs';
import type { ReactNode } from 'react';
import type { PriorityBadgeColor } from 'src/redux/communication/setting/catalogSettingsApi';

import type { IImportanceLevel } from '../settings/ImportanceLevel/type';
import type { IAnnouncementType } from '../settings/AnnouncementType/Components/type';
import type { AnnouncementAutoAudience, AnnouncementAudienceMode } from './audienceSelection';

export interface IAudience {
  kind?: 'student' | 'group';
  name: ReactNode;
  color: string | undefined;
  value: string;
  label: string;
}

export interface AnnouncementAttachment {
  name: string;
  url: string;
  contentType?: string;
  sizeInBytes?: number;
}

export interface AnnouncementChannelFormat {
  channel: number;
  subject?: string | null;
  body?: string | null;
}

export interface ISchoolWiseAnnouncement {
  audienceMode?: AnnouncementAudienceMode | null;
  autoGroup?: AnnouncementAutoAudience | null;
  templateId?: string | null;
  channelFormats?: AnnouncementChannelFormat[];
  attachments?: AnnouncementAttachment[];
  id: string;
  academicYearId?: string | null;
  title: string;
  description: string;
  audience: IAudience[];
  startDate: Dayjs | string | null;
  endDate: Dayjs | string | null;
  createdBy: string;
  createdOn: Dayjs | string | null;
  status: number;
  type: IAnnouncementType[];
  durationUnit?: string;
  duration: string | number;
  attachment: File | null | string[];
  importance_level?: IImportanceLevel;
  priorityId?: string | null;
  priorityBadgeColor?: PriorityBadgeColor | null;
  link: string;
  active?: number;
  notification_preferences: string[];
  isAllowAcknoledgement: boolean;
  viewedBy?: number;
}

/**
 * Interface representing the form values for an announcement
 */
export interface ISchoolWiseAnnouncementFormValues {
  title: string;
  description: string;
  type: IAnnouncementType[];
  audience: IAudience[];
  id?: string;
  importance_level: IImportanceLevel | null;
  priorityId?: string | null;
  priorityBadgeColor?: PriorityBadgeColor | null;
  startDate: Dayjs | null;
  endDate: Dayjs | null;
  duration: number | string;
  durationUnit: string;
  notification_preferences: string[];
  isAllowAcknoledgement: boolean;
  attachment: any; // Using any for file input initially, usually File | null
  status?: string;
}

/**
 * Props interface for the AnnouncementForm component
 */
export interface ISchoolWiseAnnouncementFormProps {
  initialValues: ISchoolWiseAnnouncement | null;
  isEdit?: boolean;
  onClose: (data: any, isSubmit: boolean) => void;
}

export interface ISchoolWiseAnnouncementTableProps {
  data: ISchoolWiseAnnouncement[];
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  setOpen: (value: boolean) => void;
  onEdit: (row: ISchoolWiseAnnouncement) => void;
  handleSwitchChange: (row: ISchoolWiseAnnouncement) => void;
  onRemove: (row: ISchoolWiseAnnouncement) => void;
  onDelete: (row: ISchoolWiseAnnouncement) => void;
  onView: (row: ISchoolWiseAnnouncement) => void;
  onPublish: (row: ISchoolWiseAnnouncement) => void;
}
