import type { IdentityCardPrintSettings } from 'src/components/identity-card-designer/types';

import {
  paletteStyleKeys,
  createICardLayoutPreset,
  DEFAULT_ICARD_TEXT_COLOR,
} from './i-card-layout-presets';

import type {
  ICardLayout,
  ICardPaletteKey,
  ICardLayoutElement,
  ICardLayoutPresetOptions,
} from './i-card-layout-presets';

export { createICardLayoutPreset, DEFAULT_ICARD_TEXT_COLOR };
export type {
  ICardLayout,
  ICardFieldBinding,
  ICardLayoutElement,
  ICardLayoutElementType,
} from './i-card-layout-presets';

export const clampCardsPerPage = (value: number) => {
  if (!Number.isFinite(value)) return 1;
  return Math.min(10, Math.max(1, Math.trunc(value)));
};

export const isPdfBlob = async (blob: Blob) => {
  if (!blob.size) return false;
  if (blob.type && !blob.type.toLowerCase().includes('pdf')) return false;

  return (await blob.slice(0, 4).text()) === '%PDF';
};

export type ICardPrintSettings = IdentityCardPrintSettings;

export const DEFAULT_PRINT_SETTINGS: ICardPrintSettings = {
  pageSize: 'A4',
  units: 'mm',
  cardsPerPage: 8,
  margin: 10,
  gap: 3,
  showCutMarks: true,
  bleedMm: 0,
  safeInsetMm: 3,
  duplexFlip: 'long-edge',
  backRotation: 0,
  backOffsetXmm: 0,
  backOffsetYmm: 0,
  sideMode: 'both',
};

export const getUniqueICardLayoutElementId = (
  elements: ICardLayoutElement[],
  preferredId: string
) => {
  const baseId = preferredId.trim() || 'element';
  const existingIds = new Set(elements.map((element) => String(element.id || '').trim()));
  if (!existingIds.has(baseId)) return baseId;

  let suffix = 2;
  while (existingIds.has(`${baseId}-${suffix}`)) {
    suffix += 1;
  }
  return `${baseId}-${suffix}`;
};

const normalizeLayoutElementIds = (elements: ICardLayoutElement[]) =>
  elements.reduce<ICardLayoutElement[]>((normalized, element, index) => {
    const preferredId = String(element.id || '').trim() || `element-${index + 1}`;
    const id = getUniqueICardLayoutElementId(normalized, preferredId);
    normalized.push(id === element.id ? element : { ...element, id });
    return normalized;
  }, []);

const normalizeTextElementStyle = (element: ICardLayoutElement): ICardLayoutElement =>
  element.type === 'text'
    ? {
        ...element,
        style: {
          color: DEFAULT_ICARD_TEXT_COLOR,
          ...element.style,
        },
      }
    : element;

const normalizeLayoutTextStyles = (layout: ICardLayout): ICardLayout => {
  const { back, ...frontLayout } = layout;
  const normalized: ICardLayout = {
    ...frontLayout,
    front: {
      ...layout.front,
      elements: normalizeLayoutElementIds(layout.front.elements).map(normalizeTextElementStyle),
    },
  };

  if (back && Array.isArray(back.elements)) {
    normalized.back = {
      ...back,
      elements: normalizeLayoutElementIds(back.elements).map(normalizeTextElementStyle),
    };
  }

  return normalized;
};

export const snapToGrid = (value: number, grid = 4) => Math.round(value / grid) * grid;

export const clampLayoutDimension = (value: number, fallback: number) => {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(2000, Math.max(100, Math.trunc(value)));
};

export const clampElementDimension = (value: number, fallback: number) => {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(2000, Math.max(1, Math.trunc(value)));
};

export const parseLayoutJson = (value?: string | null): ICardLayout | null => {
  if (!value?.trim()) return null;
  try {
    const parsed = JSON.parse(value) as ICardLayout;
    if (!parsed?.front || !Array.isArray(parsed.front.elements)) return null;
    const portrait = parsed.orientation === 'Vertical';
    return normalizeLayoutTextStyles({
      ...parsed,
      widthMm: parsed.widthMm ?? (portrait ? 53.98 : 85.6),
      heightMm: parsed.heightMm ?? (portrait ? 85.6 : 53.98),
    });
  } catch {
    return null;
  }
};

export const hasPersistedEmployeeICardTemplate = (
  templateId?: string | null,
  savedTemplateId?: string | null
) => Boolean(templateId || savedTemplateId);

export const getDefaultICardDesignerElementId = (
  layout: ICardLayout,
  selectedElementId?: string | null
) => {
  const selected = layout.front.elements.find((item) => item.id === selectedElementId);
  if (selected) return selected.id;

  return layout.front.elements.find((item) => item.visible && item.type === 'text')?.id ?? null;
};

export const filterEmployeeICardPreviewRows = <
  T extends {
    fullName?: string | null;
    employeeIdentifier?: string | null;
    designation?: string | null;
    department?: string | null;
  },
>(
  employees: T[],
  search: string
) => {
  const normalizedSearch = search.trim().toLocaleLowerCase();
  if (!normalizedSearch) return employees;

  return employees.filter((employee) =>
    [employee.fullName, employee.employeeIdentifier, employee.designation, employee.department]
      .filter(Boolean)
      .some((value) => String(value).toLocaleLowerCase().includes(normalizedSearch))
  );
};

export const clampEmployeeICardPreviewIndex = (index: number, employeeCount: number) => {
  if (!Number.isFinite(index) || employeeCount <= 0) return 0;
  return Math.min(Math.max(0, Math.trunc(index)), employeeCount - 1);
};

export const canNavigateEmployeeICardStep = (
  step: number,
  activeStep: number,
  completedSteps: number[],
  isUpdateMode: boolean
) => isUpdateMode || step === activeStep || completedSteps.includes(step);

export const markEmployeeICardStepCompleted = (completedSteps: number[], step: number) =>
  completedSteps.includes(step)
    ? completedSteps
    : [...completedSteps, step].sort((first, second) => first - second);

export const updateICardLayoutElementStyle = (
  layout: ICardLayout,
  elementId: string,
  patch: NonNullable<ICardLayoutElement['style']>
): ICardLayout => {
  const updateElement = (element: ICardLayoutElement) => {
    if (element.id !== elementId) return element;

    const paletteBindings = { ...element.paletteBindings };
    paletteStyleKeys.forEach((styleKey) => {
      if (Object.prototype.hasOwnProperty.call(patch, styleKey)) {
        delete paletteBindings[styleKey];
      }
    });

    return {
      ...element,
      paletteBindings,
      style: { ...element.style, ...patch },
    };
  };

  return {
    ...layout,
    front: {
      ...layout.front,
      elements: layout.front.elements.map(updateElement),
    },
  };
};

export const updateICardLayoutPaletteColor = (
  layout: ICardLayout,
  key: ICardPaletteKey,
  value: string
): ICardLayout => {
  const previousValue = layout[key].trim().toLocaleLowerCase();
  const updateElement = (element: ICardLayoutElement): ICardLayoutElement => {
    if (!element.style) return element;

    const nextStyle = { ...element.style };
    const nextBindings = { ...element.paletteBindings };
    const hasExplicitBindings = element.paletteBindings !== undefined;
    let changed = false;
    paletteStyleKeys.forEach((styleKey) => {
      const isLegacyBoundStyle =
        !hasExplicitBindings && nextStyle[styleKey]?.trim().toLocaleLowerCase() === previousValue;
      if (nextBindings[styleKey] === key || isLegacyBoundStyle) {
        nextStyle[styleKey] = value;
        nextBindings[styleKey] = key;
        changed = true;
      }
    });

    return changed ? { ...element, paletteBindings: nextBindings, style: nextStyle } : element;
  };
  const nextLayout: ICardLayout = {
    ...layout,
    [key]: value,
    front: {
      ...layout.front,
      elements: layout.front.elements.map(updateElement),
    },
  };

  if (layout.back) {
    nextLayout.back = {
      ...layout.back,
      elements: layout.back.elements.map(updateElement),
    };
  }

  return nextLayout;
};

export const updateICardBuilderPaletteColor = <
  TState extends {
    themeColor: string;
    backgroundColor: string;
    layout: ICardLayout;
  },
>(
  state: TState,
  key: ICardPaletteKey,
  value: string
): TState =>
  ({
    ...state,
    [key]: value,
    layout: updateICardLayoutPaletteColor(state.layout, key, value),
  }) as TState;

export const parsePrintSettingsJson = (value?: string | null): ICardPrintSettings => {
  if (!value?.trim()) return { ...DEFAULT_PRINT_SETTINGS };
  try {
    const parsed = JSON.parse(value) as Partial<ICardPrintSettings>;
    const numeric = (input: unknown, fallback: number, min: number, max: number) =>
      typeof input === 'number' && Number.isFinite(input)
        ? Math.min(max, Math.max(min, input))
        : fallback;
    const scale = parsed.units === 'mm' ? 1 : 25.4 / 72;
    return {
      ...DEFAULT_PRINT_SETTINGS,
      pageSize: parsed.pageSize === 'Card' ? 'Card' : 'A4',
      cardsPerPage: clampCardsPerPage(parsed.cardsPerPage ?? DEFAULT_PRINT_SETTINGS.cardsPerPage),
      margin: numeric(parsed.margin, DEFAULT_PRINT_SETTINGS.margin / scale, 0, 60) * scale,
      gap: numeric(parsed.gap, DEFAULT_PRINT_SETTINGS.gap / scale, 0, 40) * scale,
      showCutMarks: parsed.showCutMarks ?? DEFAULT_PRINT_SETTINGS.showCutMarks,
      bleedMm: numeric(parsed.bleedMm, 0, 0, 10),
      safeInsetMm: numeric(parsed.safeInsetMm, 3, 0, 20),
      duplexFlip: parsed.duplexFlip === 'short-edge' ? 'short-edge' : 'long-edge',
      backRotation: parsed.backRotation === 180 ? 180 : 0,
      backOffsetXmm: numeric(parsed.backOffsetXmm, 0, -30, 30),
      backOffsetYmm: numeric(parsed.backOffsetYmm, 0, -30, 30),
      sideMode:
        parsed.sideMode === 'front' || parsed.sideMode === 'back' ? parsed.sideMode : 'both',
    };
  } catch {
    return { ...DEFAULT_PRINT_SETTINGS };
  }
};

export const reflowICardLayout = (
  layout: ICardLayout,
  presetKey: string,
  options: ICardLayoutPresetOptions
): ICardLayout => {
  const next = createICardLayoutPreset(presetKey, options);
  const currentById = new Map(layout.front.elements.map((item) => [item.id, item]));
  const nextIds = new Set(next.front.elements.map((item) => item.id));
  const isOrientationChange = layout.orientation !== next.orientation;
  const isPresetChange = layout.presetKey !== presetKey;
  const resetLayoutStyles = isOrientationChange || isPresetChange;

  const presetShapeIds = new Set(['header', 'accent', 'topline']);

  const presetElements = next.front.elements.map((item) => {
    const current =
      currentById.get(item.id) ||
      (item.id === 'header' ? currentById.get('accent') : undefined) ||
      (item.id === 'accent' ? currentById.get('header') : undefined);

    if (!current) return item;

    const visible =
      item.type === 'qr'
        ? (options.qrCodeEnabled ?? item.visible)
        : item.type === 'barcode'
          ? (options.barcodeEnabled ?? item.visible)
          : current.visible;

    const paletteBindings = { ...item.paletteBindings };
    paletteStyleKeys.forEach((styleKey) => {
      if (
        current.style?.[styleKey] !== undefined &&
        current.paletteBindings?.[styleKey] === undefined
      ) {
        delete paletteBindings[styleKey];
      }
    });

    const mergedStyle = resetLayoutStyles
      ? { ...current.style, ...item.style }
      : { ...item.style, ...current.style };

    return {
      ...item,
      visible,
      paletteBindings,
      style: mergedStyle,
      label: current.label ?? item.label,
      value: current.value ?? item.value,
    };
  });

  const widthRatio = next.width / Math.max(1, layout.width);
  const heightRatio = next.height / Math.max(1, layout.height);

  const customElements = layout.front.elements
    .filter((item) => !nextIds.has(item.id) && !presetShapeIds.has(item.id))
    .map((item) => {
      const width = Math.min(next.width, Math.max(1, Math.round(item.w * widthRatio)));
      const height = Math.min(next.height, Math.max(1, Math.round(item.h * heightRatio)));

      return {
        ...item,
        x: Math.min(next.width - width, Math.max(0, Math.round(item.x * widthRatio))),
        y: Math.min(next.height - height, Math.max(0, Math.round(item.y * heightRatio))),
        w: width,
        h: height,
      };
    });

  return {
    ...next,
    front: {
      elements: [...presetElements, ...customElements],
    },
  };
};

export const migrateFieldsToLayout = (
  fields: { name: string; enabled: boolean }[],
  options: ICardLayoutPresetOptions = {}
) => {
  const layout = createICardLayoutPreset(
    options.orientation === 'Vertical' ? 'vertical-badge' : 'formal-staff',
    options
  );
  const enabled = new Set(fields.filter((field) => field.enabled).map((field) => field.name));
  return {
    ...layout,
    front: {
      elements: layout.front.elements.map((item) => ({
        ...item,
        visible: Boolean(
          (item.type === 'qr' && (options.qrCodeEnabled ?? true)) ||
          (item.type === 'barcode' && (options.barcodeEnabled ?? true)) ||
          (!item.fieldKey && item.type !== 'qr' && item.type !== 'barcode') ||
          (item.fieldKey && ['schoolName', 'schoolAddress', 'static'].includes(item.fieldKey)) ||
          (item.fieldKey && enabled.has(item.fieldKey))
        ),
      })),
    },
  };
};
