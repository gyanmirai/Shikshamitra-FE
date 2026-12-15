import { parseApiProblemDetail } from 'src/utils/api-problem-details';

const fieldErrors = {
  'CommunicationSettings:DuplicateName': {
    field: 'name',
    message: 'An active or archived entry already uses this name.',
  },
  'CommunicationSettings:InvalidName': {
    field: 'name',
    message: 'Use 3 to 80 letters, numbers, or spaces and start with a letter.',
  },
  'CommunicationSettings:InvalidDescription': {
    field: 'description',
    message: 'Use 500 characters or fewer.',
  },
  'CommunicationSettings:InvalidBadgeColor': {
    field: 'badgeColor',
    message: 'Select a supported badge color.',
  },
} as const;

const lifecycleMessages: Record<string, string> = {
  'CommunicationSettings:ReplacementRequired': 'Choose an active replacement default first.',
  'CommunicationSettings:InvalidArchiveReason':
    'Use 500 characters or fewer for the archive reason.',
  'CommunicationSettings:InUse': 'This entry has been used and can only be archived.',
  'CommunicationSettings:Archived':
    'This entry is archived. Refresh the page to see its current status.',
};

export function getCommunicationSettingError(error: unknown, fallback: string) {
  const { detail, errorCode } = parseApiProblemDetail(error);
  const fieldError = fieldErrors[errorCode as keyof typeof fieldErrors];
  return {
    field: fieldError?.field,
    message: fieldError?.message || lifecycleMessages[errorCode ?? ''] || detail || fallback,
  };
}
