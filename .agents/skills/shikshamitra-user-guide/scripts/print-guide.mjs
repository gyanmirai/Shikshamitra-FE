import { mkdtemp, rm, rmdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const printOptions = { preferCSSPageSize: true, printBackground: true, displayHeaderFooter: false };
const draftName = 'draft.html';
const finalName = 'documentation.html';

async function destinationPages(pdf, ids, getDocument) {
  const loading = getDocument({ data: new Uint8Array(pdf) });
  try {
    const document = await loading.promise;
    const pages = new Map();
    for (const id of ids) {
      const destination = await document.getDestination(id);
      if (!destination) throw new Error(`Missing PDF contents destination: ${id}`);
      pages.set(id, (await document.getPageIndex(destination[0])) + 1);
    }
    return pages;
  } finally {
    await loading.destroy();
  }
}

async function openGuide(page, directory, name, html) {
  const file = join(directory, name);
  await writeFile(file, html);
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(() => document.fonts.ready);
}

export async function renderPrintGuide(renderHtml) {
  const { chromium } = require('playwright');
  const pdfModule = pathToFileURL(require.resolve('pdfjs-dist/legacy/build/pdf.mjs'));
  const { getDocument } = await import(pdfModule.href);
  const directory = await mkdtemp(join(tmpdir(), 'shikshamitra-guide-'));
  try {
    const browser = await chromium.launch({ channel: process.env.USER_GUIDE_BROWSER_CHANNEL });
    try {
      const page = await browser.newPage();
      await page.route(/^https?:/, (route) => route.abort());
      await openGuide(page, directory, draftName, renderHtml());
      const ids = await page.locator('#index nav a[href^="#"]').evaluateAll((links) =>
        links.map((link) => link.hash.slice(1)));
      const pageNumbers = await destinationPages(await page.pdf(printOptions), ids, getDocument);

      const html = renderHtml(pageNumbers);
      await openGuide(page, directory, finalName, html);
      const pdf = await page.pdf(printOptions);
      const finalPages = await destinationPages(pdf, ids, getDocument);
      for (const [id, number] of pageNumbers) {
        if (finalPages.get(id) !== number) throw new Error(`PDF contents page changed for ${id}`);
      }
      return html;
    } finally {
      await browser.close();
    }
  } finally {
    await Promise.all([draftName, finalName].map((name) => rm(join(directory, name), { force: true })));
    await rmdir(directory);
  }
}
