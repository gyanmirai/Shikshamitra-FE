export enum AnnouncementStatus {
  Draft,
  Delivered,
  Completed,
  Scheduled,
  Deleted,
}

export const AnnouncementStatusColor = {
  [AnnouncementStatus.Draft]: 'default',
  [AnnouncementStatus.Scheduled]: 'warning',
  [AnnouncementStatus.Delivered]: 'success',
  [AnnouncementStatus.Completed]: 'info',
  [AnnouncementStatus.Deleted]: 'error',
} as const;

export const AnnouncementStatusOptions = [
  { label: 'Draft', value: AnnouncementStatus.Draft },
  { label: 'Scheduled', value: AnnouncementStatus.Scheduled },
  { label: 'Delivered', value: AnnouncementStatus.Delivered },
  { label: 'Completed', value: AnnouncementStatus.Completed },
  { label: 'Deleted', value: AnnouncementStatus.Deleted },
];
