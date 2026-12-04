import { it, expect } from 'vitest';

import {
  pageSize,
  transformBlock,
  resetPageLayout,
  changeOrientation,
  addBrandingBlocks,
  measurementLimits,
} from './design-model';

const title = {
  id: 'title',
  kind: 'title',
  x: 15,
  y: 20,
  width: 180,
  height: 25,
  fontSize: 22,
  align: 'center',
} as const;

it('reuses the A4 dimensions and bounds block movement and resize', () => {
  const page = pageSize('portrait');
  expect(page).toEqual({ width: 210, height: 297 });
  expect(transformBlock(title, { x: 200, y: -50 }, 'move', page)).toMatchObject({ x: 30, y: 0 });
  expect(transformBlock(title, { x: 35, y: 15 }, 'se', page)).toMatchObject({
    width: 195,
    height: 40,
  });
});

it('keeps blocks in bounds when changing orientation and retains the branding positions', () => {
  const original = { orientation: 'portrait', brandingMode: 'none', elements: [title] } as const;
  const design = changeOrientation({ ...original, elements: [...original.elements] }, 'landscape');
  const branded = addBrandingBlocks(design, 'both');
  expect(pageSize(branded.orientation)).toEqual({ width: 297, height: 210 });
  expect(branded.elements.map((block) => block.kind)).toEqual(['title', 'logo', 'banner']);
  const hidden = addBrandingBlocks(branded, 'none');
  expect(addBrandingBlocks(hidden, 'both').elements).toEqual(branded.elements);
});

it('limits each measurement to what fits the selected block on the current page', () => {
  expect(measurementLimits(title, pageSize('portrait'))).toEqual({
    x: { min: 0, max: 30 },
    y: { min: 0, max: 272 },
    width: { min: 1, max: 195 },
    height: { min: 1, max: 277 },
    fontSize: { min: 8, max: 40 },
  });
});

it('restores the starter layout while retaining the wording, details and branding choice', () => {
  const starter = {
    orientation: 'portrait',
    brandingMode: 'both',
    elements: [title, { ...title, id: 'particulars', kind: 'particulars' }],
  } as const;
  const design = {
    orientation: 'landscape',
    brandingMode: 'none',
    elements: [
      { ...starter.elements[1], x: 70, text: '{{Class}} / {{Division}}' },
      { ...title, id: 'extra', kind: 'text', text: 'Additional text' },
    ],
  } as const;

  expect(
    resetPageLayout(
      { ...design, elements: [...design.elements] },
      { ...starter, elements: [...starter.elements] }
    )
  ).toMatchObject({
    orientation: 'portrait',
    brandingMode: 'none',
    elements: [title, { ...starter.elements[1], text: '{{Class}} / {{Division}}' }],
  });
});
