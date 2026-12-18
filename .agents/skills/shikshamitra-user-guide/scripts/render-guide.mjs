import { readFileSync } from 'node:fs';

export const brandLogoPath = 'public/logo/notification-icon-192.png';
const sourceRoot = new URL('../../../../', import.meta.url);

const escape = (text) => text.replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function required(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Missing guide field: ${field}`);
  return escape(value.trim());
}

const printNumber = (index) => String(index + 1).padStart(2, '0');

function modelFor(modules, idFor) {
  return modules.map((module) => {
    const id = idFor('', module.id);
    const title = required(module.title, 'module title');
    const areaDefinitions = module.areas ?? module.submodules.map(({ id: topicId, title: name }) => ({ id: topicId, title: name }));
    const areas = new Map(areaDefinitions.map((area) => [area.id, {
      id: idFor(id, `area-${area.id}`),
      title: required(area.title, 'area title'),
      description: area.description ? required(area.description, 'area description') : '',
      topics: [],
    }]));
    for (const topic of module.submodules) {
      const area = areas.get(topic.area ?? topic.id);
      if (!area) throw new Error(`Unknown guide area for ${module.id}/${topic.id}`);
      const topicId = idFor(id, topic.id);
      const fullTitle = required(topic.title, 'submodule title');
      const shortTitle = fullTitle.startsWith(`${area.title} · `) ? fullTitle.slice(area.title.length + 3) : fullTitle;
      area.topics.push({
        id: topicId,
        title: shortTitle,
        folder: topic.folder ? required(topic.folder, 'topic folder') : '',
        actions: topic.actions.map((action) => ({
          ...action,
          id: idFor(topicId, action.id),
          title: required(action.title, 'action title'),
        })),
        navigation: topic.navigation?.map(({ id: screenId, title: screenTitle, location }) => ({
          id: idFor(topicId, screenId),
          title: required(screenTitle, 'menu title'),
          location: required(location, 'menu path'),
        })),
        faq: topic.faq?.map((item) => ({
          ...item,
          id: idFor(topicId, item.id),
          question: required(item.question, 'FAQ question'),
        })),
      });
    }
    return {
      id,
      title,
      description: module.description ? required(module.description, 'module description') : '',
      areas: [...areas.values()].filter((area) => area.topics.length).map((area, index) => {
        const printRef = printNumber(index);
        return {
          ...area,
          printRef,
          topics: area.topics.map((topic, position) => ({ ...topic, printRef: `${printRef}.${printNumber(position)}` })),
        };
      }),
    };
  });
}

function actionLinks(topic) {
  return topic.actions.map(({ id, title }) => `<li><a href="#${id}">${title}</a></li>`).join('\n');
}

function isSimpleArea(area) {
  return area.topics.length === 1 && area.topics[0].title === area.title;
}

function groupedTopics(topics) {
  const entries = [];
  const folders = new Map();
  for (const topic of topics) {
    if (!topic.folder) {
      entries.push({ topic });
      continue;
    }
    if (!folders.has(topic.folder)) {
      const folder = { label: topic.folder, topics: [] };
      folders.set(topic.folder, folder);
      entries.push(folder);
    }
    folders.get(topic.folder).topics.push(topic);
  }
  return entries;
}

function directoryLink(id, title, pageNumbers, sectionRef = '') {
  const page = pageNumbers.get(id);
  const section = sectionRef ? ` data-print-ref="${sectionRef}"` : '';
  const label = page ? ` aria-label="${title}, page ${page}"` : '';
  return `<a href="#${id}"${section}${label}><span class="directory-name">${title}</span><span class="directory-page" aria-hidden="true">${page ?? ''}</span></a>`;
}

function renderDirectory(module, multipleModules, pageNumbers) {
  const heading = multipleModules ? 'h4' : 'h3';
  const areas = module.areas.map((area) => {
    const simple = isSimpleArea(area);
    const row = (topic) => {
      const title = topic.title === area.title ? 'Overview' : topic.title;
      return `<li>${directoryLink(topic.id, title, pageNumbers, topic.printRef)}</li>`;
    };
    const topics = simple ? '' : groupedTopics(area.topics).map((entry) => entry.topic ? row(entry.topic) :
      `<li class="directory-folder"><div class="directory-label">${entry.label}</div><ul class="directory-topics">${entry.topics.map(row).join('\n')}</ul></li>`).join('\n');
    return `<section class="directory-area">
      <${heading} class="directory-title">${directoryLink(area.id, area.title, pageNumbers, area.printRef)}</${heading}>
      ${simple ? '' : `<ul class="directory-topics">${topics}</ul>`}
    </section>`;
  }).join('\n');
  return `<section class="directory-module" aria-label="${module.title} contents">
    ${multipleModules ? `<h3>${directoryLink(module.id, module.title, pageNumbers)}</h3>` : ''}
    <div class="directory-grid">${areas}</div>
  </section>`;
}

function renderStatuses({ title, entries }) {
  if (!Array.isArray(entries) || !entries.length) throw new Error('Add entries for the status guide.');
  const rows = entries.map(({ label, meaning, next }) =>
    `<tr><th scope="row">${required(label, 'status label')}</th><td>${required(meaning, 'status meaning')}</td><td>${required(next, 'next step for status')}</td></tr>`).join('\n');
  return `<table class="status-guide">
      <caption>${required(title, 'status guide title')}</caption>
      <thead><tr><th scope="col">Status</th><th scope="col">What it means</th><th scope="col">What to do next</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function renderFields({ title, entries }) {
  if (!Array.isArray(entries) || !entries.length) throw new Error('Add entries for the field guide.');
  const rows = entries.map(({ label, purpose, requirement, details }) => `<tr>
      <th scope="row">${required(label, 'field label')}</th>
      <td>${required(purpose, 'field purpose')}</td>
      <td><strong>${required(requirement, 'field requirement')}</strong> ${required(details, 'field details')}</td>
    </tr>`).join('\n');
  return `<table class="field-guide">
      <caption>${required(title, 'field guide title')}</caption>
      <thead><tr><th scope="col">Field or control</th><th scope="col">What it does</th><th scope="col">When to use it and what to enter</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function renderExample({ title, scenario, steps, result }, heading) {
  if (!Array.isArray(steps) || !steps.length) throw new Error('Add steps for the worked example.');
  return `<div class="worked-example notice">
      <${heading}>${required(title, 'example title')}</${heading}>
      <p>${required(scenario, 'example scenario')}</p>
      <ol class="steps">${steps.map((step) => `<li>${required(step, 'example step')}</li>`).join('')}</ol>
      <p><strong>Expected result</strong> ${required(result, 'example result')}</p>
    </div>`;
}

function renderWalkthrough({ image, alt, title, callouts }) {
  if (typeof image !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*\.png$/.test(image)) {
    throw new Error(`Invalid walkthrough image: ${image}`);
  }
  if (!Array.isArray(callouts) || !callouts.length) throw new Error('Add callouts for the walkthrough.');
  const screenshot = readFileSync(new URL(`../assets/screenshots/${image}`, import.meta.url)).toString('base64');
  const markers = callouts.map(({ x, y }, index) => {
    if (![x, y].every((value) => Number.isFinite(value) && value >= 0 && value <= 100)) {
      throw new Error(`Invalid walkthrough callout position: ${image}`);
    }
    return `<span class="walkthrough-marker" aria-hidden="true" style="left:${x}%;top:${y}%">${index + 1}</span>`;
  }).join('');
  return `<figure class="walkthrough">
      <div class="walkthrough-image">
        <img src="data:image/png;base64,${screenshot}" alt="${required(alt, 'walkthrough alt text')}">
        ${markers}
      </div>
      <figcaption><strong>${required(title, 'walkthrough title')}</strong><span>Sample data</span>
        <ol>${callouts.map(({ label }) => `<li>${required(label, 'callout label')}</li>`).join('')}</ol>
      </figcaption>
    </figure>`;
}

function renderAction(action, searchPath, level) {
  const { id, title } = action;
  if (!Array.isArray(action.steps) || !action.steps.length) throw new Error(`Add steps for ${id}`);
  const steps = action.steps.map((step) => `<li>${required(step, 'step')}</li>`).join('\n');
  const label = `h${level + 1}`;
  const help = action.help ? `<div class="notice"><${label}>Troubleshooting</${label}><p>${required(action.help, 'help')}</p></div>` : '';
  return `<article id="${id}" tabindex="-1" class="action" data-search-path="${searchPath}">
    <h${level} class="action-title">${title}</h${level}>
    <dl class="action-details">
      <div><dt>Where to go</dt><dd class="action-location">${required(action.location, 'where to go')}</dd></div>
      <div><dt>Before you start</dt><dd>${required(action.access, 'access')}</dd></div>
    </dl>
    ${action.walkthrough ? renderWalkthrough(action.walkthrough) : ''}
    ${action.statusGuide ? renderStatuses(action.statusGuide) : ''}
    <${label} class="action-label">Steps</${label}>
    <ol class="steps">${steps}</ol>
    <${label} class="action-label">Check the result</${label}>
    <p>${required(action.result, 'expected result')}</p>
    ${action.fieldGuide ? renderFields(action.fieldGuide) : ''}
    ${action.example ? renderExample(action.example, label) : ''}
    ${help}
  </article>`;
}

function renderFaq(item, searchPath, level, moduleId, actions) {
  const links = item.related.map((id) => {
    const action = actions.get(`${moduleId}--${id}`);
    if (!action) throw new Error(`Unknown related FAQ procedure: ${id}`);
    return `<li><a href="#${action.id}">${action.title}</a></li>`;
  }).join('');
  return `<article id="${item.id}" tabindex="-1" class="action faq-item" data-search-path="${searchPath}">
      <h${level} class="action-title">${item.question}</h${level}>
      <p class="faq-answer">${required(item.answer, 'FAQ answer')}</p>
      ${links ? `<ul class="faq-links">${links}</ul>` : ''}
    </article>`;
}

function renderChapter(module) {
  const actions = new Map(module.areas.flatMap((area) =>
    area.topics.flatMap((topic) => topic.actions.map((action) => [action.id, action]))));
  const areas = module.areas.map((area) => {
    const simple = isSimpleArea(area);
    const topics = area.topics.map((topic) => {
      const name = topic.title === area.title && !simple ? 'Overview' : topic.title;
      const searchPath = [module.title, area.title, topic.folder, name === area.title ? '' : name].filter(Boolean).join(' › ');
      return `<section class="submodule" id="${topic.id}" tabindex="-1" data-topic="${name}"${topic.folder ? ` data-folder="${topic.folder}"` : ''}>
        ${simple ? '' : `<h3 class="topic-title" data-print-ref="${topic.printRef}">${name}</h3>`}
        ${topic.navigation?.length ? renderNavigation(topic.navigation) : ''}
        ${topic.actions.length ? `<details class="topic-actions"><summary>In this topic</summary><ul>${actionLinks(topic)}</ul></details>` : ''}
        ${topic.actions.map((action) => renderAction(action, searchPath, simple ? 3 : 4)).join('\n')}
        ${topic.faq?.map((item) => renderFaq(item, searchPath, simple ? 3 : 4, module.id, actions)).join('\n') ?? ''}
      </section>`;
    }).join('\n');
    return `<section class="page guide-area" id="${area.id}" tabindex="-1" aria-label="${area.title}">
      <header class="page-header"><span class="page-header-title">${module.title} › ${area.title}</span><span class="page-num-badge">${area.printRef}</span></header>
      <div class="page-body">
        <h2 class="section-title" data-print-ref="${area.printRef}">${area.title}</h2>
        ${area.description ? `<p class="section-intro">${area.description}</p>` : ''}
        ${topics}
      </div>
      <footer class="page-footer"><span>${module.title} user guide</span><a class="footer-link" href="#index">Table of Contents</a></footer>
    </section>`;
  }).join('\n');
  return `<div class="chapter" id="${module.id}" tabindex="-1">${areas}</div>`;
}

function renderNavigation(entries) {
  const rows = entries.map(({ id, title, location }) =>
    `<li class="guide-nav-screen" id="${id}" tabindex="-1" data-search-path="${location}" data-search-title="${title}">${location}</li>`);
  return `<p class="section-intro">Menu access depends on your school’s setup and permissions.</p>
    <ul class="guide-nav-list">${rows.join('\n')}</ul>`;
}

export function renderGuide(template, modules, palette, pageNumbers = new Map()) {
  if (!modules.length) throw new Error('Add a guide module before rendering.');
  const ids = new Set([...template.matchAll(/\bid="([^"]+)"/g)].map(([, id]) => id));
  function idFor(parent, local) {
    if (typeof local !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(local)) throw new Error(`Invalid guide identifier: ${local}`);
    const id = parent ? `${parent}--${local}` : local;
    if (ids.has(id)) throw new Error(`Duplicate guide identifier: ${id}`);
    ids.add(id);
    return id;
  }

  const model = modelFor(modules, idFor);
  const primary = model.length === 1 ? model[0] : null;
  const title = primary ? `${primary.title} User Guide` : 'ShikshaMitra User Guide';
  const documented = (topic) => topic.actions.length || topic.navigation?.length;
  const areas = model.flatMap((module) => module.areas).filter((area) => area.topics.some(documented));
  const topics = areas.flatMap((area) => area.topics).filter(documented);
  const actionCount = topics.reduce((total, topic) => total + topic.actions.length, 0);
  const logo = `data:image/png;base64,${readFileSync(new URL(brandLogoPath, sourceRoot)).toString('base64')}`;
  const variables = {
    '--dark': palette.primary.darker,
    '--teal': palette.primary.dark,
    '--green': palette.primary.main,
    '--light-green': palette.primary.light,
    '--mint': palette.primary.lighter,
    '--ink': palette.grey[800],
    '--muted': palette.grey[600],
    '--border': palette.grey[300],
    '--surface': palette.grey[100],
    '--canvas': palette.grey[200],
    '--paper': palette.common.white,
  };
  const theme = Object.entries(variables).map(([name, value]) => {
    if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`Invalid guide palette colour: ${name}`);
    return `${name}: ${value};`;
  }).join(' ');
  const slots = {
    '/* GUIDE_PALETTE */': `:root { ${theme} --brand-logo: url("${logo}"); }`,
    '<!-- GUIDE_FAVICON -->': `<link rel="icon" type="image/png" href="${logo}">`,
    '<!-- GUIDE_TITLE -->': title,
    '<!-- GUIDE_INDEX_LABEL -->': title,
    '<!-- GUIDE_DESCRIPTION -->': primary?.description || 'Find instructions by module, topic or action.',
    '<!-- GUIDE_META -->': [
      ['Module', primary?.title || model.map((module) => module.title).join(', ')],
      ['Audience', 'School staff'],
      ['Coverage', `${areas.length} areas · ${topics.length} topics`],
      ['Task guides', String(actionCount)],
    ].map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('\n'),
    '<!-- GUIDE_INDEX -->': model.map((module) => renderDirectory(module, !primary, pageNumbers)).join('\n'),
    '<!-- GUIDE_CHAPTERS -->': model.map(renderChapter).join('\n'),
  };
  let html = template;
  for (const [marker, content] of Object.entries(slots)) {
    if (template.split(marker).length !== 2) throw new Error(`Expected one template marker: ${marker}`);
    html = html.replace(marker, () => content);
  }
  return html;
}
