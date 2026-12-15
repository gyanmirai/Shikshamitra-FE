import type {
  AdmissionPrintHeaderFrame,
  AdmissionPrintHeaderElement,
  AdmissionPrintAssetPlacement,
  AdmissionPrintHeaderReference,
} from 'src/redux/student/admissions/admission-form-print-settings';

import { resolveAdmissionPrintAdvancedSettings } from 'src/redux/student/admissions/admission-form-print-settings';

import { estimatePrintTextLines } from './form-print-text-layout';
import { advancedHeaderGeometry } from './form-print-advanced-layout';

import type {
  AdmissionPrintField,
  AdmissionPrintBranding,
  AdmissionPrintDocument,
  AdmissionPrintSettings,
} from './form-print-model';

export type AdmissionPrintHeaderItem = {
  key: AdmissionPrintHeaderElement;
  placement: AdmissionPrintAssetPlacement;
  text?: string;
  value?: string;
  src?: string;
  field?: AdmissionPrintField;
};

function headerReference(settings: AdmissionPrintSettings): AdmissionPrintHeaderReference {
  const { paper, style } = resolveAdmissionPrintAdvancedSettings(settings.advanced);
  return {
    template: settings.template ?? 'simple',
    layout: settings.layout,
    paperSize: settings.paperSize,
    orientation: paper.orientation,
    margins: paper.margins,
    fontFamily: style.fontFamily,
    baseSize: style.baseSize,
  };
}

/** Save the current masthead's inputs before a change to the shared paper controls. */
export function preserveAdmissionPrintHeader(
  current: AdmissionPrintSettings,
  next: AdmissionPrintSettings
): AdmissionPrintSettings {
  const reference = current.advanced?.headerReference ?? headerReference(current);
  if (next.advanced?.headerReference === reference) return next;
  if (!current.advanced?.headerReference && JSON.stringify(reference) === JSON.stringify(headerReference(next)))
    return next;
  return { ...next, advanced: { ...next.advanced, headerReference: reference } };
}

export function getAdmissionPrintHeaderElements(
  model: AdmissionPrintDocument,
  branding: AdmissionPrintBranding,
  page = 1
) {
  const options = resolveAdmissionPrintAdvancedSettings(model.settings.advanced);
  const header = advancedHeaderGeometry(model, branding, options);
  const { geometry } = header;
  const { contentWidth, margins } = geometry;
  const full = page === 1 || options.header.continuation === 'full';
  const bandHeight = page === 1 ? header.firstBandHeight : header.laterBandHeight;
  const frameHeight = page === 1 ? header.fullHeaderHeight : header.compactHeaderHeight;
  const naturalHeight = Math.max(0, full ? frameHeight - 8 : bandHeight);
  const reference = options.header.layoutFrame;
  const left = Math.min(margins.left, reference?.left ?? margins.left);
  const top = Math.min(margins.top, reference?.top ?? margins.top);
  const width = geometry.width - left - margins.right;
  // Leave space for the body and footer when a smaller paper size constrains the frame.
  const availableHeight = geometry.height - top - margins.bottom - 88;
  const height =
    reference && naturalHeight > 0
      ? Math.min(
          Math.max(naturalHeight + margins.top - top, reference.height + (reference.top ?? top) - top),
          availableHeight
        )
      : naturalHeight;
  const elements: AdmissionPrintHeaderItem[] = [];

  const append = (
    item: Omit<AdmissionPrintHeaderItem, 'placement'>,
    box: AdmissionPrintAssetPlacement
  ) => {
    const saved = options.header.layout?.[item.key];
    if (saved && reference) {
      const leftOnPaper = (saved.x * reference.width) / 100 + (reference.left ?? margins.left);
      const topOnPaper = (saved.y * reference.height) / 100 + (reference.top ?? margins.top);
      const x = Math.min(99.999, Math.max(0, ((leftOnPaper - left) * 100) / width));
      const y = Math.min(99.999, Math.max(0, ((topOnPaper - top) * 100) / height));
      const boxWidth = item.src ? (saved.width * reference.width) / width : box.width;
      const boxHeight = item.src ? (saved.height * reference.height) / height : box.height;
      elements.push({
        ...item,
        placement: {
          x,
          y,
          width: Math.min(100 - x, boxWidth),
          height: Math.min(100 - y, boxHeight),
          ...(item.src && { lockAspectRatio: saved.lockAspectRatio ?? box.lockAspectRatio }),
        },
      });
      return;
    }
    const boxWidth = Math.min(100, Math.max(1, item.src && saved ? saved.width : box.width));
    const boxHeight = Math.min(100, Math.max(1, item.src && saved ? saved.height : box.height));
    elements.push({
      ...item,
      placement: {
        x: Math.min(100 - boxWidth, Math.max(0, saved?.x ?? box.x)),
        y: Math.min(100 - boxHeight, Math.max(0, saved?.y ?? box.y)),
        width: boxWidth,
        height: boxHeight,
        ...(item.src && { lockAspectRatio: saved?.lockAspectRatio ?? box.lockAspectRatio }),
      },
    });
  };
  const rect = (x: number, y: number, w: number, h: number) => ({
    x: ((x + margins.left - left) / width) * 100,
    y: ((y + margins.top - top) / height) * 100,
    width: (w / width) * 100,
    height: (h / height) * 100,
  });

  if (width <= 0 || height <= 0) return { width, height, left, top, elements };

  header.assets.forEach(({ key, src, placement }) => {
    if (key === 'logo' && !full) return;
    if (key === 'banner' && !header.showBannerOnPage(page)) return;
    append(
      { key: key as 'logo' | 'banner', src },
      {
        ...rect(
          (placement.x * contentWidth) / 100,
          (placement.y * bandHeight) / 100,
          (placement.width * contentWidth) / 100,
          (placement.height * bandHeight) / 100
        ),
        lockAspectRatio: placement.lockAspectRatio,
      }
    );
  });
  if (!full) return { width, height, left, top, elements };

  const photo = page === 1 ? header.headerPhoto : undefined;
  const availableWidth = contentWidth - (photo ? photo.width + photo.gap : 0);
  const font = header.baseSize;
  const titleFont = options.style.titleSize;
  let cursor = bandHeight ? bandHeight + 5 : 0;
  const startOfText = cursor;
  const addText = (key: AdmissionPrintHeaderElement, text: string, size: number) => {
    if (!text.trim()) return;
    const lines = text.split('\n');
    const longest = Math.max(...lines.map((line) => Array.from(line).length));
    const w =
      key === 'address' && options.header.addressLayout === 'horizontal'
        ? availableWidth
        : Math.min(availableWidth, Math.max(size * 4, (longest + 2) * size * 0.61));
    const lineCount = lines.reduce(
      (count, line) => count + estimatePrintTextLines(line, w, size * 0.6),
      0
    );
    const h = lineCount * (size + 3);
    const horizontalSpace = availableWidth - w;
    const x =
      options.header.alignment === 'left'
        ? 0
        : options.header.alignment === 'center'
          ? horizontalSpace / 2
          : horizontalSpace;
    append({ key, text }, rect(x, cursor, w, h));
    cursor += h;
  };

  addText('schoolName', header.schoolName, titleFont);
  addText('address', header.address.join('\n'), font - 1);
  if (model.settings.showSchoolHeader) {
    if (options.header.phone) addText('phone', branding.schoolPhone ?? '', font - 1);
    if (options.header.email) addText('email', branding.schoolEmail ?? '', font - 1);
    if (options.header.website) addText('website', branding.schoolWebsite ?? '', font - 1);
  }
  addText('title', options.header.title.trim() || model.title, titleFont);
  addText('subtitle', options.header.subtitle, font);

  if (photo) {
    const caption = options.photo.caption || photo.field.label || model.labels.photo;
    const captionLines = estimatePrintTextLines(caption, photo.width, (font - 2) * 0.6);
    const photoHeight = (options.photo.height * photo.width) / options.photo.width;
    const h = photoHeight + captionLines * (font + 1) + 3;
    append(
      { key: 'photo', field: photo.field, text: caption },
      rect(contentWidth - photo.width, startOfText, photo.width, h)
    );
    cursor = Math.max(cursor, startOfText + h);
  }

  const addLine = (
    key: AdmissionPrintHeaderElement,
    label: string,
    value: string,
    x: number,
    w: number
  ) => {
    // Leave room beside the label for a saved value or handwriting.
    append({ key, text: label, value }, rect(x, cursor + 5, w, font + 6));
  };
  const dateStart = options.header.registrationNumber ? contentWidth * 0.65 : 0;
  if (options.header.registrationNumber) {
    addLine(
      'registrationNumber',
      model.labels.registrationNumber,
      model.registrationNumber,
      0,
      options.header.date ? dateStart - 8 : contentWidth * 0.65
    );
  }
  if (options.header.date) addLine('date', model.labels.date, '', dateStart, contentWidth * 0.34);
  if (options.header.registrationNumber || options.header.date) cursor += font + 19;
  header.academicKeys.forEach((key, index) => {
    addLine(
      key,
      model.labels[key],
      model.academicDetails[key] ?? '',
      (index % 2) * contentWidth * 0.5,
      contentWidth * 0.48
    );
    if (index % 2 === 1) cursor += font + 16;
  });

  return { width, height, left, top, elements };
}

/** Capture legacy positions against the frame in which they were last displayed. */
export function anchorAdmissionPrintHeader(
  model: AdmissionPrintDocument,
  branding: AdmissionPrintBranding
): AdmissionPrintSettings {
  const { settings } = model;
  const header = settings.advanced?.header;
  if (header?.layoutFrame || !Object.keys(header?.layout ?? {}).length) return settings;
  const first = getAdmissionPrintHeaderElements(model, branding);
  const firstHasPosition = first.elements.some(({ key }) => header?.layout?.[key]);
  const laterPage = settings.advanced?.branding?.bannerPages?.find((page) => page > 1) ?? 2;
  const later =
    header?.layout?.banner && !first.elements.some(({ key }) => key === 'banner')
      ? getAdmissionPrintHeaderElements(model, branding, laterPage)
      : undefined;
  const laterBanner = later?.elements.find(({ key }) => key === 'banner');
  const { width, left, top } = first;
  const height = Math.max(first.height, later && laterBanner ? later.height : 0);
  if (width <= 0 || height <= 0 || (!firstHasPosition && !laterBanner)) return settings;
  const layout = { ...header?.layout };
  const store = ({ key, placement }: AdmissionPrintHeaderItem, originalHeight: number) => {
    const scale = originalHeight / height;
    layout[key] = { ...placement, y: placement.y * scale, height: placement.height * scale };
  };
  if (firstHasPosition) first.elements.forEach((item) => store(item, first.height));
  if (later && laterBanner) store(laterBanner, later.height);
  return {
    ...settings,
    advanced: {
      ...settings.advanced,
      header: { ...header, layout, layoutFrame: { width, height, left, top } },
    },
  };
}

/** Rebase authored coordinates only during explicit layout editing. */
export function editAdmissionPrintHeaderPosition(
  model: AdmissionPrintDocument,
  branding: AdmissionPrintBranding,
  page: number,
  element: AdmissionPrintHeaderElement,
  position: AdmissionPrintAssetPlacement
): AdmissionPrintSettings {
  const { settings } = model;
  const header = anchorAdmissionPrintHeader(model, branding).advanced?.header;
  const current = getAdmissionPrintHeaderElements(model, branding, page);
  const previous = header?.layoutFrame ?? getAdmissionPrintHeaderElements(model, branding);
  const left = Math.min(previous.left ?? current.left, current.left);
  const top = Math.min(previous.top ?? current.top, current.top);
  const layoutFrame = {
    left,
    top,
    width: Math.max(
      previous.width + (previous.left ?? left) - left,
      current.width + current.left - left
    ),
    height: Math.max(
      previous.height + (previous.top ?? top) - top,
      current.height + current.top - top
    ),
  };
  const rebase = (placement: AdmissionPrintAssetPlacement, from: AdmissionPrintHeaderFrame) => {
    const horizontalScale = from.width / layoutFrame.width;
    const verticalScale = from.height / layoutFrame.height;
    return {
      ...placement,
      x: placement.x * horizontalScale + (100 * ((from.left ?? left) - left)) / layoutFrame.width,
      y: placement.y * verticalScale + (100 * ((from.top ?? top) - top)) / layoutFrame.height,
      width: placement.width * horizontalScale,
      height: placement.height * verticalScale,
    };
  };
  const layout: Partial<Record<AdmissionPrintHeaderElement, AdmissionPrintAssetPlacement>> = {};
  Object.entries(header?.layout ?? {}).forEach(([key, placement]) => {
    if (placement) layout[key as AdmissionPrintHeaderElement] = rebase(placement, previous);
  });
  if (!header?.layoutFrame && page === 1) {
    const first = getAdmissionPrintHeaderElements(model, branding);
    first.elements.forEach(({ key, placement }) => {
      layout[key] = rebase(placement, first);
    });
  }
  layout[element] = rebase(position, current);
  return {
    ...settings,
    advanced: { ...settings.advanced, header: { ...header, layout, layoutFrame } },
  };
}
