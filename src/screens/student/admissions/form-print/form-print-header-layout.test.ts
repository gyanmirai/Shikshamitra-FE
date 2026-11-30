import { it, expect } from 'vitest';

import { buildAdmissionPrintDocument } from './form-print-model';
import { anchorAdmissionPrintHeader, getAdmissionPrintHeaderElements } from './form-print-header-layout';

it('preserves physical heading positions when other settings change the header geometry', () => {
  const branding = { schoolName: 'Example Institute', addressLines: ['First line', 'Second line'] };
  const model = buildAdmissionPrintDocument({
    definition: { name: 'Registration', sections: [] },
    values: {},
    mode: 'blank',
    settings: {
      advanced: { header: { layout: { title: { x: 30, y: 40, width: 25, height: 20 } } } },
    },
  });
  const settings = anchorAdmissionPrintHeader(model, branding);
  const location = (document: typeof model) => {
    const frame = getAdmissionPrintHeaderElements(document, branding);
    const { placement } = frame.elements.find(({ key }) => key === 'title')!;
    return [
      frame.left + (placement.x * frame.width) / 100,
      frame.top + (placement.y * frame.height) / 100,
    ];
  };
  const changed = {
    ...model,
    settings: {
      ...settings,
      layout: 'spacious' as const,
      advanced: {
        ...settings.advanced,
        paper: { margins: { top: 25, right: 10, bottom: 10, left: 25 } },
        style: { titleSize: 22 },
        header: { ...settings.advanced?.header, address: false, academicYear: true },
      },
    },
  };
  expect(location(changed)[0]).toBeCloseTo(location(model)[0]);
  expect(location(changed)[1]).toBeCloseTo(location(model)[1]);
});

it('uses printable width for a horizontal address and leaves room for it above the title', () => {
  const model = buildAdmissionPrintDocument({
    definition: { name: 'Registration', sections: [] },
    values: {},
    mode: 'blank',
    settings: { advanced: { header: { addressLayout: 'horizontal' } } },
  });
  const branding = {
    addressLines: [
      'Building 12\nEducation Campus',
      '   ',
      'A long school address that wraps when placed in the printable header '.repeat(4).trim(),
    ],
  };
  const { elements } = getAdmissionPrintHeaderElements(model, branding);
  const address = elements.find(({ key }) => key === 'address')!;
  const title = elements.find(({ key }) => key === 'title')!;
  expect(address.text).toMatch(/^Building 12, Education Campus, A long school address/);
  expect(address.text).not.toMatch(/[\r\n]/);
  expect(address.placement.width).toBe(100);
  expect(address.placement.y + address.placement.height).toBeCloseTo(title.placement.y);
});

it('anchors a legacy banner that only prints on a later page', () => {
  const model = buildAdmissionPrintDocument({
    definition: { name: 'Registration', sections: [] },
    values: {},
    mode: 'blank',
    settings: {
      advanced: {
        branding: { bannerPlacement: 'selected', bannerPages: [2] },
        header: { layout: { banner: { x: 10, y: 10, width: 50, height: 20 } } },
      },
    },
  });
  const branding = { bannerUrl: 'banner.png' };
  const settings = anchorAdmissionPrintHeader(model, branding);
  expect(settings.advanced?.header?.layout?.title).toBeUndefined();
  const bannerTop = (document: typeof model) => {
    const frame = getAdmissionPrintHeaderElements(document, branding, 2);
    const banner = frame.elements.find(({ key }) => key === 'banner')!;
    return frame.top + (banner.placement.y * frame.height) / 100;
  };
  expect(bannerTop({ ...model, settings })).toBeCloseTo(bannerTop(model));
});

it('keeps movable header elements within the same printable frame', () => {
  const model = buildAdmissionPrintDocument({
    definition: { name: 'Registration', sections: [] },
    values: {},
    mode: 'blank',
    settings: {
      advanced: {
        header: {
          alignment: 'left',
          layout: {
            title: { x: 45, y: 100, width: 1, height: 1 },
          },
        },
      },
    },
  });
  const branding = { schoolName: 'Example Institute', addressLines: ['Surat'] };
  const layout = getAdmissionPrintHeaderElements(model, branding);
  const title = layout.elements.find((item) => item.key === 'title')!;
  expect(title.text).toBe('Registration');
  expect(title.placement.x).toBe(45);
  expect(title.placement.width).toBeGreaterThan(1);
  expect(title.placement.y + title.placement.height).toBeCloseTo(100);
  expect(layout.elements.some((item) => item.key === 'schoolName')).toBe(true);
  expect(layout.elements.some((item) => item.key === 'logo')).toBe(false);
  expect(layout.elements.some((item) => item.key === 'photo')).toBe(false);
});
