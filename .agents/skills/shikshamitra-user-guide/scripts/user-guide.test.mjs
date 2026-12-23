import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { discoverGuideNavigation, withGuideNavigation } from './navigation-guide.mjs';
import { classifyChanges, renderGuide } from './user-guide.mjs';

const template = readFileSync(new URL('../assets/documentation.html', import.meta.url), 'utf8');
const student = JSON.parse(readFileSync(new URL('../references/content/student.json', import.meta.url), 'utf8'));
const academic = JSON.parse(readFileSync(new URL('../references/content/academic.json', import.meta.url), 'utf8'));

test('web packaging renders navigable HTML without a browser or print page numbers', (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'guide-web-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const output = join(directory, 'documentation.html');
  const script = fileURLToPath(new URL('./user-guide.mjs', import.meta.url));
  execFileSync(process.execPath, [script, 'web', output], {
    env: { ...process.env, USER_GUIDE_BROWSER_CHANNEL: 'no-browser' },
  });
  const html = readFileSync(output, 'utf8');
  assert.match(html, /App navigation/);
  assert.match(html, /class="directory-name">Admissions<\/span>/);
  assert.doesNotMatch(html, /class="directory-page" aria-hidden="true">\d/);
});

test('rebuilds for guide edits while reporting unrelated workflow changes for review', () => {
  const result = classifyChanges([
    '.agents/skills/shikshamitra-user-guide/references/content/student.json',
    'src/screens/student/attendance/notification/notification-rules.tsx',
    'src/screens/finance/fees/FeeCollectionScreen.tsx',
  ], [student]);

  assert.equal(result.rebuild, true);
  assert.equal(result.review.length, 2);
  assert.match(result.review[0].path, /student/);
  assert.ok(result.review[0].actions.includes('Student › Notification › Configure attendance notifications'));
  assert.deepEqual(result.review[1].actions, []);
});

test('distinguishes test-only pushes, palette updates and workflow detection', () => {
  assert.deepEqual(classifyChanges(['src/screens/student/notification/index.test.tsx', 'package-lock.json'], [student]), {
    rebuild: false, review: [],
  });
  assert.deepEqual(classifyChanges(['src/theme/core/colors.json'], [student]), { rebuild: true, review: [] });
  assert.equal(classifyChanges(['docs/student/workflows.md'], [student]).review.length, 1);
  assert.equal(classifyChanges(['src/constants/student-menu.ts'], [student]).review.length, 1);
});

test('adds live navigation for modules without guide content and for existing chapters', () => {
  const repo = fileURLToPath(new URL('../../../../', import.meta.url));
  const navigation = discoverGuideNavigation(repo);
  const models = withGuideNavigation([student, academic], navigation);
  const transport = models.find(({ id }) => id === 'transport');
  const screens = transport.submodules[0].navigation;
  for (const title of ['Routes', 'Stops', 'Vehicles', 'Transport Staff', 'Transport Requests', 'Seat Allocation', 'Vehicle Setup', 'Pricing Model', 'Zone/Area']) {
    assert(screens.some((screen) => screen.title === title), title);
  }
  assert(!screens.some(({ title }) => title === 'Route Allocation'));
  assert(!screens.some(({ title }) => title === 'Setup guide'));
  assert(!models.some(({ id }) => id === 'calendar'));
  assert.equal(models.find(({ id }) => id === 'student').submodules.length, student.submodules.length + 1);
  const html = renderGuide(template, models);
  assert.match(html, /href="#transport--area-app-navigation"/);
  assert.match(html, /data-search-path="Transport › Settings › Vehicle Setup"/);
  assert.match(html, /data-search-path="Transport › Vehicles &amp; Staff › Vehicles"/);
  assert.match(html, /data-search-path="Transport › Member Management › Seat Allocation"/);
  assert.doesNotMatch(html, /data-search-path="Transport[^"]*Route Allocation"/);
});

test('keeps the same index destinations after title edits and escapes all imported text', () => {
  const editedStudent = structuredClone(student);
  const notification = editedStudent.submodules.find(({ id }) => id === 'notification');
  const action = notification.actions.find(({ id }) => id === 'configure-attendance-notifications');
  action.title = '<script>alert(1)</script> & Save $&';
  const html = renderGuide(template, [editedStudent]);
  const id = 'student--notification--configure-attendance-notifications';

  assert.match(html, new RegExp(`href="#${id}"`));
  assert.match(html, new RegExp(`id="${id}"`));
  assert.match(html, /<details class="topic-actions">/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; Save \$&amp;/);
  assert.doesNotMatch(html, /<script>alert\(1\)/);
  const targets = [...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id);
  assert.equal(targets.length, new Set(targets).size);
  for (const [, id] of html.matchAll(/\bhref="#([^"]+)"/g)) assert.ok(targets.includes(id), id);
});

test('puts topics under the same area in the report contents and chapters', () => {
  const html = renderGuide(template, [student]);
  assert.match(html, /class="directory-area"[\s\S]*?href="#student--admissions-inquiries"[^>]*><span class="directory-name">Inquiries<\/span>/);
  assert.match(html, /class="page guide-area" id="student--area-admissions"[\s\S]*?class="page-header"[\s\S]*?id="student--admissions-inquiries"/);
  assert.match(html, /data-search-path="Student › Admissions › Inquiries"/);
  assert.match(html, /class="directory-label">Settings<\/div>[\s\S]*?href="#student--admissions-forms"[^>]*><span class="directory-name">Admission Form<\/span>/);
  assert.match(html, /data-search-path="Student › Admissions › Settings › Admission Form"/);
});

test('keeps section references and puts verified print page numbers beside their contents links', () => {
  const pages = new Map([['student--area-admissions', 6], ['student--admissions-inquiries', 7]]);
  const html = renderGuide(template, [student], undefined, pages);
  const contents = html.split('aria-label="Table of contents">')[1].split('</nav>')[0];
  assert.ok(!contents.includes('student--admissions-inquiries--create-inquiry'));
  assert.match(contents, /href="#student--area-admissions" data-print-ref="02"/);
  assert.match(contents, /href="#student--admissions-inquiries" data-print-ref="02\.02"/);
  assert.match(contents, /aria-label="Inquiries, page 7"><span class="directory-name">Inquiries<\/span><span class="directory-page" aria-hidden="true">7<\/span>/);
  assert.match(contents, /aria-label="Admissions, page 6"><span class="directory-name">Admissions<\/span><span class="directory-page" aria-hidden="true">6<\/span>/);
  assert.match(html, /class="topic-title" data-print-ref="02\.02">Inquiries<\/h3>/);
  assert.match(html, /class="topic-actions">[\s\S]*?href="#student--admissions-inquiries--create-inquiry"/);
});

test('renders verified screen statuses with a table caption and labelled rows', () => {
  const html = renderGuide(template, [student]);
  assert.match(html, /id="student--onboarding--find-a-setup-case"[\s\S]*?<caption>Student Setup status meanings<\/caption>/);
  assert.match(html, /<th scope="col">What to do next<\/th>/);
  assert.match(html, /<th scope="row">Ready to activate<\/th><td>The case is ready for activation review\.<\/td><td>.*Save &amp; Activate\.<\/td>/);
  const registerAction = html.split('id="student--attendance--review-attendance-registers"')[1].split('</article>')[0];
  assert.match(registerAction, /<caption>Attendance register statuses<\/caption>/);
  assert.match(registerAction, /<th scope="row">Needs review<\/th><td>[^<]*<\/td><td>[^<]+<\/td>/);
});

test('rejects status entries that omit the user’s next step', () => {
  const editedStudent = structuredClone(student);
  const onboarding = editedStudent.submodules.find(({ id }) => id === 'onboarding');
  delete onboarding.actions.find(({ id }) => id === 'find-a-setup-case').statusGuide.entries[0].next;
  assert.throws(() => renderGuide(template, [editedStudent]), /Missing guide field: next step for status/);
});

test('renders help references, a synthetic screenshot and linked FAQ answers', () => {
  const html = renderGuide(template, [student]);
  assert.match(html, /class="field-guide"/);
  assert.match(html, /class="worked-example notice"/);
  assert.match(html, /class="walkthrough-image">\s*<img src="data:image\/png;base64,[^"]+" alt="[^"]+"/);
  const faq = html.split('id="student--student-faq--can-not-see-menu"')[1].split('</article>')[0];
  assert.match(faq, /class="faq-answer"/);
  assert.match(faq, /href="#student--dashboard--choose-year-and-scope"/);
});

test('rejects FAQ links without a guide procedure', () => {
  const editedStudent = structuredClone(student);
  const faq = editedStudent.submodules.find(({ id }) => id === 'student-faq').faq;
  faq[0].related[0] = 'dashboard--missing';
  assert.throws(() => renderGuide(template, [editedStudent]), /Unknown related FAQ procedure/);
});

test('rebuilds when offline reading assets or the renderer change', () => {
  assert.equal(classifyChanges(['.agents/skills/shikshamitra-user-guide/assets/documentation.html'], [student]).rebuild, true);
  assert.equal(classifyChanges(['.agents/skills/shikshamitra-user-guide/scripts/render-guide.mjs'], [student]).rebuild, true);
  assert.equal(classifyChanges(['.agents/skills/shikshamitra-user-guide/scripts/print-guide.mjs'], [student]).rebuild, true);
  assert.equal(classifyChanges(['public/logo/notification-icon-192.png'], [student]).rebuild, true);
});

test('embeds the app logo and default brand colors in the offline guide', () => {
  const logo = readFileSync(new URL('../../../../public/logo/notification-icon-192.png', import.meta.url)).toString('base64');
  const { primary } = JSON.parse(readFileSync(new URL('../../../../src/theme/core/colors.json', import.meta.url), 'utf8'));
  const html = renderGuide(template, [student]);
  assert.ok(html.includes(`--brand-logo: url("data:image/png;base64,${logo}")`));
  assert.ok(html.includes(`rel="icon" type="image/png" href="data:image/png;base64,${logo}"`));
  assert.ok(html.includes(`--green: ${primary.main}; --light-green: ${primary.light}; --mint: ${primary.lighter};`));
  assert.match(html, /class="cover-brand"/);
  assert.match(html, /class="cover-stripe"/);
  assert.match(html, /class="page contents" id="index"/);
  assert.match(html, /font-family: "Playfair Display"/);
  assert.match(html, /font-family: "Source Sans 3"/);
});

test('reports duplicate identifiers instead of generating ambiguous links', () => {
  assert.throws(() => renderGuide(template, [student, student]), /Duplicate guide identifier/);
});

test('keeps Academic and Student links distinct in the combined guide', () => {
  const html = renderGuide(template, [academic, student]);
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id));
  assert.ok(ids.has('academic--grade-entry--submit-exam-marks'));
  assert.ok(ids.has('student--onboarding--save-and-activate'));
  assert.ok(ids.has('academic--area-faq'));
  assert.ok(ids.has('student--area-faq'));
  for (const [, id] of html.matchAll(/\bhref="#([^"]+)"/g)) assert.ok(ids.has(id), id);
  assert.match(html, /aria-label="Academic contents"/);
  assert.match(html, /aria-label="Student contents"/);
});
