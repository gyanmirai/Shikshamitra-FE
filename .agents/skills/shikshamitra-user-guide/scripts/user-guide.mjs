import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { discoverGuideNavigation, withGuideNavigation } from './navigation-guide.mjs';
import { brandLogoPath, renderGuide as renderDocument } from './render-guide.mjs';

const repo = fileURLToPath(new URL('../../../../', import.meta.url));
const skill = '.agents/skills/shikshamitra-user-guide/';
const palettePath = 'src/theme/core/colors.json';
const moduleOrder = ['institute-setup', 'student', 'academic', 'hr', 'finance', 'security'];
const moduleRank = new Map(moduleOrder.map((id, index) => [id, index]));
const readJson = (path) => JSON.parse(readFileSync(resolve(repo, path), 'utf8'));
const escape = (text) => text.replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function guidePaths(path) {
  return path.startsWith(`${skill}assets/`)
    || path === brandLogoPath
    || path.startsWith(`${skill}references/content/`)
    || path === `${skill}scripts/user-guide.mjs`
    || path === `${skill}scripts/render-guide.mjs`
    || path === `${skill}scripts/print-guide.mjs`
    || path === `${skill}scripts/navigation-guide.mjs`
    || path === palettePath;
}

function mayAffectUsers(path) {
  const tests = /(?:^|\/)(?:__tests__|__mocks__|__fixtures__|test|tests)\/|\.(?:spec|test|stories)\.[^/]+$/;
  return !tests.test(path)
    && (path.startsWith('src/') || /^docs\/.+\/(?:routes|workflows|clients)\.md$/.test(path));
}

export function classifyChanges(paths, modules) {
  const files = [...new Set(paths)];
  const actions = modules.flatMap((module) => module.submodules.flatMap((submodule) =>
    submodule.actions.map((action) => ({
      title: [module.title, submodule.title, action.title].join(' › '),
      sources: action.sources,
    }))));
  const review = files.filter((path) => !guidePaths(path) && mayAffectUsers(path)).map((path) => ({
    path,
    actions: actions.filter(({ sources }) => sources.some((source) =>
      source.endsWith('/') ? path.startsWith(source) : path === source)).map(({ title }) => title),
  }));
  const navigationChanged = files.some((path) =>
    /^(?:src\/constants\/(?:.*menus?|navigation|institute-setup|class-management)\.[jt]sx?|src\/routes\/paths\.ts)$/.test(path)
    || /^src\/app\/\(auth-route\)\/.*\/page\.[jt]sx?$/.test(path));
  return { rebuild: files.some(guidePaths) || navigationChanged, review };
}

export function renderGuide(template, modules, palette = readJson(palettePath), pageNumbers) {
  return renderDocument(template, modules, palette, pageNumbers);
}

function loadModules() {
  const folder = `${skill}references/content/`;
  return readdirSync(resolve(repo, folder)).filter((name) => name.endsWith('.json')).sort()
    .map((name) => readJson(`${folder}${name}`))
    .sort((first, second) =>
      (moduleRank.get(first.id) ?? moduleOrder.length) -
      (moduleRank.get(second.id) ?? moduleOrder.length));
}

function git(...args) {
  return execFileSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}

function pushChanges(base, head) {
  const tip = git('rev-parse', '--verify', '--end-of-options', `${head}^{commit}`).trim();
  let previous;
  try {
    previous = git('rev-parse', '--verify', '--end-of-options', `${base}^{commit}`).trim();
  } catch {
    return { paths: git('ls-tree', '-r', '-z', '--name-only', tip).split('\0').filter(Boolean), fullTree: true };
  }
  return { paths: git('diff', '--name-only', '--no-renames', '-z', previous, tip, '--').split('\0').filter(Boolean), fullTree: false };
}

function reportCheck(base, head, modules) {
  const { paths, fullTree } = pushChanges(base, head);
  const { rebuild, review } = classifyChanges(paths, modules);
  const lines = ['## ShikshaMitra user guide', ''];
  if (fullTree) lines.push('The previous commit was unavailable. This check used the full tree.', '');
  if (rebuild) lines.push('**Rebuild required.** Guide content, design, or rendering inputs changed.', '');
  if (review.length) {
    lines.push(`**Guide review needed.** ${review.length} changed ${review.length === 1 ? 'file may' : 'files may'} affect instructions.`, '');
    for (const { path, actions } of review.slice(0, 50)) {
      const details = actions.length ? escape(actions.join(', ')) : 'Check the related module and action for user-visible changes.';
      lines.push(`- <code>${escape(path)}</code> · ${details}`);
    }
    if (review.length > 50) lines.push(`- ${review.length - 50} additional matching files. See the push diff for the full list.`);
  } else if (!rebuild) lines.push('**No guide update needed.** No guide inputs or potentially user-facing files changed.');
  const summary = `${lines.join('\n')}\n`;
  process.stdout.write(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `rebuild=${rebuild}\n`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , command, argument, head] = process.argv;
  if (!argument || !['build', 'web', 'check'].includes(command) || (command !== 'check' && head)) {
    throw new Error('Usage: user-guide.mjs build <output.html> | web <output.html> | check <base> [head]');
  }
  const modules = loadModules();
  if (command === 'check') reportCheck(argument, head ?? 'HEAD', modules);
  else {
    if (!argument.endsWith('.html')) throw new Error('The guide output path must end in .html.');
    const template = readFileSync(new URL('../assets/documentation.html', import.meta.url), 'utf8');
    const palette = readJson(palettePath);
    const chapters = withGuideNavigation(modules, discoverGuideNavigation(repo));
    const render = (pageNumbers) => renderGuide(template, chapters, palette, pageNumbers);
    let html;
    if (command === 'web') {
      html = render();
    } else {
      const { renderPrintGuide } = await import('./print-guide.mjs');
      html = await renderPrintGuide(render);
    }
    mkdirSync(dirname(resolve(argument)), { recursive: true });
    writeFileSync(argument, html);
    console.log(`Built ${argument}`);
  }
}
