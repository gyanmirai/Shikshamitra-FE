import fs from 'node:fs';
import path from 'node:path';
import { it, expect, describe } from 'vitest';
import { hrPermissions, runPayrollEntryPermissions } from 'src/constants/hr-menus';
import { studentPermissions } from 'src/constants/student-menu';
import { financePermissions } from 'src/constants/finance-menu';
import { academicPermissions } from 'src/constants/academic-menu';
import { calendarPermissions } from 'src/constants/calendar-menu';
import { transportPermissions, transportDashboardAccessPermissions } from 'src/constants/transport-menu';
import { instituteSetupPermissions } from 'src/constants/institute-setup';
import { communicationPermissions } from 'src/constants/comminication-menu';
import { securityGuardPermissions } from 'src/constants/security-gaurd-menu';

import { backendRepoRoot, readDashboardContract, BACKEND_PERMISSION_ROOT } from 'src/test/dashboard-contract';

import fixture from './dashboard-contract.v1.json';
import { dashboardMockDataByTemplate } from './dashboard-mock-data';
import {
  dashboardWidgetRegistry,
  enrichDashboardDataFromRegistry,
  buildMissingDashboardRegistryCoverage,
} from './dashboard-widget-registry';

const contract: ReturnType<typeof readDashboardContract> = fixture;

const collectPageRouteGuardSources = (
  directory: string,
  routeSegments: string[] = [],
  inheritedGuardSources: string[] = []
): Map<string, string[]> => {
  if (!fs.existsSync(directory)) {
    return new Map();
  }

  const guardSources = [...inheritedGuardSources];
  const layoutPath = path.join(directory, 'layout.tsx');

  if (fs.existsSync(layoutPath)) {
    const layoutSource = fs.readFileSync(layoutPath, 'utf8');

    [...layoutSource.matchAll(/permissionKey=\{(`[^`]*`|[^}]+)\}/g)].forEach(([, permissionSource]) =>
      guardSources.push(permissionSource.trim())
    );
    [...layoutSource.matchAll(/perm\.name\s*===\s*([A-Za-z0-9_.]+(?:\.[A-Za-z0-9_]+)*)/g)].forEach(
      ([, permissionSource]) => guardSources.push(permissionSource.trim())
    );
    [...layoutSource.matchAll(/hasGrantedPermission\([^,]+,\s*([^)]+)\)/g)].forEach(
      ([, permissionSource]) => guardSources.push(permissionSource.trim())
    );
  }

  const routeGuards = new Map<string, string[]>();
  const pagePath = path.join(directory, 'page.tsx');

  if (fs.existsSync(pagePath)) {
    routeGuards.set(`/${routeSegments.join('/')}`.replace(/\/$/, '') || '/', [
      ...new Set(guardSources),
    ]);
  }

  fs.readdirSync(directory, { withFileTypes: true }).forEach((entry) => {
    if (!entry.isDirectory()) {
      return;
    }

    const isRouteGroup = entry.name.startsWith('(') && entry.name.endsWith(')');
    collectPageRouteGuardSources(
      path.join(directory, entry.name),
      isRouteGroup ? routeSegments : [...routeSegments, entry.name],
      guardSources
    ).forEach((sources, route) => routeGuards.set(route, sources));
  });

  return routeGuards;
};

const permissionSourceRoots = {
  runPayrollEntryPermissions,
  transportDashboardAccessPermissions,
  academicPermissions,
  calendarPermissions,
  communicationPermissions,
  financePermissions,
  hrPermissions,
  instituteSetupPermissions,
  securityGuardPermissions,
  studentPermissions,
  transportPermissions,
};

const resolveObjectPath = (source: string): string | string[] | undefined => {
  const [rootName, ...pathSegments] = source.split('.');
  let value = permissionSourceRoots[rootName as keyof typeof permissionSourceRoots] as unknown;

  pathSegments.forEach((segment) => {
    value =
      value && typeof value === 'object' ? (value as Record<string, unknown>)[segment] : undefined;
  });

  return typeof value === 'string' || Array.isArray(value) ? value : undefined;
};

const resolveRoutePermissionSource = (source: string): string[] => {
  const trimmedSource = source.trim();
  const template = trimmedSource.match(/^`\$\{([A-Za-z0-9_.]+)\}([^`]*)`$/);
  if (template) {
    const value = resolveObjectPath(template[1]);
    return (Array.isArray(value) ? value : value ? [value] : []).map((permission) => `${permission}${template[2]}`);
  }

  if (trimmedSource.startsWith('[')) {
    return trimmedSource
      .replace(/^\[/, '')
      .replace(/\]$/, '')
      .split(',')
      .flatMap((item) => resolveRoutePermissionSource(item));
  }

  const resolvedValue = resolveObjectPath(trimmedSource);

  return Array.isArray(resolvedValue) ? resolvedValue : resolvedValue ? [resolvedValue] : [];
};

const normalizeViewPermission = (permission: string) => {
  const withoutRoot = permission.startsWith(`${BACKEND_PERMISSION_ROOT}.`)
    ? permission.slice(`${BACKEND_PERMISSION_ROOT}.`.length)
    : permission;

  return withoutRoot.endsWith('.View') ? withoutRoot.slice(0, -'.View'.length) : withoutRoot;
};

const frontendPermissionMatchesBackend = (
  frontendPermission: string,
  backendPermission: string
) => {
  const frontend = normalizeViewPermission(frontendPermission);
  const backend = normalizeViewPermission(backendPermission);

  return frontend === backend || frontend.startsWith(`${backend}.`);
};

const toPermissionArray = (requiredPermissions: string | string[]) =>
  Array.isArray(requiredPermissions) ? requiredPermissions : [requiredPermissions];

const mustHaveWidgetIdsByTemplate = {
  leadership: [
    'leadership-total-students',
    'leadership-fee-collection',
    'leadership-attendance',
    'leadership-compliance',
    'leadership-academic-health',
  ],
  principalAdmin: [
    'principal-student-attendance',
    'principal-teacher-attendance',
    'principal-curriculum',
    'principal-academic-dashboard',
  ],
  teacher: [
    'teacher-classes',
    'teacher-homework',
    'teacher-exam-evaluation',
    'teacher-attendance',
    'teacher-class-performance',
  ],
  financeHr: [
    'finance-collection',
    'finance-dues',
    'hr-payroll-readiness',
    'hr-staff-attendance',
    'finance-reconciliation',
    'hr-leave-approvals',
    'finance-dashboard',
    'hr-dashboard',
  ],
  studentParent: [
    'student-attendance',
    'student-assignments',
    'student-fee-status',
    'student-document-update',
    'student-academic-summary',
  ],
};

describe('dashboard widget registry', () => {
  const routeGuardSources = collectPageRouteGuardSources(path.resolve(process.cwd(), 'src', 'app'));
  const backendDefinitions = new Map(contract.widgets.map((definition) => [definition.id, definition]));

  if (fs.existsSync(backendRepoRoot)) {
    it('matches the checked-in contract against the local backend', () => {
      expect(readDashboardContract()).toEqual(contract);
    });
  }

  it('registers every widget referenced by production summary and focus readers', () => {
    const { requiredIds } = contract;
    expect(contract.version).toBe(1);
    expect(requiredIds.length).toBeGreaterThan(0);
    expect(requiredIds.filter((id) => !dashboardWidgetRegistry[id])).toEqual([]);
    expect(requiredIds.filter((id) => !backendDefinitions.has(id))).toEqual([]);
  });

  it('registers every mock dashboard widget id in the expected zone', () => {
    Object.values(dashboardMockDataByTemplate).forEach((templateData) => {
      const missingCoverage = buildMissingDashboardRegistryCoverage(templateData);

      Object.values(missingCoverage).forEach((missingIds) => {
        expect(missingIds).toEqual([]);
      });
    });
  });

  it('applies registry metadata over mock widget metadata', () => {
    const templateData = dashboardMockDataByTemplate.financeHr;
    const enrichedData = enrichDashboardDataFromRegistry({
      ...templateData,
      kpiCards: [
        {
          ...templateData.kpiCards[0],
          drilldownUrl: '/wrong',
          requiredPermissions: 'Wrong.Permission',
        },
      ],
    });

    expect(enrichedData.kpiCards[0].drilldownUrl).toBe(
      dashboardWidgetRegistry['finance-collection'].drilldownUrl
    );
    expect(enrichedData.kpiCards[0].requiredPermissions).toBe(
      dashboardWidgetRegistry['finance-collection'].requiredPermissions
    );
  });

  it('keeps registered widgets actionable through drilldown or owner metadata', () => {
    Object.values(dashboardWidgetRegistry).forEach((entry) => {
      expect(Boolean(entry.drilldownUrl || entry.owner), entry.id).toBe(true);
    });
  });

  it('keeps must-have template anchors registered and actionable in the frontend fallback registry', () => {
    Object.entries(mustHaveWidgetIdsByTemplate).forEach(([template, widgetIds]) => {
      widgetIds.forEach((widgetId) => {
        const entry = dashboardWidgetRegistry[widgetId];

        expect(entry, `${template} should register ${widgetId}`).toBeDefined();
        expect(Boolean(entry.drilldownUrl || entry.owner), widgetId).toBe(true);
        expect(toPermissionArray(entry.requiredPermissions).length, widgetId).toBeGreaterThan(0);

        if (entry.drilldownUrl) {
          expect(entry.drilldownUrl, widgetId).toMatch(/^\/(?!\/)/);
          expect(entry.drilldownUrl, widgetId).not.toContain('://');
        }
      });
    });
  });

  it('stays in sync with backend dashboard widget definitions', () => {
    const frontendWidgetIds = Object.keys(dashboardWidgetRegistry).sort();
    const backendWidgetIds = contract.widgets
      .map((definition) => definition.id)
      .sort();

    expect(frontendWidgetIds).toEqual(backendWidgetIds);
  });

  it(
    'keeps frontend widget permissions aligned with backend widget permissions',
    () => {
      const permissionDrift = Object.values(dashboardWidgetRegistry).flatMap((entry) => {
        const backendDefinition = backendDefinitions.get(entry.id);
        const frontendPermissions = toPermissionArray(entry.requiredPermissions);
        const hasSharedPermissionFamily = frontendPermissions.some((frontendPermission) =>
          backendDefinition?.requiredPermissions.some((backendPermission) =>
            frontendPermissionMatchesBackend(frontendPermission, backendPermission)
          )
        );
        const unexpectedPermissions = frontendPermissions.filter(
          (frontendPermission) =>
            !backendDefinition?.requiredPermissions.some((backendPermission) =>
              frontendPermissionMatchesBackend(frontendPermission, backendPermission)
            )
        );

        const personalOwnership = !frontendPermissions.length && backendDefinition?.requiredPermissions.length === 0;
        if ((hasSharedPermissionFamily || personalOwnership) && !unexpectedPermissions.length) {
          return [];
        }

        return [
          {
            widgetId: entry.id,
            frontendPermissions,
            backendPermissions: backendDefinition?.requiredPermissions ?? [],
          },
        ];
      });

      expect(permissionDrift).toEqual([]);
    }
  );

  it(
    'keeps frontend widget zones, drilldowns, and owners aligned with backend metadata',
    () => {
      const metadataDrift = Object.values(dashboardWidgetRegistry).flatMap((entry) => {
        const backendDefinition = backendDefinitions.get(entry.id);

        if (
          backendDefinition &&
          entry.zone === backendDefinition.zone &&
          entry.drilldownUrl === backendDefinition.drilldownUrl &&
          (entry.owner ?? null) === (backendDefinition.owner ?? null)
        ) {
          return [];
        }

        return [
          {
            widgetId: entry.id,
            frontend: {
              zone: entry.zone,
              drilldownUrl: entry.drilldownUrl,
              owner: entry.owner,
            },
            backend: backendDefinition
              ? {
                  zone: backendDefinition.zone,
                  drilldownUrl: backendDefinition.drilldownUrl,
                  owner: backendDefinition.owner,
                }
              : null,
          },
        ];
      });

      expect(metadataDrift).toEqual([]);
    }
  );

  it('points dashboard drilldowns at existing Next.js routes', () => {
    const missingRoutes = Object.values(dashboardWidgetRegistry)
      .map((entry) => entry.drilldownUrl)
      .filter((drilldownUrl): drilldownUrl is string => Boolean(drilldownUrl))
      .filter((drilldownUrl) => !routeGuardSources.has(drilldownUrl));

    expect([...new Set(missingRoutes)].sort()).toEqual([]);
  });

  it('aligns dashboard drilldown permissions with target route leaf guards', () => {
    const routePermissionDrift = Object.values(dashboardWidgetRegistry).flatMap((entry) => {
      if (!entry.drilldownUrl) {
        return [];
      }

      const guardSources = routeGuardSources.get(entry.drilldownUrl);
      const leafGuardSource = guardSources?.at(-1);
      const routeLeafPermissions = leafGuardSource
        ? resolveRoutePermissionSource(leafGuardSource)
        : [];
      const widgetPermissions = toPermissionArray(entry.requiredPermissions);
      const hasSharedPermissionFamily = widgetPermissions.some((widgetPermission) =>
        routeLeafPermissions.some((routePermission) =>
          frontendPermissionMatchesBackend(widgetPermission, routePermission)
        )
      );

      if (hasSharedPermissionFamily) {
        return [];
      }

      return [
        {
          widgetId: entry.id,
          drilldownUrl: entry.drilldownUrl,
          widgetPermissions,
          routeLeafPermissions,
          leafGuardSource,
        },
      ];
    });

    expect(routePermissionDrift).toEqual([]);
  });
});
