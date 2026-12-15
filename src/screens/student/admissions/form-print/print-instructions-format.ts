import type { DefaultTreeAdapterTypes } from 'parse5';

import { parseFragment } from 'parse5';
import { MAX_ADMISSION_PRINT_INSTRUCTIONS_HTML_LENGTH } from 'src/redux/student/admissions/admission-form-print-settings';

type Node = DefaultTreeAdapterTypes.ChildNode;
type Marks = { bold?: boolean; italic?: boolean; underline?: boolean };
type InstructionRun = Marks & { text: string };
type InstructionRow = { runs: InstructionRun[]; depth: number; marker?: string };

const ignoredTags = new Set(['script', 'style', 'iframe', 'object', 'template', 'svg', 'math']);

const legacyItems = (instructions?: string) =>
  (instructions ?? '')
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);

export function getPrintInstructionsEditorValue(html?: string, instructions?: string) {
  if (html != null) return html;
  const items = legacyItems(instructions).map((item) => {
    const escaped = item.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return `<li><p>${escaped}</p></li>`;
  });
  return items.length ? `<ul>${items.join('')}</ul>` : '';
}

export function getPrintInstructionRows(html?: string, instructions?: string): InstructionRow[] {
  if (html == null)
    return legacyItems(instructions).map((text) => ({ runs: [{ text }], depth: 0, marker: '•' }));

  const rows: InstructionRow[] = [];
  const parse = (nodes: Node[], depth: number, firstMarker?: string) => {
    let marker = firstMarker;
    let runs: InstructionRun[] = [];
    const flush = () => {
      if (runs.some(({ text }) => text.trim())) {
        rows.push({ runs, depth: Math.max(0, depth), marker });
        marker = undefined;
      }
      runs = [];
    };
    const visit = (node: Node, marks: Marks = {}) => {
      if ('value' in node) {
        runs.push({ ...marks, text: node.value.replace(/[\t\f\r\n ]+/g, ' ') });
        return;
      }
      if (!('tagName' in node) || ignoredTags.has(node.tagName)) return;
      const tag = node.tagName;
      if (tag === 'ul' || tag === 'ol') {
        flush();
        const items = node.childNodes.filter(
          (child): child is DefaultTreeAdapterTypes.Element =>
            'tagName' in child && child.tagName === 'li'
        );
        items.forEach((child, index) =>
          parse(child.childNodes, depth + 1, tag === 'ol' ? `${index + 1}.` : '•')
        );
        return;
      }
      if (tag === 'br') {
        runs.push({ text: '\n' });
        return;
      }
      const block = tag === 'p' || tag === 'div' || tag === 'li';
      if (block) flush();
      const childMarks = {
        bold: marks.bold || tag === 'strong' || tag === 'b',
        italic: marks.italic || tag === 'em' || tag === 'i',
        underline: marks.underline || tag === 'u',
      };
      node.childNodes.forEach((child) => visit(child, childMarks));
      if (block) flush();
    };
    nodes.forEach((node) => visit(node));
    flush();
  };
  parse(parseFragment(html.slice(0, MAX_ADMISSION_PRINT_INSTRUCTIONS_HTML_LENGTH)).childNodes, -1);
  return rows;
}
