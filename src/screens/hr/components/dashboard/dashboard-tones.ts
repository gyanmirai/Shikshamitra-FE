import type { Theme } from '@mui/material/styles';

const tone =
  (light: string, dark = light) =>
  (theme: Theme) => ({
    bgcolor: light,
    ...(dark !== light && theme.applyStyles('dark', { bgcolor: dark })),
  });

/**
 * Status colors always sit beside a text label. Amber means the same thing on every dashboard:
 * someone still has to act. Done tones are one hue that deepens as payroll moves toward payment.
 */
export const segmentTone = {
  positive: tone('success.dark', 'success.main'),
  partial: tone('success.light', 'success.dark'),
  away: tone('info.main'),
  pending: tone('warning.main'),
  negative: tone('error.main'),
  neutral: tone('grey.400', 'grey.600'),
  done1: tone('primary.light', 'primary.dark'),
  done2: tone('primary.main'),
  done3: tone('primary.dark', 'primary.light'),
  done4: tone('primary.darker', 'primary.lighter'),
};

export type SegmentTone = keyof typeof segmentTone;
