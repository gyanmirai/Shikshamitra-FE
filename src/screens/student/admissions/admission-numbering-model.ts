import type {
  AdmissionNumbering,
  SaveAdmissionNumbering,
  AdmissionNumberingContext,
} from 'src/redux/student/admissions/admission-numbering-api';

import * as Yup from 'yup';

export type NumberingFormValues = Omit<SaveAdmissionNumbering, 'startingNumber'> & {
  startingNumber: string;
};
export const numberingCycles = [
  { value: 2, label: 'Academic Year Wise', description: 'Counter restarts each academic year.' },
  { value: 1, label: 'Calendar Year Wise', description: 'Counter restarts each calendar year.' },
  {
    value: 0,
    label: 'Continuous Numbering',
    description: 'Counter continues across years without restarting.',
  },
] as const;
export const numberingYearLabels = ['No year', 'Calendar year', 'Academic year'] as const;
export const numberingBoardCode = (boardType?: number | null) =>
  boardType === 0 ? 'CBSE' : boardType === 1 ? 'GSEB' : '';

export const hasNumberingBoardPrefix = (value: string, boardCode: string) => {
  const prefix = value.trim().toUpperCase();
  return Boolean(boardCode && (prefix === boardCode || prefix.startsWith(`${boardCode}-`)));
};

export const defaultNumbering: AdmissionNumbering = {
  expectedVersion: 0,
  kind: 1,
  scope: 0,
  activeScope: 0,
  prefix: 'APP',
  separator: '-',
  suffix: '',
  yearFormat: 1,
  resetPolicy: 1,
  digits: 6,
  startingNumber: 1,
  isConfigured: false,
  sequenceLocked: false,
};
export const numberingFormValues = (settings: AdmissionNumbering): NumberingFormValues => ({
  kind: settings.kind ?? 1,
  scope: settings.scope ?? 0,
  boardType: settings.boardType ?? null,
  expectedVersion: settings.expectedVersion,
  prefix: settings.prefix,
  separator: settings.separator,
  suffix: settings.suffix,
  yearFormat: settings.yearFormat,
  resetPolicy: settings.resetPolicy,
  digits: settings.digits,
  startingNumber: String(settings.startingNumber),
});
export function numberingContextMatches(
  settings: AdmissionNumbering,
  context: AdmissionNumberingContext
): boolean {
  return (
    (settings.kind ?? 1) === context.kind &&
    (context.scope === undefined || (settings.scope ?? 0) === context.scope) &&
    (context.boardType == null || settings.boardType === context.boardType)
  );
}
export const numberingDefinitionChanged = (
  values: NumberingFormValues,
  initial: NumberingFormValues
) =>
  values.prefix.trim().toUpperCase() !== initial.prefix.trim().toUpperCase() ||
  values.suffix.trim().toUpperCase() !== initial.suffix.trim().toUpperCase() ||
  values.separator !== initial.separator ||
  values.yearFormat !== initial.yearFormat ||
  values.resetPolicy !== initial.resetPolicy ||
  values.digits !== initial.digits ||
  values.startingNumber !== initial.startingNumber;
export const numberingSchema = Yup.object({
  prefix: Yup.string()
    .trim()
    .ensure()
    .matches(/^(?:[A-Za-z0-9][A-Za-z0-9-]{0,19})?$/, 'Use up to 20 letters, numbers or hyphens')
    .test(
      'board-prefix',
      'Start the prefix with the selected board code',
      function validate(value) {
        if (this.parent.scope !== 1) return true;
        return hasNumberingBoardPrefix(value ?? '', numberingBoardCode(this.parent.boardType));
      }
    ),
  separator: Yup.string().ensure().oneOf(['/', '-', ''], 'Choose a supported separator'),
  suffix: Yup.string()
    .trim()
    .ensure()
    .matches(/^[A-Za-z0-9-]{0,20}$/, 'Use up to 20 letters, numbers or hyphens'),
  yearFormat: Yup.number().oneOf([0, 1, 2]).required('Year format is required'),
  resetPolicy: Yup.number()
    .oneOf([0, 1, 2])
    .required('Reset counter is required')
    .test('year-reset', 'Year format must match the reset policy', function validate(value) {
      return value === 0 || value === this.parent.yearFormat;
    }),
  digits: Yup.number().integer().min(1).max(12).required('Number of digits is required'),
  startingNumber: Yup.string()
    .required('Starting number is required')
    .matches(/^[1-9][0-9]{0,8}$/, 'Enter a whole number from 1 to 999999999'),
});
