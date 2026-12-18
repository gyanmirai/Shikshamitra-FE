import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { runInNewContext } from 'node:vm';

const require = createRequire(import.meta.url);
const extensions = ['.ts', '.tsx'];
const noIcon = () => null;
const presentationImports = new Map([
  ['@iconify/react', { Icon: noIcon }],
  ['react/jsx-runtime', { jsx: noIcon, jsxs: noIcon }],
  ['src/components/svg-color', { SvgColor: noIcon }],
  ['src/config-global', { CONFIG: { site: { basePath: '' } } }],
  ['./icon-view', { __esModule: true, default: noIcon }],
  ['src/constants/icon-view', { __esModule: true, default: noIcon }],
]);

function loadNavigation(repo) {
  const ts = require('typescript');
  const cache = new Map();

  function load(file) {
    if (cache.has(file)) return cache.get(file);
    const exports = {};
    cache.set(file, exports);
    const js = ts.transpileModule(readFileSync(file, 'utf8'), {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    const loadImport = (name) => {
      if (presentationImports.has(name)) return presentationImports.get(name);
      const path = name.startsWith('src/') ? resolve(repo, name) : resolve(dirname(file), name);
      const module = extensions.map((ext) => path + ext).find(existsSync);
      if (module && /^(?:constants|routes)[\\/]/.test(relative(join(repo, 'src'), module))) return load(module);
      throw new Error(`Unsupported navigation import ${name} in ${relative(repo, file)}`);
    };
    runInNewContext(js, { exports, require: loadImport }, { filename: file });
    return exports;
  }

  return load(join(repo, 'src/constants/navigation.tsx')).fullNavData();
}

function appPagePaths(repo) {
  const app = join(repo, 'src/app');
  return new Set(readdirSync(app, { recursive: true })
    .filter((path) => /^\(auth-route\)[\\/]/.test(path) && /^page\.(tsx|ts|jsx|js)$/.test(path.split(sep).at(-1)))
    .map((file) => '/' + dirname(file).split(sep)
      .filter((segment) => !segment.startsWith('('))
      .join('/')));
}

function screensFor(items, parent, appPages, screens) {
  for (const item of items) {
    if (item.visibility === false || item.hidden || item.disabled || typeof item.title !== 'string') continue;
    const labels = [...parent, item.title];
    const path = typeof item.path === 'string' ? item.path.replace(/\/(?=[?#]|$)/, '') : '';
    if (appPages.has(path.split(/[?#]/, 1)[0]) && !screens.has(path)) {
      screens.set(path, { title: item.title, labels });
    }
    screensFor(item.children ?? [], labels, appPages, screens);
  }
  return screens;
}

export function discoverGuideNavigation(repo) {
  const appPages = appPagePaths(repo);
  const modules = new Map();

  for (const group of loadNavigation(repo)) {
    for (const item of group.items) {
      if (item.visibility === false || item.hidden || item.disabled || !item._action || !item.title) continue;
      const id = item._action === 'setting' ? 'institute-setup' : item._action;
      const chapter = modules.get(id) ?? { id, title: item.title, screens: new Map() };
      screensFor(item.submodule ?? [item], [], appPages, chapter.screens);
      if (chapter.screens.size) modules.set(id, chapter);
    }
  }

  return [...modules.values()];
}

export function withGuideNavigation(modules, navigation) {
  const chapters = new Map(modules.map((module) => [module.id, module]));
  for (const { id, title, screens } of navigation) {
    const existing = chapters.get(id) ?? { id, title, submodules: [] };
    const areas = existing.areas ?? existing.submodules.map((topic) => ({ id: topic.id, title: topic.title }));
    chapters.set(id, {
      ...existing,
      areas: [...areas, { id: 'app-navigation', title: 'App navigation' }],
      submodules: [...existing.submodules, {
        id: 'app-navigation',
        title: 'App navigation',
        actions: [],
        navigation: [...screens].map(([path, { title: screenTitle, labels }]) => ({
          id: Buffer.from(path, 'utf8').toString('hex'),
          title: screenTitle,
          location: [title, ...labels].filter((label, index, names) => !index || label !== names[index - 1]).join(' › '),
        })),
      }],
    });
  }
  return [...chapters.values()];
}
