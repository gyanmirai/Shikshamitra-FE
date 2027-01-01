// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';

import { sanitizeHtml } from 'src/utils/sanitize-html';
import { editorClasses } from 'src/components/editor/classes';

function fragment(html: string | null | undefined) {
  const template = document.createElement('template');
  template.innerHTML = sanitizeHtml(html);
  return template.content;
}

describe('sanitizeHtml', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([null, undefined, ''])('renders no markup for %s', (input) => {
    expect(sanitizeHtml(input)).toBe('');
  });

  it('renders no markup when no browser DOM is available', () => {
    vi.stubGlobal('window', undefined);
    expect(sanitizeHtml('<p>School notice</p>')).toBe('');
  });

  it('keeps the editor formatting and supported colors', () => {
    const output = fragment(
      `<h2 style="text-align:center;color:Gray">Notice</h2>` +
        `<p><strong>Bold</strong> <em>Italic</em><br><u>Underline</u></p>` +
        `<ul class="${  editorClasses.content.bulletList  }"><li>Item</li></ul>` +
        `<span style="background-color:rgb(255, 255, 0)">Highlight</span>`
    );
    const heading = output.querySelector('h2')!;
    expect(heading.style.textAlign).toBe('center');
    expect(heading.style.color).toBe('gray');
    expect(output.querySelector('strong')?.textContent).toBe('Bold');
    expect(output.querySelector('em')?.textContent).toBe('Italic');
    expect(output.querySelector('br')).not.toBeNull();
    expect(output.querySelector('u')?.textContent).toBe('Underline');
    expect(output.querySelector('ul')?.className).toBe(editorClasses.content.bulletList);
    expect(output.querySelector('li')?.textContent).toBe('Item');
    expect(output.querySelector('span')?.style.backgroundColor).toBe('rgb(255, 255, 0)');
  });

  it('removes executable tags, event handlers, URLs and untrusted attributes', () => {
    const output = fragment(
      '<script>alert(1)</script><iframe src="https://example.invalid"></iframe>' +
        '<object data="https://example.invalid"></object><svg onload="alert(1)"></svg>' +
        '<img src="https://example.invalid/track" onerror="alert(1)">' +
        '<p onclick="alert(1)" data-secret="x" aria-hidden="true" id="spoof">Notice</p>'
    );
    expect(output.querySelector('script,iframe,object,svg,img')).toBeNull();
    const paragraph = output.querySelector('p')!;
    expect(paragraph.textContent).toBe('Notice');
    expect(paragraph.attributes).toHaveLength(0);
  });

  it('removes external CSS requests and interface-overriding declarations', () => {
    const output = fragment(
      '<p class="overlay" style="position:fixed; inset:0; z-index:99999; ' +
        'background:url(https://example.invalid/track); color:red; text-align:right; ' +
        'background-image:url(https://example.invalid/other); --custom:url(https://example.invalid); ' +
        'cursor:url(https://example.invalid/cursor), auto; opacity:0">Notice</p>'
    );
    const paragraph = output.querySelector('p')!;
    expect(paragraph.getAttribute('style')).toBe('color: red; text-align: right');
    expect(paragraph.hasAttribute('class')).toBe(false);
  });

  it('rejects CSS variable references, escaped functions and important declarations', () => {
    const output = fragment(
      '<p style="color:var(--secret); background-color:u\\72l(https://example.invalid); ' +
        'text-align:center !important; color:blue">Notice</p>'
    );
    expect(output.querySelector('p')?.getAttribute('style')).toBe('color: blue');
  });

  it('keeps only recognized editor classes', () => {
    const output = fragment(
      `<ol class="overlay ${  editorClasses.content.orderedList  }">` +
        `<li class="hidden ${  editorClasses.content.listItem  }">Item</li></ol>`
    );
    expect(output.querySelector('ol')?.className).toBe(editorClasses.content.orderedList);
    expect(output.querySelector('li')?.className).toBe(editorClasses.content.listItem);
  });

  it('does not apply the rich-text restrictions to unrelated DOMPurify callers', async () => {
    const { default: DOMPurify } = await import('dompurify');
    sanitizeHtml('<p style="position:fixed">Notice</p>');
    expect(DOMPurify.sanitize('<p class="external">Other preview</p>')).toContain('class="external"');
  });
});
