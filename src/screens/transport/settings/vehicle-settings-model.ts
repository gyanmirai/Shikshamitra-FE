import type { FormikErrors } from 'formik';

import * as Yup from 'yup';
import { parseApiProblemDetail } from 'src/utils/api-problem-details';

export type VehicleSettingKind = 'vehicle' | 'servicing';

export type VehicleSettingRow = {
  id: string;
  name?: string;
  typeName?: string;
  description?: string | null;
  approxSittingRange?: string | null;
  defaultServiceIntervalDays?: number | null;
  isActive: boolean;
  concurrencyStamp?: string | null;
};

export type VehicleSettingBody = {
  name: string;
  description: string | null;
  isActive: boolean;
  approxSittingRange?: string | null;
  defaultServiceIntervalDays?: number | null;
  concurrencyStamp?: string;
};

export type VehicleSettingDraft = {
  name: string;
  description: string;
  minSeats: string;
  maxSeats: string;
  clearLegacyRange: boolean;
  defaultServiceIntervalDays: string;
};

export const settingCopy = {
  vehicle: {
    title: 'Vehicle Type',
    nameLabel: 'Vehicle type',
    description: 'Manage the vehicle types that staff can assign to fleet vehicles.',
    dialogHelp:
      'The approximate seat range helps describe the type. Set actual capacity on each vehicle.',
    deactivation:
      'Staff will no longer be able to select this type. Existing vehicles will keep it.',
    duplicateCode: 'TR:Setting:030001',
  },
  servicing: {
    title: 'Servicing Type',
    nameLabel: 'Servicing type',
    description: 'Manage the servicing types available when staff record vehicle maintenance.',
    dialogHelp: 'Servicing types appear when staff add maintenance records.',
    deactivation:
      'Staff will no longer be able to select this servicing type. Existing maintenance history will keep the saved name.',
    duplicateCode: 'TR:Setting:030003',
  },
};

const wholeNumber = /^\d+$/;
const maxSeats = 100;
const maxServiceIntervalDays = 2_147_483_647;

export const settingName = (row: VehicleSettingRow) => row.name || row.typeName || '';
const comparableName = (name: string) => name.trim().toLowerCase();
const duplicateMessage = (kind: VehicleSettingKind) =>
  `${settingCopy[kind].nameLabel} name already exists.`;

function readSeatRange(value?: string | null) {
  const match = value?.match(/^\s*(\d+)\s*[-–]\s*(\d+)\s*$/);
  if (!match || Number(match[1]) > Number(match[2]) || Number(match[2]) > maxSeats) return null;
  return { minSeats: String(Number(match[1])), maxSeats: String(Number(match[2])) };
}

export function hasLegacySeatRange(row?: VehicleSettingRow) {
  return Boolean(row?.approxSittingRange?.trim() && !readSeatRange(row.approxSittingRange));
}

export function formatSeatRange(value?: string | null) {
  const range = readSeatRange(value);
  return range ? `${range.minSeats}–${range.maxSeats}` : value?.trim() || '—';
}

export function settingDraft(row?: VehicleSettingRow): VehicleSettingDraft {
  const range = readSeatRange(row?.approxSittingRange);
  return {
    name: row ? settingName(row) : '',
    description: row?.description ?? '',
    minSeats: range?.minSeats ?? '',
    maxSeats: range?.maxSeats ?? '',
    clearLegacyRange: false,
    defaultServiceIntervalDays: row?.defaultServiceIntervalDays?.toString() ?? '',
  };
}

export function settingValidation(
  kind: VehicleSettingKind,
  rows: VehicleSettingRow[],
  editedId?: string
) {
  const seatField = (pairedField: 'minSeats' | 'maxSeats', requiredMessage: string) =>
    Yup.string().test('seat-range', function checkSeatRange(value) {
      const current = value?.trim();
      if (!current)
        return !this.parent[pairedField]?.trim() || this.createError({ message: requiredMessage });
      if (!wholeNumber.test(current) || Number(current) > maxSeats) {
        return this.createError({ message: 'Enter a whole number from 0 to 100.' });
      }
      return true;
    });

  return Yup.object({
    name: Yup.string()
      .trim()
      .required(`${settingCopy[kind].nameLabel} name is required.`)
      .max(100, 'Enter 100 characters or fewer.')
      .test(
        'unique-name',
        duplicateMessage(kind),
        (value) =>
          !value ||
          !rows.some(
            (row) =>
              row.id !== editedId && comparableName(settingName(row)) === comparableName(value)
          )
      ),
    description: Yup.string().trim().max(500, 'Enter 500 characters or fewer.'),
    ...(kind === 'vehicle' && {
      minSeats: seatField('maxSeats', 'Enter the minimum seats.'),
      maxSeats: seatField('minSeats', 'Enter the maximum seats.').test(
        'seat-order',
        'Maximum seats must be at least the minimum.',
        function checkSeatOrder(value) {
          const maximum = value?.trim() ?? '';
          const minimum = this.parent.minSeats?.trim() ?? '';
          return (
            !wholeNumber.test(maximum) ||
            !wholeNumber.test(minimum) ||
            Number(maximum) >= Number(minimum)
          );
        }
      ),
    }),
    ...(kind === 'servicing' && {
      defaultServiceIntervalDays: Yup.string()
        .trim()
        .test(
          'positive-days',
          'Enter a whole number greater than 0.',
          (value) => !value || (wholeNumber.test(value) && Number(value) > 0)
        )
        .test(
          'supported-days',
          'Enter a smaller service interval.',
          (value) => !value || !wholeNumber.test(value) || Number(value) <= maxServiceIntervalDays
        ),
    }),
  });
}

export function settingBody(
  kind: VehicleSettingKind,
  values: VehicleSettingDraft,
  row?: VehicleSettingRow
): VehicleSettingBody {
  const body: VehicleSettingBody = {
    name: values.name.trim(),
    description: values.description.trim() || null,
    isActive: row?.isActive ?? true,
    ...(row?.concurrencyStamp && { concurrencyStamp: row.concurrencyStamp }),
  };
  if (kind === 'vehicle') {
    const original = settingDraft(row);
    const minimum = values.minSeats.trim();
    const maximum = values.maxSeats.trim();
    const unchanged =
      !values.clearLegacyRange && minimum === original.minSeats && maximum === original.maxSeats;
    body.approxSittingRange = unchanged
      ? (row?.approxSittingRange ?? null)
      : minimum && maximum
        ? `${Number(minimum)}-${Number(maximum)}`
        : null;
  }
  if (kind === 'servicing') {
    body.defaultServiceIntervalDays = values.defaultServiceIntervalDays.trim()
      ? Number(values.defaultServiceIntervalDays)
      : null;
  }
  return body;
}

export function settingStatusBody(
  kind: VehicleSettingKind,
  row: VehicleSettingRow,
  isActive: boolean
): VehicleSettingBody {
  return {
    name: settingName(row),
    description: row.description ?? null,
    isActive,
    ...(row.concurrencyStamp && { concurrencyStamp: row.concurrencyStamp }),
    ...(kind === 'vehicle' && { approxSittingRange: row.approxSittingRange ?? null }),
    ...(kind === 'servicing' && {
      defaultServiceIntervalDays: row.defaultServiceIntervalDays ?? null,
    }),
  };
}

export function isSettingConflict(error: unknown) {
  return Boolean(error && typeof error === 'object' && 'status' in error && error.status === 409);
}

const apiFields: Record<string, keyof VehicleSettingDraft> = {
  name: 'name',
  typename: 'name',
  description: 'description',
  approxsittingrange: 'minSeats',
  defaultserviceintervaldays: 'defaultServiceIntervalDays',
};

export function settingFieldErrors(kind: VehicleSettingKind, error: unknown) {
  const fields: FormikErrors<VehicleSettingDraft> = {};
  if (parseApiProblemDetail(error).errorCode === settingCopy[kind].duplicateCode) {
    fields.name = duplicateMessage(kind);
    return fields;
  }
  const addFieldError = (member: string, message: unknown) => {
    const field = apiFields[member.split('.').at(-1)?.toLowerCase() ?? ''];
    if (field && !fields[field] && typeof message === 'string' && message.trim()) {
      fields[field] = message;
    }
  };
  const response = error as {
    data?: {
      errors?: Record<string, unknown>;
      error?: { validationErrors?: { message?: string; members?: string[] }[] };
    };
  };
  Object.entries(response?.data?.errors ?? {}).forEach(([member, messages]) =>
    (Array.isArray(messages) ? messages : [messages]).forEach((message) =>
      addFieldError(member, message)
    )
  );
  response?.data?.error?.validationErrors?.forEach(({ members, message }) =>
    members?.forEach((member) => addFieldError(member, message))
  );
  return fields;
}

export function settingErrorMessage(error: unknown, fallback: string) {
  const { detail, errorCode } = parseApiProblemDetail(error);
  return detail === 'Something went wrong' || detail === errorCode ? fallback : detail;
}
