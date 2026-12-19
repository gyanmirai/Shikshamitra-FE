export enum AnnouncementStatus {
  Draft,
  Delivered,
  Completed,
  Scheduled,
  Deleted,
  Sending,
  Failed,
}

export const AnnouncementStatusColor = {
  [AnnouncementStatus.Draft]: 'default',
  [AnnouncementStatus.Scheduled]: 'warning',
  [AnnouncementStatus.Delivered]: 'success',
  [AnnouncementStatus.Completed]: 'info',
  [AnnouncementStatus.Deleted]: 'error',
  [AnnouncementStatus.Sending]: 'warning',
  [AnnouncementStatus.Failed]: 'error',
} as const;

export const AnnouncementStatusOptions = [
  { label: 'Draft', value: AnnouncementStatus.Draft },
  { label: 'Scheduled', value: AnnouncementStatus.Scheduled },
  { label: 'Sending', value: AnnouncementStatus.Sending },
  { label: 'Delivered', value: AnnouncementStatus.Delivered },
  { label: 'Completed', value: AnnouncementStatus.Completed },
  { label: 'Failed', value: AnnouncementStatus.Failed },
  { label: 'Deleted', value: AnnouncementStatus.Deleted },
];
