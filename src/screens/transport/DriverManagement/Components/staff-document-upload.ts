import type { StaffDocumentRequirement } from 'src/redux/transport/vehicle-management/driver-conductor-api';

import * as yup from 'yup';

export function getStaffDocumentExtensions(requirement: StaffDocumentRequirement) {
  return requirement.allowedExtensions.map((value) => value.toLowerCase().replace(/^\.?/, '.'));
}

export function getStaffDocumentFileError(file: File, requirement: StaffDocumentRequirement) {
  const extensions = getStaffDocumentExtensions(requirement);
  const maxSizeMb = requirement.maxFileSizeBytes / (1024 * 1024);
  const schema = yup
    .mixed<File>()
    .required('Select a file.')
    .test('file-type', `Choose a ${extensions.join(', ')} file.`, (value) =>
      extensions.some((extension) => value.name.toLowerCase().endsWith(extension))
    )
    .test('file-empty', 'Choose a file that is not empty.', (value) => value.size > 0)
    .test(
      'file-size',
      `Choose a file up to ${maxSizeMb} MB.`,
      (value) => value.size <= requirement.maxFileSizeBytes
    );

  try {
    schema.validateSync(file);
    return undefined;
  } catch (error) {
    if (error instanceof yup.ValidationError) return error.message;
    throw error;
  }
}
