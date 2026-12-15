import type { Point, Handle } from 'src/components/identity-card-designer/editor/gesture-geometry';
import type {
  CertificateDesign,
  CertificateDesignElement,
} from 'src/redux/student/records/student-certificate-design-api';

import { A4_WIDTH_MM, A4_HEIGHT_MM } from 'src/components/identity-card-designer/geometry';
import { transformGesture } from 'src/components/identity-card-designer/editor/gesture-geometry';

export const blockLabels: Record<CertificateDesignElement['kind'], string> = {
  title: 'Certificate title',
  message: 'Certificate message',
  particulars: 'Student particulars',
  metadata: 'Certificate number and issue date',
  schoolName: 'School name and address',
  logo: 'School logo',
  banner: 'School banner',
  signatory: 'Authorised signatory',
  text: 'Text block',
  border: 'Page border',
};

export const editableTextKinds: CertificateDesignElement['kind'][] = ['message', 'text'];

export const customParticularFields = ['GRNo', 'Class', 'Division', 'AcademicYear'];

export const defaultParticularText =
  'GR number: {{GRNo}}\nClass: {{Class}}\nDivision: {{Division}}\nAcademic year: {{AcademicYear}}';

export function pageSize(orientation: CertificateDesign['orientation']) {
  return orientation === 'portrait'
    ? { width: A4_WIDTH_MM, height: A4_HEIGHT_MM }
    : { width: A4_HEIGHT_MM, height: A4_WIDTH_MM };
}

export function measurementLimits(
  block: CertificateDesignElement,
  page: ReturnType<typeof pageSize>
) {
  const max = (value: number) => Math.floor((value + 0.000001) * 100) / 100;
  return {
    x: { min: 0, max: max(page.width - block.width) },
    y: { min: 0, max: max(page.height - block.height) },
    width: { min: 1, max: max(page.width - block.x) },
    height: { min: 1, max: max(page.height - block.y) },
    fontSize: { min: 8, max: 40 },
  };
}

export function resetPageLayout(design: CertificateDesign, starter: CertificateDesign) {
  return addBrandingBlocks(
    {
      ...starter,
      elements: starter.elements.map((block) => {
        if (block.kind !== 'message' && block.kind !== 'particulars') return block;
        const current = design.elements.find((element) => element.kind === block.kind);
        return { ...block, text: current?.text };
      }),
    },
    design.brandingMode
  );
}

export function transformBlock(
  block: CertificateDesignElement,
  delta: Point,
  handle: Handle,
  page: ReturnType<typeof pageSize>
): CertificateDesignElement {
  const { x, y, w, h } = transformGesture(
    {
      id: block.id,
      type: 'text',
      x: block.x,
      y: block.y,
      w: block.width,
      h: block.height,
      z: 0,
      visible: true,
    },
    delta,
    handle,
    {
      ...page,
      widthMm: page.width,
      heightMm: page.height,
      orientation: page.width > page.height ? 'Horizontal' : 'Vertical',
      backgroundColor: '',
      themeColor: '',
      front: { elements: [] },
    },
    true
  );
  return { ...block, x, y, width: w, height: h };
}

export function changeOrientation(
  design: CertificateDesign,
  orientation: CertificateDesign['orientation']
): CertificateDesign {
  if (orientation === design.orientation) return design;
  const page = pageSize(design.orientation);
  const next = pageSize(orientation);
  return {
    ...design,
    orientation,
    elements: design.elements.map((block) => ({
      ...block,
      x: (block.x * next.width) / page.width,
      y: (block.y * next.height) / page.height,
      width: (block.width * next.width) / page.width,
      height: (block.height * next.height) / page.height,
    })),
  };
}

export function isVisibleBlock(
  block: CertificateDesignElement,
  mode: CertificateDesign['brandingMode']
) {
  if (block.kind === 'logo') return mode === 'logo' || mode === 'both';
  if (block.kind === 'banner') return mode === 'banner' || mode === 'both';
  return true;
}

export function addBrandingBlocks(
  design: CertificateDesign,
  brandingMode: CertificateDesign['brandingMode']
): CertificateDesign {
  const { width } = pageSize(design.orientation);
  const brandingBlocks: CertificateDesignElement[] = [
    {
      id: 'school-logo',
      kind: 'logo',
      x: 12,
      y: 12,
      width: 20,
      height: 20,
      align: 'center',
      fontSize: 12,
    },
    {
      id: 'school-banner',
      kind: 'banner',
      x: 40,
      y: 12,
      width: width - 52,
      height: 20,
      align: 'center',
      fontSize: 12,
    },
  ];
  return {
    ...design,
    brandingMode,
    elements: [
      ...design.elements,
      ...brandingBlocks.filter(
        (block) =>
          isVisibleBlock(block, brandingMode) &&
          !design.elements.some((item) => item.kind === block.kind)
      ),
    ],
  };
}

export function validCertificateBounds(design: CertificateDesign) {
  const page = pageSize(design.orientation);
  return design.elements.every(
    (block) =>
      [block.x, block.y, block.width, block.height, block.fontSize].every(Number.isFinite) &&
      block.x >= 0 &&
      block.y >= 0 &&
      block.width >= 1 &&
      block.height >= 1 &&
      block.x + block.width <= page.width + 0.000001 &&
      block.y + block.height <= page.height + 0.000001 &&
      block.fontSize >= 8 &&
      block.fontSize <= 40
  );
}
