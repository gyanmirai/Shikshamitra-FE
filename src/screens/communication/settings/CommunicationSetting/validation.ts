import * as Yup from 'yup';
import { capitalizeWords } from 'src/utils/input-format';
import { financeNameSchema, sanitizeFinanceName } from 'src/utils/finance-name';
import { priorityBadgeColors } from 'src/utils/communication-priority-colors';

export const SETTING_NAME_MAX_LENGTH = 80;
export const PROVIDER_NAME_MAX_LENGTH = 120;

export function normalizeSettingName(value: string): string {
  return capitalizeWords(value.replace(/\s/gu, ' ').trim());
}

export function formatSettingNameInput(value: string): string {
  return capitalizeWords(sanitizeFinanceName(value).replace(/\s/gu, ' '));
}

function communicationNameSchema(label: string, limit: number) {
  return financeNameSchema(label)
    .transform((value) => normalizeSettingName(value))
    .required(label === 'Name' ? 'Enter a name.' : `${label} is required.`)
    .min(3, `${label} must be at least 3 characters.`)
    .max(limit, `Use ${limit} characters or fewer.`);
}

export const providerNameSchema = communicationNameSchema(
  'Provider name',
  PROVIDER_NAME_MAX_LENGTH
);

export function getCommunicationSettingSchema(savedName?: string) {
  const nameSchema = communicationNameSchema('Name', SETTING_NAME_MAX_LENGTH).matches(/^\p{L}/u, {
    message: 'Start the name with a letter.',
    excludeEmptyString: true,
  });

  return Yup.object({
    name: Yup.lazy((value) =>
      savedName && value === savedName ? Yup.string().required() : nameSchema
    ),
    description: Yup.string()
      .nullable()
      .transform((value) => value?.trim() || null)
      .max(500, 'Use 500 characters or fewer.'),
    isActive: Yup.boolean().strict().required(),
    badgeColor: Yup.string()
      .oneOf(Object.keys(priorityBadgeColors), 'Select a supported badge color.')
      .nullable(),
  });
}
