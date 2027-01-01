import DOMPurify from 'dompurify';

import { editorClasses } from 'src/components/editor/classes';

const editorListClasses = new Set<string>([
  editorClasses.content.bulletList,
  editorClasses.content.orderedList,
  editorClasses.content.listItem,
]);

function formattingStyle(style: string) {
  const declarations: string[] = [];
  style.split(';').forEach((declaration) => {
    const [property, value, ...extra] = declaration.split(':');
    if (value === undefined || extra.length) return;
    const name = property.trim().toLowerCase();
    const text = value.trim().toLowerCase();
    const alignment = name === 'text-align' && /^(left|right|center|justify|start|end)$/.test(text);
    const color =
      (name === 'color' || name === 'background-color') &&
      /^(?:[a-z]+|#[0-9a-f]{3,8}|rgba?\([0-9.,% /]+\))$/.test(text);
    if (alignment || color) declarations.push(`${name}: ${text}`);
  });
  return declarations.join('; ');
}

function createSanitizer() {
  const purifier = DOMPurify(window);
  purifier.addHook('uponSanitizeAttribute', (_, attribute) => {
    if (attribute.attrName === 'style') {
      attribute.attrValue = formattingStyle(attribute.attrValue);
      attribute.keepAttr = Boolean(attribute.attrValue);
    }
    if (attribute.attrName === 'class') {
      attribute.attrValue = attribute.attrValue
        .split(/\s+/)
        .filter((name) => editorListClasses.has(name))
        .join(' ');
      attribute.keepAttr = Boolean(attribute.attrValue);
    }
  });
  return purifier;
}

let sanitizer: ReturnType<typeof createSanitizer> | undefined;

export const sanitizeHtml = (html: string | undefined | null): string => {
  if (typeof window === 'undefined') return '';
  sanitizer ??= createSanitizer();
  if (!sanitizer.isSupported) return '';

  return sanitizer.sanitize(html ?? '', {
    ALLOWED_TAGS: [
      'b',
      'i',
      'u',
      'strong',
      'em',
      'p',
      'br',
      'ul',
      'ol',
      'li',
      'h1',
      'h2',
      'h3',
      'span',
    ],
    ALLOWED_ATTR: ['class', 'style'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
};
