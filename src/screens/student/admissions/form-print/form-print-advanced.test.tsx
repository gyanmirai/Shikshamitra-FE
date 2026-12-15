// @vitest-environment node
import type { PdfPreviewTarget } from 'src/components/preview-document/pdf-preview/find-pdf-preview-target';
import type {
  AdmissionPrintAdvancedSettings,
  AdmissionPrintHeaderBackgroundPart,
} from 'src/redux/student/admissions/admission-form-print-settings';

import { act } from 'react';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { mswServer } from 'src/test/mswServer';
import { mkdir, writeFile } from 'node:fs/promises';
import { it, expect, describe, beforeAll } from 'vitest';
import { ADMISSION_PRINT_PALETTES } from 'src/redux/student/admissions/admission-form-print-settings';
import { findPdfPreviewTarget } from 'src/components/preview-document/pdf-preview/find-pdf-preview-target';

import { createAdmissionFormPdfBlob } from './form-print-pdf';
import { buildAdmissionPrintDocument } from './form-print-model';
import { getNewAdmissionFormInitialValues } from '../form-dialog/admission-form-template-catalog';
import {
  anchorAdmissionPrintHeader,
  preserveAdmissionPrintHeader,
} from './form-print-header-layout';

import type { AdmissionPrintBranding } from './form-print-model';

const pdfjs = () =>
  import(
    /* @vite-ignore */ pathToFileURL(
      createRequire(import.meta.url).resolve('pdfjs-dist/legacy/build/pdf.mjs')
    ).href
  ) as Promise<typeof import('pdfjs-dist')>;
beforeAll(() => mswServer.close());
const question = (code: string, options: Record<string, unknown> = {}) => ({
  id: code,
  code,
  label: code,
  fieldType: 0,
  bindingType: 1,
  required: true,
  readOnly: false,
  displayOrder: 0,
  ...options,
});
const section = (
  code: string,
  fields = [question('NAME')],
  options: Record<string, unknown> = {}
) => ({ id: code, code, name: code, displayOrder: 0, fields, ...options });
const branding = {
  schoolName: 'Example Institute',
  addressLines: ['Complete campus address', 'Surat, Gujarat'],
  schoolPhone: '9876543210',
  schoolEmail: 'school@example.test',
  schoolWebsite: 'https://example.test',
};
async function artifact(
  name: string,
  model: ReturnType<typeof buildAdmissionPrintDocument>,
  paperBranding: AdmissionPrintBranding = branding,
  targets: PdfPreviewTarget[] = []
) {
  let blob!: Blob;
  await act(async () => {
    blob = await createAdmissionFormPdfBlob(model, paperBranding, path.resolve('public/fonts'));
  });
  if (process.env.ADMISSION_PRINT_ARTIFACT_DIR) {
    await mkdir(process.env.ADMISSION_PRINT_ARTIFACT_DIR, { recursive: true });
    await writeFile(
      path.join(process.env.ADMISSION_PRINT_ARTIFACT_DIR, `${name}.pdf`),
      new Uint8Array(await blob.arrayBuffer())
    );
  }
  const loading = (await pdfjs()).getDocument({
    data: new Uint8Array(await blob.arrayBuffer()),
    standardFontDataUrl: `${path.dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))}/standard_fonts/`,
  });
  const doc = await loading.promise;
  const pages = await Promise.all(
    Array.from({ length: doc.numPages }, async (_, index) => {
      const page = await doc.getPage(index + 1);
      return {
        viewport: page.getViewport({ scale: 1 }),
        items: (await page.getTextContent()).items,
        operators: await page.getOperatorList(),
      };
    })
  );
  const texts = pages.map((page) =>
    page.items.map((item) => ('str' in item ? item.str : '')).join(' ')
  );
  const locations = await Promise.all(
    targets.map((target) => findPdfPreviewTarget(doc, target, 1, () => true))
  );
  await loading.destroy();
  return { pages, texts, text: texts.join(' '), locations };
}

const schoolLogo =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAGklEQVR4AWO8I6LxnwEJMDGgASYGNMDEgAYAifgCH8XBj9IAAAAASUVORK5CYII=';
const schoolBanner =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAGklEQVR4AWMUcbvznwEJMDGgASYGNMDEgAYAkDgCPdM8czMAAAAASUVORK5CYII=';

async function headerCoordinates(page: Awaited<ReturnType<typeof artifact>>['pages'][number]) {
  const { OPS, Util } = await pdfjs();
  const { fnArray, argsArray } = page.operators;
  const round = (point: number) => Math.round(point * 100) / 100;
  const images: number[][] = [];
  const stack: number[][] = [];
  let transform = [1, 0, 0, 1, 0, 0];
  fnArray.forEach((op, index) => {
    if (op === OPS.save) stack.push(transform);
    if (op === OPS.restore) transform = stack.pop() ?? transform;
    if (op === OPS.transform) transform = Util.transform(transform, argsArray[index]);
    if (op === OPS.paintImageXObject || op === OPS.paintInlineImageXObject) {
      const [width, , , height, x, y] = transform;
      images.push([x, page.viewport.height - y - height, width, height].map(round));
    }
  });
  const text = page.items.flatMap((item) => {
    if (
      !('str' in item) ||
      !['Example Institute', 'Complete campus address', 'Registration'].includes(item.str)
    )
      return [];
    const [size, , , , x, y] = item.transform;
    return [[x, page.viewport.height - y, size].map(round)];
  });
  return { images, text };
}

describe('Advanced Registration paper settings', () => {
  it.each([
    ['A4', 1, 595.28, 841.89],
    ['A4', 2, 595.28, 841.89],
    ['LETTER', 1, 612, 792],
    ['LETTER', 2, 612, 792],
  ] as const)('protects the border and page number on %s with %i pages', async (paperSize, pageCount, width, height) => {
    const model = buildAdmissionPrintDocument({
      definition: {
        name: 'Registration',
        sections: [section('STUDENT'), ...(pageCount === 2 ? [section('FAMILY', [question('CONTACT')], { displayOrder: 1 })] : [])],
      },
      values: {},
      mode: 'blank',
      settings: {
        paperSize,
        template: 'boxed-grid',
        showPhoto: false,
        advanced: {
          paper: { margins: { top: 5, right: 5, bottom: 5, left: 5 } },
          border: { enabled: true, placement: 'every', inset: 1 },
          footer: { pageNumbers: true, placement: 'every' },
          sections: { FAMILY: { startNewPage: true } },
        },
      },
    });
    const result = await artifact(`print-safe-${paperSize}-${pageCount}`, model);
    const { OPS } = await pdfjs();
    expect(result.pages).toHaveLength(pageCount);
    result.pages.forEach((page, index) => {
      expect(page.viewport.width).toBeCloseTo(width, 1);
      expect(page.viewport.height).toBeCloseTo(height, 1);
      const footer = page.items.find((item) => 'str' in item && item.str === `Page ${index + 1} of ${pageCount}`);
      expect(footer).toBeDefined();
      if (!footer || !('str' in footer)) throw new Error('Missing page counter');
      const borderEdges = page.operators.fnArray.flatMap((op, opIndex) => {
        const bounds = page.operators.argsArray[opIndex]?.[2];
        return op === OPS.constructPath && bounds && bounds[2] - bounds[0] > width * 0.9 && bounds[3] > height * 0.9
          ? [height - bounds[3]]
          : [];
      });
      expect(borderEdges.length).toBeGreaterThan(0);
      const borderBottom = Math.min(...borderEdges);
      expect(borderBottom).toBeGreaterThanOrEqual(17); // 6 mm from the edge.
      expect(footer.transform[5]).toBeGreaterThan(borderBottom);
    });
  }, 30000);

  it.each([false, true])(
    'retains filled character boxes with advanced settings: %s',
    async (advanced) => {
      const definition = {
        name: 'Registration',
        sections: [
          section('STUDENT', [
            question('FIRST', { bindingType: 0, bindingKey: 'Applicant.FirstName' }),
          ]),
        ],
      };
      const input = {
        definition,
        values: { FIRST: JSON.stringify('ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789') },
        mode: 'filled' as const,
      };
      const boxed = await artifact(
        'filled-boxes',
        buildAdmissionPrintDocument({
          ...input,
          settings: {
            template: 'boxed-grid',
            showPhoto: false,
            ...(advanced ? { advanced: {} } : {}),
          },
        })
      );
      const simple = await artifact(
        'filled-simple',
        buildAdmissionPrintDocument({
          ...input,
          settings: { template: 'simple', showPhoto: false, ...(advanced ? { advanced: {} } : {}) },
        })
      );
      const boxedItems = boxed.pages.flatMap((page) =>
        page.items.flatMap((item) => ('str' in item ? [item.str] : []))
      );
      expect(
        boxedItems.filter((item) => item.length === 1 && /[A-Z0-9]/.test(item)).length
      ).toBeGreaterThanOrEqual(35);
      expect(boxed.text.replace(/\s/g, '')).toContain('ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789');
      expect(simple.text).toContain('ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789');
    },
    30000
  );
  it.each(['standard', 'advanced', 'positioned'] as const)(
    'keeps the %s logo and heading on paper across non-header edits and reopen',
    async (header) => {
      const school = { ...branding, logoUrl: schoolLogo, bannerUrl: schoolBanner };
      const model = buildAdmissionPrintDocument({
        definition: { name: 'Registration', sections: [section('STUDENT')] },
        values: {},
        mode: 'blank',
        settings: {
          template: 'boxed-grid',
          ...(header !== 'standard' && {
            advanced: {
              header: {
                alignment: 'left',
                ...(header === 'positioned' && {
                  layout: { title: { x: 20, y: 50, width: 40, height: 20 } },
                }),
              },
            },
          }),
        },
      });
      const before = await artifact('before-print-layout-changes', model, school);
      const original = await headerCoordinates(before.pages[0]);
      expect(original.images).toHaveLength(2);
      expect(original.text).toHaveLength(3);
      const spacing = preserveAdmissionPrintHeader(model.settings, {
        ...model.settings,
        layout: 'spacious',
      });
      const spacious = await artifact(
        'after-print-spacing',
        { ...model, settings: spacing },
        school
      );
      expect(await headerCoordinates(spacious.pages[0])).toEqual(original);
      const nextSettings = {
        ...spacing,
        template: 'structured-classic' as const,
        paperSize: 'LETTER' as const,
        showSignature: false,
        advanced: {
          ...spacing.advanced,
          paper: {
            orientation: 'landscape' as const,
            margins: { top: 27, right: 28, bottom: 19, left: 25 },
          },
          style: { fontFamily: 'monospace' as const, baseSize: 14 },
          content: {
            showInstructions: true,
            translations: { en: { instructions: 'Use blue ink' } },
          },
          border: { enabled: true, dividers: false },
          footer: { placement: 'none' as const },
          flow: { smartPageFitting: false },
          sections: { STUDENT: { spacing: 'spacious' as const } },
          fields: { NAME: { width: 'full' as const } },
          copies: { unanswered: 'dash' as const },
        },
      };
      const saved = JSON.parse(JSON.stringify(preserveAdmissionPrintHeader(spacing, nextSettings)));
      const after = await artifact(
        'after-print-layout-changes',
        { ...model, settings: saved },
        school
      );
      expect(after.pages[0].viewport.width).toBeCloseTo(792, 0);
      expect(await headerCoordinates(after.pages[0])).toEqual(original);
      expect(after.text).toContain('Use blue ink');
      expect(after.text).not.toContain('Signatures');
    },
    30000
  );

  it.each(['A4', 'A5', 'LETTER'] as const)(
    'preserves the original %s header when the sheet can fit it again',
    async (paperSize) => {
      const school = { ...branding, logoUrl: schoolLogo, bannerUrl: schoolBanner };
      const model = buildAdmissionPrintDocument({
        definition: { name: 'Registration', sections: [section('STUDENT')] },
        values: {},
        mode: 'blank',
        settings: { paperSize, template: 'boxed-grid' },
      });
      const before = await artifact('original-paper', model, school);
      const changed = preserveAdmissionPrintHeader(model.settings, {
        ...model.settings,
        paperSize: paperSize === 'A4' ? 'A5' : 'A4',
      });
      const fitted = await artifact('changed-paper', { ...model, settings: changed }, school);
      const originalHeader = await headerCoordinates(before.pages[0]);
      const updatedHeader = await headerCoordinates(fitted.pages[0]);
      expect(updatedHeader.images).toHaveLength(2);
      if (paperSize !== 'A4') expect(updatedHeader).toEqual(originalHeader);
      updatedHeader.images.forEach(([x, , width]) =>
        expect(x + width).toBeLessThanOrEqual(fitted.pages[0].viewport.width)
      );
      const restored = preserveAdmissionPrintHeader(changed, { ...changed, paperSize });
      const result = await artifact('restored-paper', { ...model, settings: restored }, school);
      expect(await headerCoordinates(result.pages[0])).toEqual(originalHeader);
    },
    30000
  );
  it.each(['boxed-grid', 'structured-classic', 'simple'] as const)(
    'keeps the %s logo, banner and heading coordinates when only section layout changes',
    async (template) => {
      const school = { ...branding, logoUrl: schoolLogo, bannerUrl: schoolBanner };
      const input = {
        definition: {
          name: 'Registration',
          sections: [
            section('STUDENT'),
            section('FAMILY', [question('PARENT_NAME')], { displayOrder: 1 }),
          ],
        },
        values: {},
        mode: 'blank' as const,
      };
      const before = await artifact(
        `${template}-before-section-layout`,
        buildAdmissionPrintDocument({ ...input, settings: { template } }),
        school
      );
      const after = await artifact(
        `${template}-after-section-layout`,
        buildAdmissionPrintDocument({
          ...input,
          settings: {
            template,
            advanced: {
              sections: { STUDENT: { keepTogether: true }, FAMILY: { startNewPage: true } },
            },
          },
        }),
        school
      );
      const originalHeader = await headerCoordinates(before.pages[0]);
      expect(originalHeader.images).toHaveLength(2);
      expect(originalHeader.text).toHaveLength(3);
      expect(await headerCoordinates(after.pages[0])).toEqual(originalHeader);
      expect(after.texts[0]).not.toContain('FAMILY');
      expect(after.texts[1]).toContain('FAMILY');
      expect(await headerCoordinates(after.pages[1])).toEqual(originalHeader);
    },
    30000
  );

  it.each([false, true])(
    'paints only the selected header parts with positioning %s',
    async (positioned) => {
      const model = buildAdmissionPrintDocument({
        definition: { name: 'Registration', sections: [section('STUDENT')] },
        values: {},
        mode: 'blank',
        settings: {
          advanced: {
            header: {
              backgroundColor: '#192935',
              backgroundParts: ['title'],
              ...(positioned && { layout: { title: { x: 12, y: 34, width: 65, height: 12 } } }),
            },
          },
        },
      });
      const { OPS } = await pdfjs();
      const backgroundCount = (output: Awaited<ReturnType<typeof artifact>>) => {
        const { argsArray, fnArray } = output.pages[0].operators;
        let fillColor: string | undefined;
        return fnArray.filter((op, index) => {
          if (op === OPS.setFillRGBColor) fillColor = argsArray[index][0];
          return op === OPS.constructPath && fillColor === '#192935';
        }).length;
      };
      const renderParts = (name: string, parts: AdmissionPrintHeaderBackgroundPart[]) =>
        artifact(name, {
          ...model,
          settings: {
            ...model.settings,
            advanced: {
              ...model.settings.advanced,
              header: { ...model.settings.advanced?.header, backgroundParts: parts },
            },
          },
        });
      const title = await artifact('title-background', model);
      const noParts = await renderParts('no-header-background', []);
      const schoolAndTitle = await renderParts('school-title-background', ['schoolName', 'title']);
      expect(title.text).toContain('Example Institute');
      expect(backgroundCount(noParts)).toBe(0);
      expect(backgroundCount(title)).toBeGreaterThan(0);
      expect(backgroundCount(schoolAndTitle)).toBeGreaterThan(backgroundCount(title));
    },
    30000
  );
  it('keeps positioned header text on the same PDF coordinates across print settings', async () => {
    const model = buildAdmissionPrintDocument({
      definition: { name: 'Registration', sections: [section('STUDENT')] },
      values: {},
      mode: 'blank',
      settings: {
        advanced: { header: { layout: { title: { x: 25, y: 48, width: 23, height: 18 } } } },
      },
    });
    const before = await artifact('position-before-settings', model);
    const settings = anchorAdmissionPrintHeader(model, branding);
    const after = await artifact('position-after-settings', {
      ...model,
      settings: {
        ...settings,
        layout: 'spacious',
        advanced: {
          ...settings.advanced,
          header: {
            ...settings.advanced?.header,
            backgroundColor: '#EAF4FF',
            address: false,
            writingAreas: { registrationNumber: { widthPercent: 75, style: 'boxes' } },
          },
          flow: { smartPageFitting: false },
        },
      },
    });
    const headerPosition = (output: typeof before) => {
      const item = output.pages[0].items.find(
        (entry) => 'str' in entry && entry.str === 'Registration'
      );
      expect(item).toBeDefined();
      return item && 'transform' in item ? item.transform.slice(4) : [];
    };
    expect(headerPosition(after)).toEqual(headerPosition(before));
    const { OPS } = await pdfjs();
    expect(
      after.pages[0].operators.fnArray.some(
        (op, index) =>
          op === OPS.setFillRGBColor &&
          String(after.pages[0].operators.argsArray[index][0]).toLowerCase() === '#eaf4ff'
      )
    ).toBe(true);
  }, 30000);
  it.each(['simple', 'boxed-grid', 'structured-classic', 'header-photo'] as const)(
    'keeps the photo and content in place when changing appearance on %s',
    async (template) => {
      const definition = {
        name: 'Registration',
        sections: [
          section('Student details', [
            question('NAME'),
            question('PHOTO', { validationJson: '{"format":"photo"}', displayOrder: 1 }),
          ]),
        ],
      };
      const withHeaderPhoto = template === 'header-photo';
      const settings = {
        template: withHeaderPhoto ? ('boxed-grid' as const) : template,
        ...(template === 'structured-classic' && { advanced: {} }),
        ...(withHeaderPhoto && { advanced: { photo: { placement: 'header-top-right' as const } } }),
      };
      const model = buildAdmissionPrintDocument({
        definition,
        values: {},
        mode: 'blank',
        settings,
      });
      const withoutBorder = await artifact(`without-border-${template}`, model);
      const withBorder = await artifact(`with-border-${template}`, {
        ...model,
        settings: {
          ...model.settings,
          advanced: {
            ...model.settings.advanced,
            border: { enabled: true, style: 'double', corners: 'rounded', inset: 25 },
          },
        },
      });
      expect(withoutBorder.texts[0]).toContain('Photograph');
      expect(withBorder.texts).toEqual(withoutBorder.texts);
      const textPositions = (output: typeof withBorder) =>
        output.pages.map((page) =>
          page.items.flatMap((item) =>
            'str' in item && item.str
              ? [
                  {
                    text: item.str,
                    transform: item.transform,
                    width: item.width,
                    height: item.height,
                  },
                ]
              : []
          )
        );
      expect(textPositions(withBorder)).toEqual(textPositions(withoutBorder));
      expect(withBorder.pages[0].operators.fnArray.length).toBeGreaterThan(
        withoutBorder.pages[0].operators.fnArray.length
      );
      const { OPS } = await pdfjs();
      await Promise.all(
        Object.entries(ADMISSION_PRINT_PALETTES).map(async ([palette, colors]) => {
          const recolored = await artifact(`palette-${palette}-${template}`, {
            ...model,
            settings: {
              ...model.settings,
              advanced: {
                ...model.settings.advanced,
                ...(palette !== 'school-blue' && {
                  border: { enabled: true, style: 'double', corners: 'rounded' },
                }),
                style: { palette: palette as keyof typeof ADMISSION_PRINT_PALETTES, ...colors },
              },
            },
          });
          expect(textPositions(recolored)).toEqual(textPositions(withoutBorder));
          const { fnArray, argsArray } = recolored.pages[0].operators;
          const printedColors = fnArray.flatMap((op, index) =>
            op === OPS.setFillRGBColor || op === OPS.setStrokeRGBColor
              ? [String(argsArray[index][0]).toLowerCase()]
              : []
          );
          expect(printedColors).toContain(colors.sectionFill.toLowerCase());
          expect(printedColors).toContain(colors.borderColor.toLowerCase());
          expect(printedColors).toContain(colors.textColor.toLowerCase());
        })
      );
    }
  );

  it('generates the recommended registration PDF directly from the starter', async () => {
    const form = { ...getNewAdmissionFormInitialValues(1), name: 'Student Registration Form' };
    const model = buildAdmissionPrintDocument({
      definition: form,
      values: {},
      mode: 'blank',
    });
    const result = await artifact('recommended-registration', model);
    expect(result.texts[0]).toContain('Student Registration Form');
    expect(result.texts[0]).toContain('Photograph');
    expect(result.texts[0]).toContain('Complete all required fields marked *.');
    expect(result.text).toContain('I confirm that the information provided is accurate.');
    expect(result.text).toContain('Parent');
    expect(result.text).not.toContain('Office signature');
  });

  it.each([false, true])(
    'prints the comma-separated address with positioned header %s',
    async (positioned) => {
      const model = buildAdmissionPrintDocument({
        definition: { name: 'Registration', sections: [section('STUDENT')] },
        values: {},
        mode: 'blank',
        settings: {
          advanced: {
            header: {
              addressLayout: 'horizontal',
              ...(positioned && { layout: { address: { x: 0, y: 14, width: 100, height: 10 } } }),
            },
          },
        },
      });
      const output = await artifact('horizontal-address', model);
      expect(output.text.replace(/\s+/g, ' ')).toContain('Complete campus address, Surat, Gujarat');
    }
  );

  it('prints independently moved header text at its saved coordinates', async () => {
    const build = (moved: boolean) =>
      buildAdmissionPrintDocument({
        definition: { name: 'Movable Form Title', sections: [section('STUDENT')] },
        values: {},
        mode: 'blank',
        settings: {
          advanced: {
            header: {
              alignment: 'left',
              layout: moved
                ? {
                    title: { x: 50, y: 18, width: 30, height: 12 },
                    schoolName: { x: 32, y: 0, width: 30, height: 12 },
                  }
                : undefined,
            },
          },
        },
      });
    const original = await artifact('header-preset', build(false));
    const revised = await artifact('header-custom', build(true));
    const getX = (output: typeof revised, text: string) => {
      const item = output.pages[0].items.find(
        (entry) => 'str' in entry && entry.str.includes(text)
      );
      if (!item || !('transform' in item))
        throw new Error(`Missing PDF text ${text}: ${output.text}`);
      return item.transform[4];
    };
    expect(revised.text.replace(/\s+/g, ' ')).toContain('Movable Form Title');
    expect(getX(revised, 'Movable') - getX(original, 'Movable')).toBeGreaterThan(150);
    expect(getX(revised, 'Example') - getX(original, 'Example')).toBeGreaterThan(80);
    expect(revised.text).toContain('NAME');
  }, 25000);

  it('shrinks unused space below a positioned header while keeping content below it', async () => {
    const model = buildAdmissionPrintDocument({
      definition: { name: 'Header Title', sections: [section('STUDENT')] },
      values: {},
      mode: 'blank',
      settings: {
        advanced: {
          header: {
            layout: {
              schoolName: { x: 0, y: 0, width: 40, height: 10 },
              address: { x: 0, y: 10, width: 40, height: 10 },
              title: { x: 0, y: 20, width: 40, height: 10 },
              registrationNumber: { x: 0, y: 30, width: 40, height: 10 },
              date: { x: 60, y: 30, width: 35, height: 10 },
            },
          },
        },
      },
    });
    const output = await artifact('compact-positioned-header', model);
    const y = (text: string) => {
      const item = output.pages[0].items.find(
        (entry) => 'str' in entry && entry.str.includes(text)
      );
      if (!item || !('transform' in item)) throw new Error(`Missing PDF text: ${text}`);
      return item.transform[5];
    };
    const gap = y('Header Title') - y('STUDENT');
    expect(gap).toBeGreaterThan(15);
    expect(gap).toBeLessThan(60);
  });

  it('reveals the changed section and field on page 3 in the generated PDF', async () => {
    const model = buildAdmissionPrintDocument({
      definition: {
        name: 'Registration',
        sections: [
          section('FIRST', [question('FIRST_NAME', { label: 'Student name' })], {
            name: 'Student details',
          }),
          section('SECOND', [question('FAMILY')], { displayOrder: 1 }),
          section('THIRD', [question('THIRD_NAME', { label: 'Student name' })], {
            name: 'Student details',
            displayOrder: 2,
          }),
        ],
      },
      values: {},
      mode: 'blank',
      settings: {
        advanced: { sections: { SECOND: { startNewPage: true }, THIRD: { startNewPage: true } } },
      },
    });
    const { locations } = await artifact('reveal-page-three', model, {}, [
      { destination: 'section:THIRD', text: ['Student details'] },
      {
        destination: 'field:THIRD:THIRD_NAME',
        text: ['Student name'],
        afterText: 'Student details',
      },
    ]);
    expect(locations).toMatchObject([{ page: 3 }, { page: 3 }]);
  });

  it.each(['A4', 'A5'] as const)(
    'fits a top-right photo beside the first-page title on %s',
    async (paperSize) => {
      const model = buildAdmissionPrintDocument({
        definition: {
          name: 'Registration header test',
          sections: [
            section('Student', [
              question('STUDENT_PHOTO', {
                label: 'Student header photo',
                bindingType: 0,
                bindingKey: 'Applicant.ProfilePhoto',
                validationJson: '{"format":"photo"}',
              }),
              question('STUDENT_NAME', { label: 'Student name' }),
            ]),
            section(
              'Family',
              [
                question('OTHER_PHOTO', {
                  label: 'Parent photo',
                  validationJson: '{"format":"photo"}',
                }),
              ],
              { displayOrder: 1 }
            ),
          ],
        },
        mode: 'blank',
        values: {},
        settings: {
          paperSize,
          showPhoto: true,
          showSignature: false,
          advanced: {
            photo: { placement: 'header-top-right', alignment: 'left', width: 35, height: 45 },
            header: { continuation: 'full' },
            sections: { FAMILY: { startNewPage: true } },
          },
        },
      });
      const result = await artifact(`header-photo-${paperSize}`, model, {
        ...branding,
        bannerUrl:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAGklEQVR4AWO8I6LxnwEJMDGgASYGNMDEgAYAifgCH8XBj9IAAAAASUVORK5CYII=',
      });
      const firstPage = result.pages[0];
      const textAt = (label: string) => {
        const item = firstPage.items.find((text) => 'str' in text && text.str.includes(label));
        if (!item || !('transform' in item)) throw new Error(`Missing "${label}" on page 1.`);
        return item;
      };
      const title = textAt('Registration header test');
      const photo = textAt('Student header photo');
      const registration = textAt('Registration No.');
      const name = textAt('Student name');
      const photoLeft = firstPage.viewport.width - ((12 + 35) * 72) / 25.4;
      expect(title.transform[4] + title.width).toBeLessThan(photoLeft);
      expect(photo.transform[4]).toBeGreaterThan(photoLeft);
      expect(photo.transform[5]).toBeGreaterThan(registration.transform[5]);
      expect(registration.transform[5]).toBeGreaterThan(name.transform[5]);
      expect(result.texts.slice(1).join(' ')).not.toContain('Student header photo');
      expect(result.texts.slice(1).join(' ')).toContain('Parent photo');
      expect(result.texts[0]).toContain('35 × 45 mm');
    }
  );

  it.each(['first', 'last', 'field', 'header-top-right'] as const)(
    'omits the %s photo space when no photo question is printable',
    async (placement) => {
      const result = await artifact(
        `no-configured-photo-${placement}`,
        buildAdmissionPrintDocument({
          definition: { name: 'Registration', sections: [section('Student')] },
          values: {},
          mode: 'blank',
          settings: {
            showPhoto: true,
            advanced: { photo: { placement, caption: 'Photo space sample' } },
          },
        })
      );
      expect(result.text).toContain('NAME');
      expect(result.text).not.toMatch(/Photograph|Photo space sample/);
    }
  );

  it('keeps photos from other steps out of a single-step PDF', async () => {
    const output = await artifact(
      'scoped-without-photo',
      buildAdmissionPrintDocument({
        definition: {
          name: 'Registration',
          sections: [
            section('Student'),
            section('Photo', [question('PHOTO', { validationJson: '{"format":"photo"}' })]),
          ],
        },
        values: {},
        mode: 'blank',
        stepKey: 'Student',
        settings: { advanced: { photo: { placement: 'header-top-right' } } },
      })
    );
    expect(output.text).toContain('NAME');
    expect(output.text).not.toContain('Photograph');
  });

  it('aligns or hides a printed photo space while keeping other questions', async () => {
    const definition = {
      name: 'Photo alignment',
      sections: [
        section('Student', [
          question('NAME'),
          question('PHOTO', { validationJson: '{"format":"photo"}' }),
        ]),
      ],
    };
    const render = (showPhoto: boolean, alignment: 'left' | 'center' | 'right') =>
      artifact(
        `photo-${alignment}-${showPhoto}`,
        buildAdmissionPrintDocument({
          definition,
          values: {},
          mode: 'blank',
          settings: {
            showPhoto,
            advanced: { photo: { alignment, caption: 'Photo space sample' } },
          },
        })
      );
    const captionPosition = async (alignment: 'left' | 'center' | 'right') => {
      const result = await render(true, alignment);
      const caption = result.pages[0].items.find(
        (item) => 'str' in item && item.str === 'Photo space sample'
      );
      if (!caption || !('transform' in caption))
        throw new Error('Photo caption was missing from the PDF.');
      return caption.transform[4];
    };
    const left = await captionPosition('left');
    const centre = await captionPosition('center');
    const right = await captionPosition('right');
    expect(left).toBeLessThan(centre);
    expect(centre).toBeLessThan(right);
    const hidden = await render(false, 'right');
    expect(hidden.text).not.toContain('Photo space sample');
    expect(hidden.text).toContain('NAME');
  });

  it('prints a configured photo independently of the signature area', async () => {
    const definition = {
      name: 'Independent photo and signature',
      sections: [section('Student', [question('PHOTO', { validationJson: '{"format":"photo"}' })])],
    };
    const render = (showPhoto: boolean, showSignature: boolean) =>
      artifact(
        `photo-signature-${showPhoto}-${showSignature}`,
        buildAdmissionPrintDocument({
          definition,
          values: {},
          mode: 'blank',
          settings: {
            showPhoto,
            showSignature,
            advanced: { photo: { caption: 'Photo space sample' } },
          },
        })
      );
    expect((await render(true, false)).text).toContain('Photo space sample');
    expect((await render(false, true)).text).not.toContain('Photo space sample');
  });

  it.each([
    ['first', 'full', [1]],
    ['selected', 'none', [2, 4]],
    ['selected', 'full', [1, 3]],
    ['every', 'compact', [1, 2, 3, 4]],
  ] as const)(
    'prints %s banner pages with a %s header',
    async (placement, continuation, expected) => {
      const pages = [1, 2, 3, 4];
      const model = buildAdmissionPrintDocument({
        definition: {
          name: 'Banner pages',
          sections: pages.map((page) =>
            section(`PAGE_${page}`, [question(`FIELD_${page}`)], { displayOrder: page })
          ),
        },
        values: {},
        mode: 'blank',
        settings: {
          showPhoto: false,
          showSignature: false,
          advanced: {
            branding: { bannerPlacement: placement, bannerPages: [...expected] },
            header: { continuation },
            sections: Object.fromEntries(
              pages.slice(1).map((page) => [`PAGE_${page}`, { startNewPage: true }])
            ),
          },
        },
      });
      const bannerUrl =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAGklEQVR4AWO8I6LxnwEJMDGgASYGNMDEgAYAifgCH8XBj9IAAAAASUVORK5CYII=';
      const output = await artifact(`banner-${placement}-${continuation}`, model, { bannerUrl });
      const { OPS } = await pdfjs();
      expect(output.pages).toHaveLength(4);
      expect(
        pages.filter((page) =>
          output.pages[page - 1].operators.fnArray.includes(OPS.paintImageXObject)
        )
      ).toEqual(expected);
    }
  );

  it('keeps a section heading with its first field when the photo and header consume space', async () => {
    const model = buildAdmissionPrintDocument({
      definition: {
        name: 'QA Printed Registration',
        sections: [
          section('Student Details', [
            question('FIRST_NAME', { label: 'First name' }),
            question('PHOTO', { displayOrder: 1, validationJson: '{"format":"photo"}' }),
          ]),
        ],
      },
      values: {},
      mode: 'blank',
      settings: {
        paperSize: 'A5',
        showPhoto: true,
        showSignature: false,
        advanced: {
          border: { enabled: true },
          header: { board: true, medium: true, class: true, academicYear: true },
          sections: { 'STUDENT DETAILS': { keepHeading: true } },
          fields: { FIRST_NAME: { width: 'full', writingLines: 6 } },
          content: {
            showInstructions: true,
            translations: { en: { instructions: 'Use BLOCK CAPITALS.' } },
          },
        },
      },
    });
    const result = await artifact('advanced-keep-section-heading', model);

    expect(result.pages.length).toBeGreaterThan(1);
    expect(result.texts.find((page) => page.includes('Student Details'))).toContain('First name');
  }, 30000);
  it('retains the school logo and a registration line on compact continuation pages', async () => {
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAGklEQVR4AWO8I6LxnwEJMDGgASYGNMDEgAYAifgCH8XBj9IAAAAASUVORK5CYII=';
    const model = buildAdmissionPrintDocument({
      definition: {
        name: 'Registration',
        sections: [
          section('STUDENT'),
          section('PARENT', [question('PARENT_NAME')], { displayOrder: 1 }),
        ],
      },
      values: {},
      mode: 'blank',
      settings: {
        showPhoto: false,
        showSignature: false,
        advanced: {
          header: { continuation: 'compact', registrationNumber: true },
          sections: { PARENT: { startNewPage: true } },
        },
      },
    });
    const result = await artifact('advanced-compact-header', model, { ...branding, logoUrl: png });

    expect(result.pages).toHaveLength(2);
    expect(result.texts[1]).toContain('Registration No.');
    expect(result.texts[1]).not.toContain('Complete campus address');
    expect(result.pages[1].operators.fnArray).toContain((await pdfjs()).OPS.paintImageXObject);
  }, 30000);
  it('keeps boxed rows from collapsing together at a tight page boundary', async () => {
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAGklEQVR4AWO8I6LxnwEJMDGgASYGNMDEgAYAifgCH8XBj9IAAAAASUVORK5CYII=';
    const fields = [
      ['First name', 'Applicant.FirstName'],
      ['Middle name', 'Applicant.MiddleName'],
      ['Last name', 'Applicant.LastName'],
      ['Date of birth', 'Applicant.DateOfBirth'],
      ['Gender', 'Applicant.Gender'],
    ];
    const model = buildAdmissionPrintDocument({
      definition: {
        name: 'Registration',
        fieldsPerRow: 2,
        sections: [
          section(
            'Student Details',
            fields.map(([label, bindingKey], index) =>
              question(`FIELD_${index}`, { label, bindingKey, bindingType: 0, displayOrder: index })
            )
          ),
        ],
      },
      values: {},
      mode: 'blank',
      settings: {
        paperSize: 'A5',
        template: 'boxed-grid',
        showPhoto: true,
        showSignature: false,
        advanced: {
          header: { board: true, medium: true, class: true, academicYear: true },
          fields: { FIELD_0: { width: 'full' } },
          content: {
            showInstructions: true,
            translations: { en: { instructions: 'Write clearly.' } },
          },
        },
      },
    });
    const result = await artifact('advanced-boxed-row-boundary', model, {
      ...branding,
      logoUrl: png,
    });
    const positions = result.pages.flatMap(({ items }, page) =>
      items.flatMap((item) => {
        if (!('str' in item)) return [];
        const matching = fields.find(([label]) => item.str.startsWith(label));
        return matching ? [{ label: matching[0], page, y: item.transform[5] }] : [];
      })
    );
    const [first, middle, , birth] = fields.map(([label]) =>
      positions.find((item) => item.label === label)!
    );
    expect(positions).toHaveLength(5);
    expect(middle.page > first.page || first.y - middle.y > 20).toBe(true);
    expect(birth.page > middle.page || middle.y - birth.y > 20).toBe(true);
  }, 30000);
  it('returns an actionable layout error rather than clipping an oversized A5 landscape header', async () => {
    const model = buildAdmissionPrintDocument({
      definition: { name: 'Registration', sections: [section('STUDENT')] },
      values: {},
      mode: 'blank',
      settings: {
        paperSize: 'A5',
        showPhoto: false,
        advanced: {
          paper: { orientation: 'landscape' },
          header: {
            phone: true,
            email: true,
            website: true,
            board: true,
            medium: true,
            class: true,
            academicYear: true,
            subtitle: 'Detailed registration for the upcoming academic session',
          },
        },
      },
    });
    const longBranding = {
      ...branding,
      schoolName: 'Example International Senior Secondary School and Learning Institute',
      addressLines: Array.from(
        { length: 6 },
        () =>
          'A long complete persisted institute address with street, building, location, district and postal details.'
      ),
    };
    await expect(
      createAdmissionFormPdfBlob(model, longBranding, path.resolve('public/fonts'))
    ).rejects.toMatchObject({
      name: 'AdmissionPrintLayoutError',
      message: expect.stringContaining('Choose a larger paper'),
    });
  }, 30000);
  it('honors table-heading opt-out and a last-page-only footer without losing rows', async () => {
    const model = buildAdmissionPrintDocument({
      definition: {
        name: 'Registration',
        sections: [
          section(
            'FAMILY',
            [question('PERSON', { label: 'Person name', helpText: 'Unique table help' })],
            { isRepeatable: true, minEntries: 1 }
          ),
        ],
      },
      values: {
        PERSON: JSON.stringify(Array.from({ length: 45 }, (_, index) => `Person ${index + 1}`)),
      },
      mode: 'filled',
      settings: {
        showPhoto: false,
        showSignature: false,
        advanced: {
          sections: { FAMILY: { repeatTableHeadings: false } },
          fields: { PERSON: { showHelp: true } },
          footer: { placement: 'last' },
          border: { enabled: true, placement: 'first' },
          flow: { sectionNumbers: false },
        },
      },
    });
    const result = await artifact('advanced-table-headings-once', model);
    expect(result.pages.length).toBeGreaterThan(1);
    expect(result.text.match(/Person name/g)).toHaveLength(1);
    expect(result.text).toContain('Unique table help');
    expect(result.text.match(/Person \d+(?!\d)/g)).toHaveLength(45);
    expect(result.texts.slice(0, -1).every((text) => !/Page \d+ of/.test(text))).toBe(true);
    expect(result.texts.at(-1)).toContain(`Page ${result.pages.length} of ${result.pages.length}`);
  }, 30000);
  it.each(['first', 'last', 'field'] as const)(
    'keeps all configured %s photographs and honors saved-photo suppression',
    async (placement) => {
      const image =
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAGklEQVR4AWO8I6LxnwEJMDGgASYGNMDEgAYAifgCH8XBj9IAAAAASUVORK5CYII=';
      const module = await pdfjs();
      await [true, false].reduce(async (previous, useSaved) => {
        await previous;
        const model = buildAdmissionPrintDocument({
          definition: {
            name: 'Registration',
            fieldsPerRow: 4,
            sections: [
              section('STUDENT', [
                question('PHOTO', {
                  label: 'Student photograph',
                  validationJson: '{"format":"photo"}',
                }),
                question('PARENT_PHOTO', {
                  label: 'Parent photograph',
                  validationJson: '{"format":"photo"}',
                  displayOrder: 1,
                }),
              ]),
            ],
          },
          values: { PHOTO: JSON.stringify(image), PARENT_PHOTO: JSON.stringify(image) },
          mode: 'filled',
          settings: {
            showSignature: false,
            advanced: {
              photo: {
                placement,
                width: 30,
                height: 35,
                useSaved,
                caption: 'Configured photograph',
              },
            },
          },
        });
        const result = await artifact(`advanced-photo-${placement}-${useSaved}`, model);
        const imageCount = result.pages.flatMap((page) =>
          page.operators.fnArray.filter((operation) =>
            [module.OPS.paintImageXObject, module.OPS.paintInlineImageXObject].includes(operation)
          )
        ).length;
        expect(imageCount).toBe(useSaved ? 2 : 0);
        expect(result.text.includes('30 × 35 mm')).toBe(!useSaved);
        expect(
          result.text
            .replace(/-\s/g, '')
            .replace(/\s/g, '')
            .match(/Configuredphotograph/g)
        ).toHaveLength(2);
        expect(result.pages).toHaveLength(1);
        expect(result.text.includes('STUDENT')).toBe(placement === 'field');
      }, Promise.resolve());
    },
    30000
  );

  it('positions resized branding assets in the shared band and preserves long metadata without body/footer overlap', async () => {
    const red =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAGklEQVR4AWO8I6LxnwEJMDGgASYGNMDEgAYAifgCH8XBj9IAAAAASUVORK5CYII=';
    const blue =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAGklEQVR4AWMUcbvznwEJMDGgASYGNMDEgAYAkDgCPdM8czMAAAAASUVORK5CYII=';
    const model = buildAdmissionPrintDocument({
      definition: { name: 'Registration', sections: [section('STUDENT')] },
      values: { NAME: '"Saved name"' },
      mode: 'filled',
      registrationNumber: 'REG-2026-0017',
      settings: {
        showPhoto: false,
        advanced: {
          branding: {
            logo: { x: 80, y: 0, width: 20, height: 100, lockAspectRatio: true },
            banner: { x: 0, y: 0, width: 70, height: 100, lockAspectRatio: false },
          },
          border: { enabled: true, style: 'double', corners: 'rounded' },
          style: { palette: 'school-blue' },
        },
      },
    });
    const result = await artifact('advanced-assets-long-branding', model, {
      ...branding,
      schoolName: 'Example International Senior Secondary School and Learning Institute',
      addressLines: [
        'First floor educational campus',
        'Near the Science Centre',
        'Building and wing details',
        'Surat, Gujarat, 395006',
        'India',
      ],
      logoUrl: red,
      bannerUrl: blue,
    });
    const module = await pdfjs();
    expect(result.pages).toHaveLength(1);
    expect(
      result.pages[0].operators.fnArray.filter((operation) =>
        [module.OPS.paintImageXObject, module.OPS.paintInlineImageXObject].includes(operation)
      )
    ).toHaveLength(2);
    expect(result.text).toContain('India');
    expect(result.text).toContain('Saved name');
    const { items } = result.pages[0];
    const india = items.find((item) => 'str' in item && item.str === 'India');
    const field = items.find((item) => 'str' in item && item.str === 'NAME *');
    expect(
      india && field && 'transform' in india && 'transform' in field
        ? india.transform[5] - field.transform[5]
        : -1
    ).toBeGreaterThan(35);
  }, 30000);
  it('keeps the last-page footer with office-use content when its separate page overflows', async () => {
    const model = buildAdmissionPrintDocument({
      definition: { name: 'Registration', sections: [section('STUDENT')] },
      values: {},
      mode: 'blank',
      settings: {
        paperSize: 'LETTER',
        template: 'boxed-grid',
        showPhoto: false,
        advanced: {
          paper: {
            orientation: 'landscape',
            margins: { top: 18, left: 12, bottom: 12, right: 12 },
          },
          border: {
            enabled: true,
            style: 'double',
            inset: 9,
            thickness: 'medium',
            corners: 'rounded',
          },
          style: { baseSize: 11, titleSize: 19, fontFamily: 'serif' },
          header: {
            continuation: 'full',
            title: 'Print Audit Registration',
            subtitle: 'Print audit subtitle',
            email: true,
            phone: true,
            board: true,
            medium: true,
            class: true,
            academicYear: true,
          },
          footer: { placement: 'last', schoolName: true, formTitle: true },
          content: {
            showOfficeUse: true,
            officePlacement: 'separate-page',
            signatureDate: true,
            signaturePlacement: 'separate-page',
            documentChecks: true,
            remarks: true,
            verificationDate: true,
            stamp: true,
            translations: { en: { checklist: ['Audit birth certificate'] } },
          },
        },
      },
    });
    const image =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAGklEQVR4AWO8I6LxnwEJMDGgASYGNMDEgAYAifgCH8XBj9IAAAAASUVORK5CYII=';
    const result = await artifact('advanced-office-footer', model, {
      ...branding,
      logoUrl: image,
      bannerUrl: image,
    });

    expect(result.text).toContain('For office use only');
    ['Audit birth certificate', 'Remarks', 'Verification date', 'School stamp'].forEach((label) =>
      expect(result.text.split(label)).toHaveLength(2)
    );
    expect(result.texts.at(-1)).toContain('School stamp');
    expect(result.texts.at(-1)).toContain(`Page ${result.pages.length} of ${result.pages.length}`);
  }, 30000);

  it('prints separate instructions, requested section breaks, checklist, signatures and office pages without empty pages', async () => {
    const model = buildAdmissionPrintDocument({
      definition: {
        name: 'Registration',
        sections: [section('STUDENT'), section('SECOND', [question('DOB')], { displayOrder: 1 })],
      },
      values: {},
      mode: 'blank',
      settings: {
        showPhoto: false,
        advanced: {
          header: { continuation: 'none' },
          footer: { placement: 'first' },
          sections: { SECOND: { startNewPage: true } },
          content: {
            showInstructions: true,
            instructionsPlacement: 'separate-page',
            showChecklist: true,
            checklistPlacement: 'separate-page',
            showDeclaration: true,
            signaturePlacement: 'separate-page',
            showOfficeUse: true,
            officePlacement: 'separate-page',
            translations: {
              en: {
                instructions: 'Instruction page only',
                checklist: ['Configured document'],
                declaration: 'Configured declaration text',
              },
            },
          },
        },
      },
    });
    const result = await artifact('advanced-separate-pages', model);
    expect(result.pages).toHaveLength(6);
    [
      'Instruction page only',
      'STUDENT',
      'SECOND',
      'Configured document',
      'Parent signature',
      'For office use only',
    ].forEach((copy, index) => expect(result.texts[index]).toContain(copy));
    expect(result.texts[0]).toContain('Page 1 of 6');
    expect(
      result.texts
        .slice(1)
        .every((text) => !text.includes('Example Institute') && !/Page \d/.test(text))
    ).toBe(true);
  }, 30000);

  it('repeats long table headings only on their table pages and keeps every repeated answer', async () => {
    const model = buildAdmissionPrintDocument({
      definition: {
        name: 'Registration',
        sections: [
          section(
            'FAMILY',
            [
              question('PERSON', { label: 'Person name' }),
              question('RELATION', { label: 'Relationship', displayOrder: 1 }),
            ],
            { isRepeatable: true, minEntries: 1 }
          ),
          section('FINAL', [question('NOTE', { label: 'Final note' })], { displayOrder: 1 }),
        ],
      },
      values: {
        PERSON: JSON.stringify(Array.from({ length: 45 }, (_, index) => `Person ${index + 1}`)),
        RELATION: JSON.stringify(Array.from({ length: 45 }, () => 'Relative')),
        NOTE: '"Final answer"',
      },
      mode: 'filled',
      settings: {
        showPhoto: false,
        showSignature: false,
        advanced: {
          sections: { FAMILY: { repeatTableHeadings: true } },
          border: { enabled: true },
        },
      },
    });
    const result = await artifact('advanced-repeat-table', model);
    expect(result.pages.length).toBeGreaterThan(2);
    const tablePages = result.texts.filter((text) => /Person \d/.test(text));
    expect(tablePages.length).toBeGreaterThan(1);
    expect(tablePages[0]).not.toContain('FAMILY (continued)');
    expect(tablePages.slice(1).every((text) => text.includes('FAMILY (continued)'))).toBe(true);
    expect(
      tablePages.every((text) => text.includes('Person name') && text.includes('Relationship'))
    ).toBe(true);
    expect(result.texts.at(-1)).toContain('Final answer');
    expect(result.texts.at(-1)).not.toContain('Person name');
    expect(result.text.match(/Person \d+(?!\d)/g)).toHaveLength(45);
  }, 30000);

  it.each(['gu', 'hi'] as const)(
    'prints configured %s instructions/declaration and complete non-Latin answers with serif preference',
    async (language) => {
      const name = language === 'gu' ? 'દીપ્તિ શાહ' : 'दीप्ति शाह';
      const instructions =
        language === 'gu' ? 'વિગતો સ્પષ્ટ અક્ષરે લખો.' : 'विवरण स्पष्ट अक्षरों में लिखें।';
      const declaration = language === 'gu' ? 'આપેલ વિગતો સાચી છે.' : 'दी गई जानकारी सही है।';
      const model = buildAdmissionPrintDocument({
        definition: { name: 'Registration', sections: [section('STUDENT')] },
        values: { NAME: JSON.stringify(name) },
        mode: 'filled',
        language,
        settings: {
          showPhoto: false,
          advanced: {
            style: { fontFamily: 'serif' },
            content: {
              showInstructions: true,
              showDeclaration: true,
              translations: { [language]: { instructions, declaration } },
            },
          },
        },
      });
      const result = await artifact(`advanced-language-${language}`, model);
      expect(result.pages).toHaveLength(1);
      expect(model.steps[0].sections[0].entries[0].fields[0].value).toBe(name);
      // Indic PDF extraction can reorder shaped pre-base vowel marks; raster review verifies names.
      expect(result.text).toContain(language === 'gu' ? 'શાહ' : 'सही');
      expect(result.text).toContain(language === 'gu' ? 'અક્ષરે' : 'अक्षरों');
      expect(result.text).toContain(language === 'gu' ? 'સાચી' : 'सही');
      expect(result.text).not.toContain('\ufffd');
    },
    30000
  );

  it('prints formatted instructions before the selected section', async () => {
    const translation = {
      instructions: 'Legacy text',
      instructionsHtml:
        '<p>Use <strong>black ink</strong>.</p><ol><li><p><em>Write clearly.</em></p></li><li><p><u>Bring records.</u></p></li></ol><script>hidden</script>',
    };
    const model = buildAdmissionPrintDocument({
      definition: {
        name: 'Registration',
        sections: [
          section('EARLIER'),
          section('STUDENT', [question('FULL_NAME')], { displayOrder: 1 }),
        ],
      },
      values: {},
      mode: 'blank',
      settings: {
        advanced: {
          content: {
            showInstructions: true,
            instructionsPlacement: 'section',
            instructionSection: 'STUDENT',
            translations: { en: translation },
          },
        },
      },
    });
    const result = await artifact('formatted-print-instructions', model);
    expect(result.text).toMatch(
      /EARLIER.*Use\s+black ink.*1\.\s+Write clearly.*2\.\s+Bring records.*STUDENT/
    );
    const printFont = (value: string) => {
      const item = result.pages[0].items.find((part) => 'str' in part && part.str.includes(value));
      return item && 'fontName' in item ? item.fontName : null;
    };
    expect(printFont('black ink')).not.toBe(printFont('Use'));
    expect(printFont('Write clearly')).not.toBe(printFont('Use'));
    expect(result.text).not.toMatch(/Legacy text|hidden|<strong>/);
  }, 30000);

  it('prints each writing instruction as a separate bullet and uses uploaded signature images', async () => {
    const signature =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
    const model = buildAdmissionPrintDocument({
      definition: { name: 'Registration', sections: [section('STUDENT')] },
      values: {},
      mode: 'blank',
      settings: {
        advanced: {
          content: {
            showInstructions: true,
            translations: { en: { instructions: 'Use black ink.\nWrite clearly.' } },
            parentSignatureImage: signature,
            officeSignatureImage: signature,
          },
        },
      },
    });
    const result = await artifact('instruction-list-signature-images', model);
    expect(result.text).toContain('Use black ink.');
    expect(result.text).toContain('Write clearly.');
    expect(result.text.match(/•/g)).toHaveLength(2);
    const pdf = await pdfjs();
    const imageCount = result.pages[0].operators.fnArray.filter((operation) =>
      [pdf.OPS.paintImageXObject, pdf.OPS.paintInlineImageXObject].includes(operation)
    );
    expect(imageCount.length).toBeGreaterThanOrEqual(2);
  }, 30000);
  it('prints custom handwritten lines on their configured signature page', async () => {
    const model = buildAdmissionPrintDocument({
      definition: { name: 'Registration', sections: [section('STUDENT')] },
      values: {},
      mode: 'blank',
      settings: {
        advanced: {
          content: {
            parentSignature: false,
            officeSignature: false,
            signaturePlacement: 'separate-page',
            translations: {
              en: { customSignatureLabels: [' Principal signature ', '', 'Student signature'] },
            },
          },
        },
      },
    });
    const result = await artifact('custom-handwritten-signatures', model);
    expect(result.texts.at(-1)).toContain('Principal signature');
    expect(result.texts.at(-1)).toContain('Student signature');
    expect(result.text).not.toContain('Parent signature');
    expect(result.text).not.toContain('School office signature');
    expect(result.texts[0]).not.toContain('Principal signature');
  }, 30000);
  it('prints instruction typography at the selected sizes', async () => {
    const model = buildAdmissionPrintDocument({
      definition: { name: 'Registration', sections: [section('STUDENT')] },
      values: {},
      mode: 'blank',
      settings: {
        advanced: {
          content: {
            showInstructions: true,
            instructionHeadingSize: '16',
            instructionTextSize: '14',
            instructionTextWeight: 'bold',
            instructionTextColor: 'gray',
            translations: { en: { instructions: 'Use black ink.' } },
          },
        },
      },
    });
    const result = await artifact('instruction-typography', model);
    const items = result.pages.flatMap((page) => page.items);
    const heading = items.find((item) => 'str' in item && item.str === 'Instructions');
    const instruction = items.find((item) => 'str' in item && item.str.includes('Use black ink.'));
    expect(heading && 'transform' in heading ? Math.abs(heading.transform[3]) : 0).toBeCloseTo(16);
    expect(
      instruction && 'transform' in instruction ? Math.abs(instruction.transform[3]) : 0
    ).toBeCloseTo(14);
  }, 30000);
  it.each(
    (['A4', 'A5', 'LETTER', 'LEGAL'] as const).flatMap((paperSize, index) =>
      (['portrait', 'landscape'] as const).map((orientation) => ({
        paperSize,
        orientation,
        template: (['simple', 'boxed-grid', 'structured-classic'] as const)[index % 3],
      }))
    )
  )(
    'prints $paperSize $orientation $template with the selected paper geometry and continuous registration number',
    async ({ paperSize, orientation, template }) => {
      const model = buildAdmissionPrintDocument({
        definition: { name: 'Registration', sections: [section('STUDENT')] },
        values: { NAME: '"Aanya"' },
        mode: 'filled',
        registrationNumber: 'REG-2026-0017',
        settings: {
          template,
          paperSize,
          showPhoto: false,
          advanced: { paper: { orientation }, border: { enabled: true, style: 'double' } },
        },
      });
      const result = await artifact(`advanced-${paperSize}-${orientation}-${template}`, model);
      const sizes = {
        A4: [595.28, 841.89],
        A5: [419.53, 595.28],
        LETTER: [612, 792],
        LEGAL: [612, 1008],
      };
      const size = orientation === 'portrait' ? sizes[paperSize] : [...sizes[paperSize]].reverse();
      expect(result.pages).toHaveLength(1);
      expect(result.pages[0].viewport.width).toBeCloseTo(size[0], 0);
      expect(result.pages[0].viewport.height).toBeCloseTo(size[1], 0);
      expect(result.text).toContain('Registration No.');
      expect(result.text).toContain('REG-2026-0017');
      expect(result.text).toContain('Aanya');
    },
    30000
  );

  it.each(['blank', 'filled'] as const)(
    'applies configured content, field controls, blank rows and custom footer to %s copies',
    async (mode) => {
      const advanced: AdmissionPrintAdvancedSettings = {
        header: {
          phone: true,
          email: true,
          website: true,
          title: 'School registration',
          subtitle: 'Academic session',
          board: true,
          medium: true,
          class: true,
          academicYear: true,
        },
        fields: {
          NAME: {
            showRequired: false,
            showHelp: true,
            answerStyle: 'line',
            labelPosition: 'inline',
            width: 'full',
          },
        },
        sections: { FAMILY: { blankRows: 3, columns: 2 } },
        footer: {
          alignment: 'center',
          registrationReference: true,
          schoolName: true,
          formTitle: true,
        },
        content: {
          showInstructions: true,
          showChecklist: true,
          showDeclaration: true,
          showOfficeUse: true,
          signatureDate: true,
          translations: {
            en: {
              instructions: 'Write clearly in capital letters.',
              checklist: ['Birth certificate', 'Address proof'],
              declaration: 'I confirm the details entered are correct.',
              parentLabel: 'Parent approval',
              officeLabel: 'Office approval',
            },
          },
        },
        copies: { unanswered: 'dash', selectedChoices: 'mark' },
      };
      const model = buildAdmissionPrintDocument({
        definition: {
          name: 'Registration',
          sections: [
            section('STUDENT', [
              question('NAME', { helpText: 'Use the legal name' }),
              question('CHOICE', {
                fieldType: 6,
                displayOrder: 1,
                optionsJson: '[{"value":"a","label":"Option A"},{"value":"b","label":"Option B"}]',
              }),
            ]),
            section('FAMILY', [question('RELATIVE')], {
              displayOrder: 1,
              isRepeatable: true,
              minEntries: 1,
            }),
          ],
        },
        values: { NAME: '"Aanya"', CHOICE: '"b"', RELATIVE: '["One","Two"]' },
        mode,
        registrationNumber: 'REG-17',
        academicDetails: {
          board: 'CBSE',
          medium: 'English',
          class: 'Class 1',
          academicYear: '2026-2027',
        },
        settings: { template: 'boxed-grid', showPhoto: false, advanced },
      });
      const result = await artifact(`advanced-content-${mode}`, model);
      [
        'School registration',
        'Academic session',
        'school@example.test',
        'Write clearly in capital letters.',
        'Birth certificate',
        'Address proof',
        'I confirm the details entered are correct.',
        'Use the legal name',
        'Parent approval',
        'Office approval',
        'For office use only',
        'Verification date',
        'School stamp',
      ].forEach((copy) => expect(result.text).toContain(copy));
      expect(result.text).not.toContain('NAME *');
      expect(result.text).toContain('Option A');
      expect(result.text).toContain('Option B');
      expect(result.text.includes('CBSE')).toBe(mode === 'filled');
      expect(
        model.steps.flatMap((step) => step.sections).find((part) => part.code === 'FAMILY')?.entries
      ).toHaveLength(mode === 'blank' ? 3 : 2);
      expect(result.text.match(/RELATIVE \*/g)).toHaveLength(1);
      if (mode === 'filled') {
        expect(result.text).toContain('One');
        expect(result.text).toContain('Two');
      }
      expect(result.text.includes('Aanya')).toBe(mode === 'filled');
    },
    30000
  );

  it.each(['blank', 'filled'] as const)(
    'preserves every %s entry when a full school header leaves no space under a repeated table heading',
    async (mode) => {
      const names = Array.from({ length: 10 }, (_, index) => `QA Relative Answer ${index + 1}.`);
      const model = buildAdmissionPrintDocument({
        definition: {
          name: 'Registration',
          sections: [
            section('STUDENT'),
            section(
              'RELATIVES',
              [
                question('PERSON', { helpText: 'guidance '.repeat(67) }),
                question('RELATION', { displayOrder: 1 }),
                question('AGE', { displayOrder: 2 }),
              ],
              { displayOrder: 1, isRepeatable: true, minEntries: 2, entryLabel: 'Relative' }
            ),
          ],
        },
        values: mode === 'filled' ? { PERSON: JSON.stringify(names) } : {},
        mode,
        settings: {
          paperSize: 'A5',
          showPhoto: false,
          showSignature: false,
          advanced: {
            header: { continuation: 'full' },
            fields: { PERSON: { showHelp: true } },
            sections: { RELATIVES: { blankRows: 10, repeatTableHeadings: true } },
          },
        },
      });

      const result = await artifact(`advanced-full-header-with-tall-table-heading-${mode}`, model, {
        schoolName: 'DDVS',
        addressLines: ['Surat, Gujarat 395010', 'India'],
      });

      expect(result.pages.length).toBeGreaterThan(1);
      expect(result.texts.every((page) => page.includes('Surat, Gujarat 395010'))).toBe(true);
      expect(result.text.match(/Relative \d+/g)).toEqual(
        Array.from({ length: 10 }, (_, index) => `Relative ${index + 1}`)
      );
      expect(result.text.match(/PERSON \*/g)).toHaveLength(10);
      expect(names.filter((name) => result.text.includes(name))).toEqual(
        mode === 'filled' ? names : []
      );
    },
    30000
  );

  it.each(['compact', 'full', 'none'] as const)(
    'uses the %s continuation header, per-page border/footer and preserves every long answer',
    async (continuation) => {
      const model = buildAdmissionPrintDocument({
        definition: {
          name: 'Registration',
          fieldsPerRow: 1,
          sections: [
            section(
              'LONG',
              Array.from({ length: 25 }, (_, index) =>
                question(`QUESTION_${index}`, { fieldType: 1, displayOrder: index })
              )
            ),
          ],
        },
        values: Object.fromEntries(
          Array.from({ length: 25 }, (_, index) => [
            `QUESTION_${index}`,
            JSON.stringify(`Answer ${index}. ${'Complete answer remains visible. '.repeat(12)}`),
          ])
        ),
        mode: 'filled',
        settings: {
          template: 'structured-classic',
          showPhoto: false,
          advanced: {
            header: { continuation, email: true },
            border: { enabled: true, placement: 'every' },
            footer: { pageNumbers: true },
          },
        },
      });
      const result = await artifact(`advanced-continuation-${continuation}`, model);
      expect(result.pages.length).toBeGreaterThan(2);
      expect(result.text.match(/QUESTION_\d+/g)).toHaveLength(25);
      const body = result.texts
        .map((text) =>
          text.replace(
            /Example Institute|Complete campus address|Surat, Gujarat|school@example.test|Registration No\.|Registration|Date|Page \d+ of \d+/g,
            ''
          )
        )
        .join('')
        .replace(/[-\s]/g, '');
      expect(body.match(/Completeanswerremainsvisible\./g)).toHaveLength(300);
      expect(result.text.match(/school@example\.test/g)).toHaveLength(
        continuation === 'full' ? result.pages.length : 1
      );
      result.texts.forEach((text, index) =>
        expect(text).toContain(`Page ${index + 1} of ${result.pages.length}`)
      );
      if (continuation === 'none')
        expect(result.texts.slice(1).every((text) => !text.includes('Example Institute'))).toBe(
          true
        );
    },
    30000
  );
});
