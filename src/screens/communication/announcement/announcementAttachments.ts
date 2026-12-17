import type { ISchoolWiseAnnouncement } from './type';

const supportedExtensions = /\.(pdf|png|jpe?g|docx|xlsx|pptx)$/i;
export const announcementAttachmentAccept = '.pdf,.png,.jpg,.jpeg,.docx,.xlsx,.pptx';
export const announcementAttachmentMaxSizeMb = 5;

export function selectedAnnouncementAttachments(attachment?: ISchoolWiseAnnouncement['attachment']) {
  return Array.isArray(attachment) ? attachment : attachment ? [attachment] : [];
}

export function validateAnnouncementAttachment(file: File) {
  if (!file.size) return 'Choose a non-empty file.';
  if (file.size > announcementAttachmentMaxSizeMb * 1024 * 1024) {
    return `Choose a file up to ${announcementAttachmentMaxSizeMb} MB.`;
  }
  if (!supportedExtensions.test(file.name)) return 'Choose a PDF, PNG, JPG, DOCX, XLSX or PPTX file.';
  return undefined;
}
