import type {
  IdentityCardLayout,
  IdentityCardElement,
} from 'src/components/identity-card-designer/types';

export type ICardLayoutElementType =
  'text' | 'photo' | 'logo' | 'qr' | 'barcode' | 'shape' | 'line';

export type ICardPaletteKey = 'themeColor' | 'backgroundColor';
export type ICardPaletteStyleKey = 'color' | 'backgroundColor' | 'borderColor';

export type ICardFieldBinding =
  | 'name'
  | 'employeeCode'
  | 'designation'
  | 'department'
  | 'organization'
  | 'contactNo'
  | 'bloodGroup'
  | 'photo'
  | 'validityYear'
  | 'address'
  | 'schoolName'
  | 'schoolAddress'
  | 'static';

export type ICardLayoutElement = IdentityCardElement;
export type ICardLayout = IdentityCardLayout;

export type ICardLayoutPresetOptions = {
  orientation?: 'Horizontal' | 'Vertical';
  width?: number;
  height?: number;
  themeColor?: string;
  backgroundColor?: string;
  qrCodeEnabled?: boolean;
  barcodeEnabled?: boolean;
};

export const DEFAULT_ICARD_TEXT_COLOR = '#111827';
export const paletteStyleKeys: ICardPaletteStyleKey[] = ['color', 'backgroundColor', 'borderColor'];

const bindLayoutPaletteStyles = (layout: ICardLayout): ICardLayout => {
  const bindElement = (element: ICardLayoutElement): ICardLayoutElement => {
    const paletteBindings: Partial<Record<ICardPaletteStyleKey, ICardPaletteKey>> = {};
    paletteStyleKeys.forEach((styleKey) => {
      const color = element.style?.[styleKey]?.trim().toLocaleLowerCase();
      if (color === layout.themeColor.trim().toLocaleLowerCase()) {
        paletteBindings[styleKey] = 'themeColor';
      } else if (color === layout.backgroundColor.trim().toLocaleLowerCase()) {
        paletteBindings[styleKey] = 'backgroundColor';
      }
    });

    return { ...element, paletteBindings };
  };
  const boundLayout: ICardLayout = {
    ...layout,
    front: {
      ...layout.front,
      elements: layout.front.elements.map(bindElement),
    },
  };

  if (layout.back) {
    boundLayout.back = {
      ...layout.back,
      elements: layout.back.elements.map(bindElement),
    };
  }

  return boundLayout;
};

const element = (
  id: string,
  type: ICardLayoutElementType,
  fieldKey: ICardFieldBinding | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  z: number,
  style: ICardLayoutElement['style'] = {},
  label?: string,
  value?: string
): ICardLayoutElement => ({
  id,
  type,
  fieldKey,
  x,
  y,
  w,
  h,
  z,
  visible: true,
  style:
    type === 'text'
      ? {
          color: DEFAULT_ICARD_TEXT_COLOR,
          ...style,
        }
      : style,
  label,
  value,
});

export const createICardLayoutPreset = (
  presetKey: string,
  options: ICardLayoutPresetOptions = {}
): ICardLayout => {
  const orientation =
    options.orientation ?? (presetKey === 'vertical-badge' ? 'Vertical' : 'Horizontal');
  const width = options.width ?? (orientation === 'Vertical' ? 280 : 420);
  const height = options.height ?? (orientation === 'Vertical' ? 420 : 260);
  const themeColor = options.themeColor ?? '#1D4ED8';
  const backgroundColor = options.backgroundColor ?? '#F8FAFC';
  const qrCodeEnabled = options.qrCodeEnabled ?? true;
  const barcodeEnabled = options.barcodeEnabled ?? true;
  const base = {
    presetKey,
    orientation,
    width,
    height,
    backgroundColor,
    themeColor,
    widthMm: orientation === 'Vertical' ? 53.98 : 85.6,
    heightMm: orientation === 'Vertical' ? 85.6 : 53.98,
  };

  if (orientation === 'Vertical') {
    const photoFirst = presetKey === 'photo-first';
    const photoWidth = photoFirst ? 116 : 104;
    const photoHeight = photoFirst ? 126 : 114;
    const photoX = Math.round((width - photoWidth) / 2);

    return bindLayoutPaletteStyles({
      ...base,
      front: {
        elements: [
          element('header', 'shape', undefined, 0, 0, width, 86, 0, {
            backgroundColor: themeColor,
          }),
          element('logo', 'logo', undefined, 18, 16, 48, 48, 2),
          element('school', 'text', 'schoolName', 74, 16, width - 92, 26, 3, {
            color: '#FFFFFF',
            fontSize: 16,
            fontWeight: 700,
          }),
          element('address', 'text', 'schoolAddress', 74, 44, width - 92, 28, 3, {
            color: '#DBEAFE',
            fontSize: 9,
          }),
          element('photo', 'photo', 'photo', photoX, 96, photoWidth, photoHeight, 4, {
            borderColor: themeColor,
            borderWidth: 2,
            photoShape: 'rounded',
          }),
          element('name', 'text', 'name', 24, 222, width - 48, 28, 5, {
            fontSize: 18,
            fontWeight: 800,
            textAlign: 'center',
          }),
          element('designation', 'text', 'designation', 24, 252, width - 48, 20, 5, {
            color: '#475569',
            fontSize: 11,
            textAlign: 'center',
          }),
          element(
            'code',
            'text',
            'employeeCode',
            24,
            278,
            width - 48,
            18,
            5,
            { showLabel: true, separator: ': ', fontSize: 10, textAlign: 'center' },
            'Code'
          ),
          element(
            'department',
            'text',
            'department',
            24,
            300,
            width - 48,
            18,
            5,
            { showLabel: true, separator: ': ', fontSize: 9, textAlign: 'center' },
            'Dept'
          ),
          element(
            'phone',
            'text',
            'contactNo',
            24,
            322,
            width - 48,
            18,
            5,
            { showLabel: true, separator: ': ', fontSize: 9, textAlign: 'center' },
            'Phone'
          ),
          {
            ...element('qr', 'qr', undefined, width - 70, height - 70, 50, 50, 6),
            visible: qrCodeEnabled,
          },
          {
            ...element('barcode', 'barcode', undefined, 20, height - 68, 142, 22, 6),
            visible: barcodeEnabled,
          },
          element(
            'valid',
            'text',
            'validityYear',
            20,
            height - 38,
            142,
            18,
            5,
            { showLabel: true, fontSize: 9 },
            'Valid'
          ),
        ],
      },
    });
  }

  const photoFirst = presetKey === 'photo-first';
  const minimal = presetKey === 'minimal';
  return bindLayoutPaletteStyles({
    ...base,
    front: {
      elements: [
        element('accent', 'shape', undefined, 0, 0, photoFirst ? 134 : width, height, 0, {
          backgroundColor: photoFirst ? `${themeColor}` : backgroundColor,
          borderColor: '#CBD5E1',
          borderWidth: 1,
        }),
        element('topline', 'line', undefined, 16, 66, width - 32, 2, 1, {
          backgroundColor: themeColor,
        }),
        element('logo', 'logo', undefined, 18, 16, 44, 44, 2),
        element('school', 'text', 'schoolName', 72, 14, width - 92, 24, 3, {
          color: themeColor,
          fontSize: 15,
          fontWeight: 800,
        }),
        element('address', 'text', 'schoolAddress', 72, 38, width - 92, 22, 3, {
          color: '#64748B',
          fontSize: 8,
        }),
        element(
          'photo',
          'photo',
          'photo',
          photoFirst ? 22 : 22,
          86,
          photoFirst ? 90 : 78,
          photoFirst ? 106 : 92,
          4,
          {
            borderColor: themeColor,
            borderWidth: minimal ? 0 : 1,
            photoShape: presetKey === 'modern-staff' ? 'circle' : 'rounded',
          }
        ),
        element('name', 'text', 'name', photoFirst ? 148 : 116, 88, photoFirst ? 180 : 200, 28, 5, {
          fontSize: 18,
          fontWeight: 800,
        }),
        element('designation', 'text', 'designation', photoFirst ? 148 : 116, 118, 180, 20, 5, {
          color: '#475569',
          fontSize: 11,
        }),
        element(
          'code',
          'text',
          'employeeCode',
          photoFirst ? 148 : 116,
          146,
          150,
          20,
          5,
          { showLabel: true, separator: ': ', fontSize: 10 },
          'Code'
        ),
        element(
          'department',
          'text',
          'department',
          photoFirst ? 148 : 116,
          170,
          150,
          18,
          5,
          { showLabel: true, separator: ': ', fontSize: 9 },
          'Dept'
        ),
        element(
          'phone',
          'text',
          'contactNo',
          photoFirst ? 148 : 116,
          194,
          150,
          18,
          5,
          { showLabel: true, separator: ': ', fontSize: 9 },
          'Phone'
        ),
        {
          ...element('qr', 'qr', undefined, width - 76, height - 74, 54, 54, 6),
          visible: qrCodeEnabled,
        },
        {
          ...element('barcode', 'barcode', undefined, 22, height - 38, 150, 22, 6),
          visible: barcodeEnabled,
        },
      ],
    },
  });
};
