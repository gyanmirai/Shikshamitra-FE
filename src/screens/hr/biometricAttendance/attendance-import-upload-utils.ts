export const attendanceImportAccept = '.csv,.xlsx';
const SUPPORTED_ATTENDANCE_IMPORT_EXTENSIONS = new Set(['csv', 'xlsx']);
const SUPPORTED_ATTENDANCE_IMPORT_MIME_TYPES = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

export const getAttendanceImportFileExtension = (fileName?: string | null) => {
  const normalized = (fileName || '').trim().toLowerCase();
  const extension = normalized.split('.').pop();
  return extension && extension !== normalized ? extension : '';
};

export const isSupportedAttendanceImportFile = (file: Pick<File, 'name' | 'type'>) => {
  const extension = getAttendanceImportFileExtension(file.name);
  const mimeType = (file.type || '').trim().toLowerCase();

  return (
    SUPPORTED_ATTENDANCE_IMPORT_EXTENSIONS.has(extension) &&
    (mimeType === '' || SUPPORTED_ATTENDANCE_IMPORT_MIME_TYPES.has(mimeType))
  );
};
