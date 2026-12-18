import { CommunicationImportanceLevel } from 'src/redux/communication/communicationTypes';

export const announcementPriorityOptions = [
  {
    value: CommunicationImportanceLevel.Normal,
    label: 'Normal',
    color: 'default',
    badgeColor: 'neutral',
    optionColor: 'grey.500',
  },
  {
    value: CommunicationImportanceLevel.Urgent,
    label: 'Urgent',
    color: 'warning',
    badgeColor: 'amber',
    optionColor: 'warning.main',
  },
  {
    value: CommunicationImportanceLevel.Critical,
    label: 'Critical',
    color: 'error',
    badgeColor: 'red',
    optionColor: 'error.main',
  },
] as const;
