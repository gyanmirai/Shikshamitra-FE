import fs from 'node:fs';
import path from 'node:path';

type BackendDashboardWidgetDefinition = {
  id: string;
  zone: string;
  drilldownUrl?: string;
  requiredPermissions: string[];
  owner?: string;
};

export const BACKEND_PERMISSION_ROOT = 'ShikshaMitra.Module';
const backendZoneAliases: Record<string, string> = {
  Kpis: 'kpis',
  Actions: 'actions',
  Risks: 'risks',
  Modules: 'modules',
  Calendar: 'calendar',
  Announcements: 'announcements',
};
export const backendRepoRoot =
  process.env.DASHBOARD_BACKEND_REPO_ROOT ?? path.resolve(process.cwd(), '..', 'Shikshamitra-BE');
const backendDashboardWidgetCatalogPath = path.resolve(
  backendRepoRoot,
  'src',
  'ShikshaMitra.Application',
  'Dashboard',
  'DashboardWidgetCatalog.cs'
);
const readBackendFile = (...segments: string[]) =>
  fs.readFileSync(path.resolve(backendRepoRoot, ...segments), 'utf8');

const resolveLegacySubModulePermission = (expression: string) => {
  const constantName = expression.replace('ShikshaMitraSubModulePermissions.', '');
  const legacySource = readBackendFile(
    'src',
    'ShikshaMitra.Domain.Shared',
    'Constants',
    'Permissions',
    'ShikshaMitraSubModulePermissions.cs'
  );
  const constantPattern = new RegExp(
    `public const string ${constantName}\\s*=\\s*\\$"\\{ShikshaMitraModulePermissions\\.([^}]+)\\}([^"]*)"`,
    'm'
  );
  const match = legacySource.match(constantPattern);

  if (!match) {
    throw new Error(`Unable to resolve backend dashboard permission: ${expression}`);
  }

  return `${BACKEND_PERMISSION_ROOT}.${match[1]}${match[2]}`;
};

const resolveBackendPermissionExpression = (expression: string) => {
  if (expression.startsWith('ShikshaMitraModulePermissions.')) {
    return `${BACKEND_PERMISSION_ROOT}.${expression.replace('ShikshaMitraModulePermissions.', '')}`;
  }

  if (expression.startsWith('ShikshaMitraSubModulePermissions.')) {
    return resolveLegacySubModulePermission(expression);
  }

  const nestedPermissionMatch = expression.match(
    /^ShikshaMitraSubmodulePermissions\.([^.]+)\.(.+)\.([^.]+)$/
  );

  if (nestedPermissionMatch) {
    const [, moduleName, submodulePath, action] = nestedPermissionMatch;
    if (moduleName === 'Students' && submodulePath === 'AdmissionApplications') {
      const source = readBackendFile(
        'src',
        'ShikshaMitra.Domain.Shared',
        'Constants',
        'Permissions',
        'SubmodulePermissions',
        'Students',
        'ShikshaMitraSubmodulePermissions.Students.Admissions.cs'
      );
      const suffix = source.match(
        /class AdmissionApplications\s*\{\s*private const string SubmoduleName = \$"\{ModuleName\}([^"]+)"/
      );
      if (!suffix) throw new Error(`Unable to resolve backend dashboard permission: ${expression}`);
      return `${moduleName}${suffix[1]}.${action}`;
    }
    return `${BACKEND_PERMISSION_ROOT}.${moduleName}.${submodulePath.replaceAll('_', '.')}.${action}`;
  }

  throw new Error(`Unable to resolve backend dashboard permission: ${expression}`);
};

const resolveBackendPermissionExpressions = (source: string) => {
  // Reject unfamiliar expressions instead of silently dropping part of a grant list.
  const expressions = source
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return [
    ...new Set(
      expressions.map((expression) => {
        if (
          !/^ShikshaMitra(?:ModulePermissions|SubModulePermissions|SubmodulePermissions)(?:\.[A-Za-z0-9_]+)+$/.test(
            expression
          )
        ) {
          throw new Error(`Unsupported dashboard permission expression: ${expression}`);
        }
        return resolveBackendPermissionExpression(expression);
      })
    ),
  ];
};

const parseBackendPermissionAliases = (backendReaderSource: string) => {
  const aliasMatches = backendReaderSource.matchAll(
    /(?:private|public|internal) static readonly string\[\]\s+([A-Za-z0-9_]+)\s*=\s*\[([\s\S]*?)\];/gm
  );

  return new Map(
    [...aliasMatches].map(([, name, source]) => [name, resolveBackendPermissionExpressions(source)])
  );
};

const parseBackendDashboardWidgetDefinitions = (
  backendReaderSource: string
): BackendDashboardWidgetDefinition[] => {
  const permissionAliases = parseBackendPermissionAliases(backendReaderSource);
  const widgetDefinitionMatches = backendReaderSource.matchAll(
    /^\s*\["([^"]+)"\]\s*=\s*new\(\s*([A-Za-z0-9_]+),\s*("[^"]*"|string\.Empty),\s*(\[[\s\S]*?\]|[A-Za-z0-9_]+)(?:,\s*"([^"]+)")?\s*\),?/gm
  );

  return [...widgetDefinitionMatches].map(
    ([, id, zoneAlias, pathLiteral, permissionsSource, owner]) => {
      const drilldownUrl =
        pathLiteral === 'string.Empty' ? undefined : pathLiteral.slice(1, -1) || undefined;
      const zone = backendZoneAliases[zoneAlias];
      if (!zone) {
        throw new Error(`Unable to resolve backend dashboard widget zone: ${id}`);
      }

      const requiredPermissions = permissionsSource.startsWith('[')
        ? resolveBackendPermissionExpressions(permissionsSource)
        : permissionAliases.get(permissionsSource);

      const personal = [
        'student-learning-tasks',
        'student-upcoming-exam',
        'student-upcoming-exams',
        'student-latest-result',
      ].includes(id);
      if (!requiredPermissions || (!requiredPermissions.length && !personal)) {
        throw new Error(`Unable to resolve backend dashboard widget permissions: ${id}`);
      }

      return { id, zone, drilldownUrl, requiredPermissions, owner };
    }
  );
};

export function readDashboardContract() {
  if (!fs.existsSync(backendDashboardWidgetCatalogPath)) {
    throw new Error(
      `Missing dashboard catalog at ${backendDashboardWidgetCatalogPath}. Set DASHBOARD_BACKEND_REPO_ROOT to the backend checkout.`
    );
  }
  const catalog = fs.readFileSync(backendDashboardWidgetCatalogPath, 'utf8');
  const widgets = parseBackendDashboardWidgetDefinitions(catalog).sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0
  );
  const keys = [...catalog.matchAll(/^\s*\["([^"]+)"\]\s*=/gm)].map(([, id]) => id);
  if (!widgets.length || widgets.length !== keys.length || new Set(keys).size !== keys.length) {
    throw new Error('Dashboard catalog contains duplicate or unrecognized definitions');
  }
  const directory = path.dirname(backendDashboardWidgetCatalogPath);
  const source = fs
    .readdirSync(directory)
    .filter((name) => name.endsWith('.cs'))
    .map((name) => fs.readFileSync(path.join(directory, name), 'utf8'))
    .join('\n');
  const referenced = [...source.matchAll(/(?:Widget\(|WidgetDefinitions\[)\s*"([^"]+)"/g)].map(
    (match) => match[1]
  );
  const focusSource = fs.readFileSync(path.join(directory, 'DashboardFocusReader.cs'), 'utf8');
  const anchors = [...focusSource.matchAll(/"([a-z]+(?:-[a-z]+)+)"/g)].map((match) => match[1]);
  const requiredIds = [...new Set([...referenced, ...anchors])];

  if (!requiredIds.length) throw new Error('No dashboard reader references found');
  return { version: 1, widgets, requiredIds: requiredIds.sort() };
}
