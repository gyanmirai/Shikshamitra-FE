import type {
  AdmissionPrintPaperSize,
  AdmissionPrintAdvancedSettings,
} from 'src/redux/student/admissions/admission-form-print-settings';

import COLORS from 'src/theme/core/colors.json';
import { ADMISSION_PRINT_PALETTES } from 'src/redux/student/admissions/admission-form-print-settings';

export function getPrintHeadingTextColor(background?: string) {
  if (!background || !/^#[0-9a-f]{6}$/i.test(background)) return undefined;
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(background.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const [red, green, blue] = channels;
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return luminance > 0.179 ? '#000000' : '#FFFFFF';
}

/** Only settings that depend on advanced layout may select the advanced renderer. */
export function usesAdvancedAdmissionPrintLayout(
  advanced?: AdmissionPrintAdvancedSettings | null,
  paperSize?: AdmissionPrintPaperSize
) {
  if (paperSize && paperSize !== 'A4') return true;
  if (!advanced) return false;

  const { border, style, headerReference, ...layout } = advanced;
  return (
    (headerReference != null &&
      (headerReference.paperSize !== 'A4' || headerReference.orientation === 'landscape')) ||
    border?.sectionBorders != null ||
    border?.fieldBorders != null ||
    border?.dividers != null ||
    style?.fontFamily != null ||
    style?.baseSize != null ||
    style?.titleSize != null ||
    style?.labelWeight != null ||
    Object.values(layout).some(
      (group) => group && Object.values(group).some((value) => value != null)
    )
  );
}

export function getLegacyAdmissionPrintColors(style?: AdmissionPrintAdvancedSettings['style']) {
  const palette = style?.palette ? ADMISSION_PRINT_PALETTES[style.palette] : undefined;
  const overrides = style?.palette === 'monochrome' ? undefined : style;
  const text = overrides?.textColor ?? palette?.textColor;
  const border = overrides?.borderColor ?? palette?.borderColor;

  return {
    text: text ?? COLORS.grey[800],
    mutedText: text ?? COLORS.grey[600],
    border: border ?? COLORS.grey[500],
    strongBorder: border ?? COLORS.grey[700],
    detailBorder: border ?? COLORS.grey[600],
    lightBorder: border ?? COLORS.grey[300],
    sectionFill: overrides?.sectionFill ?? palette?.sectionFill ?? COLORS.grey[100],
  };
}

/** Body customization can use the advanced renderer with the existing default masthead. */
export function usesStandardAdmissionPrintHeader(
  advanced: AdmissionPrintAdvancedSettings | null | undefined,
  paperSize: AdmissionPrintPaperSize
) {
  return (
    (advanced?.headerReference?.paperSize ?? paperSize) === 'A4' &&
    (advanced?.headerReference?.orientation ?? advanced?.paper?.orientation) !== 'landscape' &&
    advanced?.photo?.placement !== 'header-top-right' &&
    !Object.values(advanced?.header ?? {}).some((value) => value != null) &&
    !Object.values(advanced?.branding ?? {}).some((value) => value != null)
  );
}
